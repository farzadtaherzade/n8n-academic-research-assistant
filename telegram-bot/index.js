const {pool,transaction,claim,finish,deliver}=require('./research')
const env=process.env
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function loop(fn,ms) {
  while(true) {
    try { await fn() }
    catch(e) { console.error(fn.name,e.code||e.name); await sleep(5000) }
    await sleep(ms)
  }
}
async function start() {
  if(!env.PGPASSWORD || !env.RESEARCH_SECRET) throw Error('Set POSTGRES_PASSWORD and RESEARCH_SECRET')
  await pool.query(require('fs').readFileSync('/database/migrations/001.sql','utf8').replace(/^\uFEFF/,''))
  await pool.query("UPDATE deliveries SET status='unknown' WHERE status='sending'")
  require('http').createServer(async(req,res)=>{
    res.setHeader('content-type','application/json')
    try {
      if(req.url==='/health') { await pool.query('SELECT 1'); return res.end('{}') }
      if(req.method!=='POST'||req.headers['x-research-key']!==env.RESEARCH_SECRET) {
        res.statusCode=403;return res.end('{}')
      }
      let data=''
      req.setEncoding('utf8')
      for await(const part of req) {
        data+=part
        if(data.length>8000000) throw Error('size')
      }
      const result=await transaction(q=>req.url==='/claim'?claim(q):req.url==='/finish'?finish(q,JSON.parse(data)):{})
      res.end(JSON.stringify(result))
    } catch(e) {
      console.error(req.url,e.code||e.name)
      res.statusCode=500;res.end('{}')
    }
  }).listen(3000)
  loop(deliver,1500)
  if(env.BOT_POLLING==='true' && env.TELEGRAM_BOT_TOKEN && /^[1-9]\d+$/.test(env.TELEGRAM_ADMIN_ID||'')) {
    loop(require('./dashboard').poll,300)
  } else console.log('Dashboard polling disabled')
}
start().catch(e=>{ console.error('Startup failed',e.code||e.message);process.exit(1) })
