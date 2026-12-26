// Run via docker compose exec -T telegram-bot node < tests/v2.js
const assert=require('node:assert/strict')
const schema='test_'+Date.now()
Object.assign(process.env,{PGOPTIONS:'-c search_path='+schema,TELEGRAM_ADMIN_ID:'101',
  TELEGRAM_CHAT_ID:'101',TELEGRAM_BOT_TOKEN:'test',BALE_CHAT_ID:'102',BALE_BOT_TOKEN:'test'})
const {pool,transaction,claim,finish,deliver}=require('/app/research')
const {dashboard}=require('/app/dashboard')
const sql=async(q,args)=>(await pool.query(q,args)).rows
let seq=0
function tap(data,from=101) {
  const message={chat:{type:'private',id:from},from:{id:from},text:data}
  const u={update_id:++seq,...(data.startsWith('/')||data.includes(' ')?{message}:{callback_query:{data,message,from:message.from}})}
  return transaction(q=>dashboard(q,u))
}
async function run(){
  await sql('CREATE SCHEMA '+schema)
  assert.equal((await sql('SELECT current_schema() s'))[0].s,schema)
  await sql(require('fs').readFileSync('/database/migrations/001.sql','utf8').replace(/^\uFEFF/,''))
  assert.equal(await tap('/start',102),undefined)
  assert.match((await tap('/start')).text,/Language/)
  assert.match((await tap('fa')).text,/پژوهش/)
  for(const key of ['add','Medical imaging','English','2','twice','day:1','day:1','day:4','time:09:00','both','save']) await tap(key)
  assert.deepEqual((await sql('select days from schedules'))[0].days,[1,4])
  for(const k of ['list','schedule','stats','help','settings','lang','en','show:1']) assert.ok((await tap(k)).text)
  await tap('toggle:1')
  await sql("UPDATE schedules SET next_at=now()-interval '2 weeks'")
  assert.deepEqual(await transaction(claim),{})
  await tap('toggle:1')
  await sql("UPDATE schedules SET next_at=now()-interval '2 weeks'")
  const jobs=await Promise.all([transaction(claim),transaction(claim)])
  assert.equal(jobs.filter(j=>j.job).length,1)
  const {job}=jobs.find(j=>j.job)
  const [{next_at}]=await sql('select next_at from schedules')
  assert.ok(next_at>new Date())
  const p={articleKey:'doi:10.1000/a',title:'Paper',url:'https://example.org'}
  const report={papers:[p],discovered:[p],sourceStatus:{a:'ok',b:'failed'}}
  assert.equal((await transaction(q=>finish(q,{job,report}))).partial,true)
  assert.ok((await transaction(q=>finish(q,{job,report}))).ignored)
  const calls=[]
  const send=async c=>{calls.push(c);return {ok:c==='telegram'}}
  for(let i=0;i<4;i++){await sql('update deliveries set next_try=now()');await deliver(send)}
  await sql('update deliveries set next_try=now()')
  for(let i=0;i<2;i++){await sql("update deliveries set next_try=now()");await deliver(async c=>{calls.push(c);return {ok:true}})}
  assert.equal(calls.filter(c=>c==='telegram').length,2)
  assert.equal((await sql("select count(*) n from deliveries where status='sent'"))[0].n,'2')
  await tap('run:1')
  const second=await transaction(claim)
  assert.deepEqual(second.seen,[p.articleKey])
  assert.deepEqual((await sql('select next_at from schedules'))[0].next_at,next_at)
  const empty=await transaction(q=>finish(q,{job:second.job,report:{empty:true,sourceStatus:{a:'ok'}}}))
  assert.equal(empty.status,'empty')
  assert.match((await sql('select messages from deliveries where run=$1',[second.job]))[0].messages[0].text,/No new/)
  await tap('history')
  for(const k of ['edit:1','keep','Persian','3','daily','time:14:00','telegram','save']) await tap(k)
  assert.equal((await sql('select days from schedules'))[0].days.length,7)
  // Tehran 09:00 is 05:30 UTC. Exact boundaries must move to the next day.
  const [boundary]=await sql("select next_slot(days,at_time,zone,'2026-01-03T10:30:00Z') slot from schedules")
  assert.equal(boundary.slot.toISOString(),'2026-01-04T10:30:00.000Z')
  await tap('run:1')
  const failed=await transaction(claim)
  const unavailable=await transaction(q=>finish(q,{job:failed.job,report:{empty:true,sourceStatus:{a:'failed'}}}))
  assert.equal(unavailable.status,'failed')
  const [notice]=await sql('select messages from deliveries where run=$1',[failed.job])
  assert.match(notice.messages[0].text,/ناموفق/)
  for(const k of ['edit:1','keep','English','4','once','day:5','time:09:00','bale','save']) await tap(k)
  assert.deepEqual((await sql('select days from schedules'))[0].days,[5])
  await tap('run:1')
  const bale=await transaction(claim)
  assert.deepEqual(bale.seen,[p.articleKey])
  const fresh={...p,articleKey:'doi:10.1000/b',title:'Second'}
  await transaction(q=>finish(q,{job:bale.job,report:{sourceStatus:{a:'ok'},papers:[fresh],discovered:[fresh],baleHtmlMessages:['<b>Overview</b>','Second']}}))
  const [batch]=await sql('select channel,messages from deliveries where run=$1',[bale.job])
  assert.equal(batch.channel,'bale')
  assert.deepEqual(batch.messages.map(m=>[m.method,m.parse_mode,m.text]),[
    ['sendMessage','HTML','<b>Overview</b>'],['sendMessage','HTML','Second']])
  await tap('delete:1')
  assert.equal((await sql('select deleted from topics'))[0].deleted,false)
  await tap('confirm:1')
  assert.equal((await sql('select deleted from topics'))[0].deleted,true)
  console.log('V2 integration checks passed')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await sql('DROP SCHEMA '+schema+' CASCADE')
  await pool.end()
})
