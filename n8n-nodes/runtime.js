const {pool,transaction}=require('./research')
const {shortcuts}=require('./dashboard')
const {api}=require('./transport')
const fs=require('node:fs')
const {setTimeout:wait}=require('node:timers/promises')
const owner=process.env.TELEGRAM_ADMIN_ID
let ready
async function initialize(){
  if(!ready) ready=transaction(async q=>{
    await q('SELECT pg_advisory_xact_lock(82671350)')
    const sql=fs.readFileSync('/database/migrations/001.sql','utf8').replace(/^\uFEFF/,'').trim()
    await q(sql.replace(/^BEGIN;/,'').replace(/COMMIT;$/,''))
  }).catch(e=>{ready=null;throw e})
  return ready
}
function authorized(u){
  const cb=u.callback_query,m=cb?.message||u.message
  return !!owner && m?.chat?.type==='private' && String(m.chat.id)===owner && String((cb||m).from.id)===owner
}
async function telegramLoop(emit,signal){
  if(process.env.BOT_POLLING!=='true'||!process.env.TELEGRAM_BOT_TOKEN||!/^[1-9]\d+$/.test(owner||'')) return
  const info=await api('telegram','getWebhookInfo',{},signal)
  if(!info.ok||info.result.url) throw Error('Telegram webhook conflict or unavailable')
  let offset=Number((await pool.query('SELECT max(id) id FROM bot_updates')).rows[0].id||0)+1
  const [user]=(await pool.query('SELECT lang FROM settings WHERE owner=$1',[owner])).rows
  if(user?.lang) shortcuts(user.lang).catch(()=>console.warn('Shortcut setup unavailable'))
  console.log('n8n research controller polling Telegram')
  while(!signal.aborted){
    const updates=await api('telegram','getUpdates',{offset,timeout:25,allowed_updates:['message','callback_query']},signal)
    if(!updates.ok) throw Error('Polling unavailable')
    for(const u of updates.result){
      if(signal.aborted)return
      if(authorized(u)){
        const cb=u.callback_query
        if(cb) api('telegram','answerCallbackQuery',{callback_query_id:cb.id},signal).catch(()=>{})
        const m=cb?.message||u.message
        // Discard contact details, attachments and quoted messages before n8n sees an event.
        const message={chat:{type:'private',id:m.chat.id},message_id:m.message_id}
        const from={id:(cb||m).from.id}
        const update={update_id:u.update_id,...(cb?{callback_query:{data:cb.data,from,message}}:{message:{...message,from,text:m.text}})}
        emit(update)
        // Do not advance to the next wizard step until the database transaction committed.
        const until=Date.now()+60000
        while(!(await pool.query('SELECT 1 FROM bot_updates WHERE id=$1',[u.update_id])).rowCount){
          if(Date.now()>until)throw Error('Dashboard transaction timed out')
          await wait(200,null,{signal})
        }
      }
      offset=Number(u.update_id)+1
    }
  }
}
async function deliveryLoop(emit,signal){
  while(!signal.aborted){
    const {rowCount}=await pool.query(`SELECT 1 FROM deliveries WHERE
      (status='pending' AND next_try<=now()) OR (status='sending' AND updated<now()-interval '3 minutes') LIMIT 1`)
    if(rowCount)emit({due:true})
    await wait(2000,null,{signal})
  }
}
async function listen(source,emit,signal){
  const run=source==='telegram'?telegramLoop:deliveryLoop
  while(!signal.aborted){
    try{
      await initialize()
      await run(emit,signal)
      return
    }catch(e){
      if(signal.aborted)return
      console.warn('Research trigger retry',source,e.code||e.name)
      await wait(5000,null,{signal}).catch(()=>{})
    }
  }
}
module.exports={initialize,listen,authorized}
