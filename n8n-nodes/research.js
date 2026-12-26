const {Pool} = require(require.resolve('pg',{paths:['/usr/local/lib/node_modules/n8n']}))
const env = process.env
const pool = new Pool()
async function transaction(fn) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    const result = await fn(async(sql,args) => (await db.query(sql,args)).rows)
    await db.query('COMMIT')
    return result
  } catch(e) {
    await db.query('ROLLBACK')
    throw e
  } finally { db.release() }
}

const channels = d => d==='both' ? ['telegram','bale'] : [d]
const configured = d => channels(d).every(c=>env[c.toUpperCase()+'_CHAT_ID'] && env[c.toUpperCase()+'_BOT_TOKEN'])
const recipient = c => env[c.toUpperCase()+'_CHAT_ID'] || ''
async function delivered(q,id,c) {
  return new Set((await q(`SELECT DISTINCT article FROM delivery_articles a
    JOIN deliveries d ON d.id=a.delivery JOIN runs r ON r.id=d.run
    WHERE r.topic=$1 AND d.channel=$2 AND d.recipient=$3 AND d.status IN ('sent','pending','sending','unknown')`,
    [id,c,recipient(c)])).map(r=>r.article))
}

async function claim(q) {
  await q("UPDATE runs SET status='timeout',finished=now() WHERE status='running' AND started<now()-interval '45 minutes'")
  const [t] = await q(`SELECT t.*,s.next_at FROM topics t JOIN schedules s ON s.topic=t.id
    WHERE NOT deleted AND ((active AND next_at<=now()) OR EXISTS
      (SELECT FROM runs WHERE topic=t.id AND status='queued'))
    AND NOT EXISTS (SELECT FROM runs WHERE topic=t.id AND status='running')
    ORDER BY COALESCE((SELECT min(created) FROM runs WHERE topic=t.id AND status='queued'),next_at)
    LIMIT 1 FOR UPDATE OF t,s SKIP LOCKED`)
  if (!t) return {}
  let [r] = await q("SELECT id FROM runs WHERE topic=$1 AND status='queued' ORDER BY created LIMIT 1 FOR UPDATE",[t.id])
  if (!r) {
    ;[r] = await q('INSERT INTO runs(topic,due) VALUES($1,$2) RETURNING id',[t.id,t.next_at])
    await q('UPDATE schedules SET next_at=next_slot(days,at_time,zone) WHERE topic=$1',[t.id])
  }
  await q("UPDATE runs SET snapshot=$1,started=now(),status='running' WHERE id=$2",[t,r.id])
  const sets = await Promise.all(channels(t.destination).map(c=>delivered(q,t.id,c)))
  return {job:r.id,topic:t.name,translate_to:t.language,count:t.amount,destinations:'preview',
    resources:t.resources,article_links:t.resources?.articles||[],
    seen:[...sets[0]].filter(k=>sets.every(s=>s.has(k)))}
}

function messages(report,papers,c,fa,status) {
  const partial=Object.values(report.sourceStatus||{}).includes('failed')
  const note=partial ? (fa?'برخی منابع در دسترس نبودند.':'Some sources were unavailable.') : ''
  const text = s=>({method:'sendMessage',text:s})
  const name=report.topic||''
  if(status==='failed') {
    const allUnavailable=Object.keys(report.sourceStatus||{}).length && !Object.values(report.sourceStatus).includes('ok')
    return [text(name+'\n'+(allUnavailable?
      (fa?'هیچ پایگاه علمی پاسخ معتبر نداد. اتصال یا پروکسی را بررسی و دوباره اجرا کنید.':'No academic source responded successfully. Check connectivity or proxy and run again.'):
      (fa?'جست‌وجو یا خلاصه‌سازی ناموفق بود.':'Search or summarization failed.')))]
  }
  if(!papers.length) return [text([name,fa?'در منابع بررسی‌شده مقالهٔ تازه‌ای پیدا نشد.':'No new papers in the sources checked.',note].filter(Boolean).join('\n'))]
  const output=note?[text(note)]:[]
  if(papers.length===report.papers.length) {
    if(c==='telegram' && report.telegramRichMessages?.length)
      return output.concat(report.telegramRichMessages.map(rich_message=>({method:'sendRichMessage',rich_message})))
    if(c==='bale' && report.baleHtmlMessages?.length)
      return output.concat(report.baleHtmlMessages.map(html=>({method:'sendMessage',parse_mode:'HTML',text:html})))
  }
  // An overview from both channels could leak previously delivered papers into this report.
  for(const p of papers) {
    const body=[name,p.titleTranslated,p.title,p.journal,p.year,p.introduction,p.methods,p.findings,p.limitations,p.conclusion,p.url].filter(Boolean).join('\n\n')
    for(let i=0;i<body.length;i+=3200) output.push(text(body.slice(i,i+3200)))
  }
  return output
}

async function finish(q,{job,execution,report={}}) {
  const [r]=await q("SELECT * FROM runs WHERE id=$1 AND status='running' FOR UPDATE",[job])
  if(!r) return {ignored:true}
  const t=r.snapshot
  const papers=report.papers||[]
  const ok=Object.values(report.sourceStatus||{}).includes('ok')
  const status=!ok || report.error ? 'failed' : papers.length ? 'complete' : report.empty ? 'empty' : 'failed'
  for(const p of report.discovered||[]) {
    await q('INSERT INTO articles(key,title,url,doi) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[p.articleKey,p.title,p.url,p.doi])
    await q('INSERT INTO run_articles(run,article,paper) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[job,p.articleKey,papers.find(a=>a.articleKey===p.articleKey)])
  }
  for(const c of channels(t.destination)) {
    const old=await delivered(q,t.id,c)
    const fresh=papers.filter(p=>!old.has(p.articleKey))
    const batch=messages({...report,topic:t.name},fresh,c,t.language==='Persian',status)
    const [d]=await q('INSERT INTO deliveries(run,channel,recipient,messages,status) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [job,c,recipient(c),JSON.stringify(batch),configured(c)?'pending':'failed'])
    if(status==='complete') for(const p of fresh)
      await q('INSERT INTO delivery_articles(delivery,article) VALUES($1,$2)',[d.id,p.articleKey])
  }
  await q('UPDATE runs SET status=$1,coverage=$2,execution=$3,finished=now() WHERE id=$4',[status,report.sourceCoverage,execution,job])
  return {status,partial:Object.values(report.sourceStatus||{}).includes('failed'),found:papers.length}
}

const {api}=require('./transport')
async function reserve() {
  await pool.query("UPDATE deliveries SET status='unknown' WHERE status='sending' AND updated<now()-interval '3 minutes'")
  const [d]=await pool.query(`UPDATE deliveries SET status='sending',updated=now() WHERE id=(
    SELECT id FROM deliveries WHERE status='pending' AND next_try<=now() ORDER BY next_try,id LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING *`).then(x=>x.rows)
  if(!d)return
  const {messages,...delivery}=d
  return {...delivery,message:messages[d.cursor_pos],total:messages.length}
}
async function sendPart(d,send=api){
  const {method,...body}=d.message
  let response
  try {
    response=env.DELIVERY_DRY_RUN==='true' && send===api ? {ok:true} :
      await send(d.channel,method,{chat_id:d.recipient,...body})
  } catch { response={} }
  return response
}
async function record(d,response){
  const pos=d.cursor_pos+Number(!!response.ok)
  const tries=response.ok?0:d.attempts+1
  const status=response.ok?(pos===d.total?'sent':'pending'):
    response.ok!==false?'unknown':tries>=4?'failed':'pending'
  const delay=Math.max(Number(response.parameters?.retry_after)||0,tries?30*2**(tries-1):2)
  await pool.query(`UPDATE deliveries SET cursor_pos=$1,status=$2,attempts=$3,
    next_try=now()+$4*interval '1 second',updated=now() WHERE id=$5 AND status='sending' AND cursor_pos=$6`,[pos,status,tries,delay,d.id,d.cursor_pos])
  return {id:d.id,status,position:pos}
}
async function deliver(send=api){
  const d=await reserve()
  if(d) return record(d,await sendPart(d,send))
}
module.exports={pool,transaction,claim,finish,configured,api,deliver,reserve,sendPart,record}
