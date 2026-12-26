const {api,transaction,pool,configured}=require('./research')
const owner=process.env.TELEGRAM_ADMIN_ID
const button=(text,callback_data)=>({text,callback_data})
const line=(text,key)=>[button(text,key)]
const digits=s=>s.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
const week=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const faWeek=['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه']

async function dashboard(q,u) {
  const cb=u.callback_query,m=cb?.message||u.message
  if(!owner || m?.chat?.type!=='private'||String(m.chat.id)!==owner||String((cb||m).from.id)!==owner) return
  if(!(await q('INSERT INTO bot_updates(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id',[u.update_id])).length) return
  const [user]=await q(`INSERT INTO settings(owner,last_update) VALUES($1,$2)
    ON CONFLICT(owner) DO UPDATE SET last_update=excluded.last_update RETURNING *`,[owner,u.update_id])
  let s=user.state||{},key=cb?.data||'',input=m.text?.trim()||''
  if(!cb && input.startsWith('/')) key=({'/topics':'list','/new':'add','/help':'help','/settings':'lang'})[input]||'home'
  if(['fa','en'].includes(key)) {
    user.lang=key
    await q('UPDATE settings SET lang=$1 WHERE owner=$2',[key,owner])
    key='home'
  }
  const fa=user.lang==='fa',L=(en,ir)=>fa?ir:en
  const days=fa?faWeek:week
  const labels={complete:L('Complete','تکمیل'),empty:L('No new papers','بدون مقاله جدید'),failed:L('Failed','ناموفق'),
    unknown:L('Check receipt','بررسی دریافت'),sent:L('Sent','ارسال شد'),pending:L('Pending','در انتظار'),
    sending:L('Sending','در حال ارسال'),running:L('Running','در حال اجرا'),queued:L('Queued','در صف'),timeout:L('Timed out','اتمام مهلت'),
    both:L('Both','هر دو'),telegram:L('Telegram','تلگرام'),bale:L('Bale','بله'),Persian:L('Persian','فارسی'),English:L('English','انگلیسی')}
  const home=line(L('Main menu','منوی اصلی'),'home')
  const view=async(text,rows=[],state={})=>{
    await q('UPDATE settings SET state=$1 WHERE owner=$2',[state,owner])
    return {chat_id:owner,text,reply_markup:{inline_keyboard:rows}}
  }
  if(!user.lang || key==='lang') return view('Language · زبان',[[button('English','en'),button('فارسی','fa')]])
  const menu=(note='')=>view([note,L('Academic Research','پژوهش دانشگاهی')].filter(Boolean).join('\n'),[
    [button(L('My topics','موضوع‌ها'),'list'),button(L('New topic','موضوع جدید'),'add')],
    [button(L('Schedules','زمان‌بندی'),'schedule'),button(L('History','تاریخچه'),'history')],
    [button(L('Statistics','آمار'),'stats'),button(L('Settings','تنظیمات'),'settings')],line(L('Help','راهنما'),'help')])
  const describe=t=>[t.name,labels[t.language]+' · '+t.amount+' · '+labels[t.destination],
    (t.days.length===7?L('Daily','روزانه'):t.days.map(i=>days[i]).join(' + '))+' · '+t.at_time.slice(0,5)+' '+(t.zone||'Asia/Tehran')].join('\n')
  const [action,arg,extra]=key.split(':')
  const id=Number(arg),page=Number.isInteger(id)&&id>=0?id:0
  if(key==='home') return menu()
  if(key==='settings') return view(['Telegram '+(configured('telegram')?'✓':'—'),'Bale '+(configured('bale')?'✓':'—')].join('\n'),[line(L('Dashboard language','زبان پنل'),'lang'),home])
  if(key==='help') return view(L('Create a topic, choose its days and time in Tehran, then save. Run now keeps your next schedule. Only new papers are delivered per topic and recipient. Check History for failed or uncertain deliveries.','یک موضوع بسازید، روزها و ساعت تهران را انتخاب و ذخیره کنید. اجرای فوری زمان بعدی را تغییر نمی‌دهد. برای هر موضوع و گیرنده فقط مقاله‌های جدید ارسال می‌شوند. وضعیت ارسال را در تاریخچه ببینید.'),[home])
  if(key==='stats') {
    const [a]=await q(`SELECT (SELECT count(*) FROM topics WHERE active AND NOT deleted) active,
      (SELECT count(*) FROM runs) runs,(SELECT count(*) FROM articles) papers,
      (SELECT count(*) FROM delivery_articles a JOIN deliveries d ON d.id=a.delivery WHERE d.status='sent') sent`)
    return view([L('Active topics','موضوع فعال')+' '+a.active,L('Runs','اجرا')+' '+a.runs,L('Indexed papers','مقاله ثبت‌شده')+' '+a.papers,L('Paper deliveries','مقاله ارسال‌شده')+' '+a.sent].join('\n'),[home])
  }
  const pages=rows=>[...(page?[button('◀',action+':'+(page-1))]:[]),...(rows.length>6?[button('▶',action+':'+(page+1))]:[])]
  if(action==='retry') {
    await q(`UPDATE deliveries SET status='pending',attempts=0,next_try=now() WHERE id=$1 AND status='failed' AND recipient<>''`,[id])
    return menu(L('Check history for delivery status','وضعیت ارسال را در تاریخچه بررسی کنید'))
  }
  if(action==='history') {
    const rows=await q(`SELECT t.name,r.status,d.status ds,d.id,d.channel,to_char(r.created AT TIME ZONE 'Asia/Tehran','MM-DD HH24:MI') stamp,
      r.coverage::text LIKE '%"failed"%' partial FROM runs r JOIN topics t ON r.topic=t.id LEFT JOIN deliveries d ON d.run=r.id
      ORDER BY r.created DESC,d.id LIMIT 7 OFFSET $1`,[page*6])
    const nav=pages(rows),items=rows.slice(0,6)
    return view(items.map(r=>[r.stamp,r.name,labels[r.status],r.partial?L('Partial coverage','پوشش ناقص'):'',labels[r.channel],labels[r.ds]].filter(Boolean).join(' · ')).join('\n\n')||L('No runs','بدون اجرا'),
      [...items.filter(r=>r.ds==='failed').map(r=>line(L('Retry ','تلاش مجدد ')+r.id+' '+labels[r.channel],'retry:'+r.id)),...(nav.length?[nav]:[]),home])
  }
  const select=`SELECT t.*,s.*,to_char(next_at AT TIME ZONE zone,'YYYY-MM-DD HH24:MI') stamp FROM topics t JOIN schedules s ON s.topic=t.id WHERE NOT deleted `
  if(['list','schedule'].includes(action)) {
    const rows=await q(select+' ORDER BY '+(action==='list'?'t.id':'next_at,t.id')+' LIMIT 7 OFFSET $1',[page*6])
    const nav=pages(rows)
    return view(rows.length?L('Select a topic · Tehran','موضوع را انتخاب کنید · تهران'):L('No topics yet','هنوز موضوعی ندارید'),
      [...rows.slice(0,6).map(t=>line((t.active?(action==='list'?'▶ ':t.stamp+' '):'⏸ ')+t.name.slice(0,36),'show:'+t.id)),
       ...(nav.length?[nav]:[]),line(L('New topic','موضوع جدید'),'add'),home])
  }
  if(['show','edit','toggle','run','delete','confirm'].includes(action)) {
    const [t]=await q(select+'AND t.id=$1 FOR UPDATE',[id])
    if(!t) return menu()
    if(action==='delete') return view(L('Delete this topic? History will remain.','موضوع حذف شود؟ تاریخچه حفظ خواهد شد.')+'\n'+t.name,[line(L('Confirm deletion','تأیید حذف'),'confirm:'+id),line(L('Cancel','انصراف'),'show:'+id)])
    if(action==='confirm') {
      await q('UPDATE topics SET deleted=true,active=false WHERE id=$1',[id])
      await q("DELETE FROM runs WHERE topic=$1 AND status='queued'",[id])
      return menu(L('Deleted','حذف شد'))
    }
    if(action==='toggle') {
      await q('UPDATE topics SET active=NOT active WHERE id=$1',[id])
      if(!t.active) await q('UPDATE schedules SET next_at=next_slot(days,at_time,zone) WHERE topic=$1',[id])
      return menu(t.active?L('Paused','متوقف شد'):L('Resumed','فعال شد'))
    }
    if(action==='run') {
      const queued=await q(`INSERT INTO runs(topic) SELECT $1::int WHERE NOT EXISTS
        (SELECT FROM runs WHERE topic=$1 AND status IN ('queued','running')) RETURNING id`,[id])
      return menu(queued.length?L('Queued for the next tick','در صف اجرای بعدی'):L('Already queued or running','در صف یا در حال اجرا'))
    }
    if(action==='show') return view(describe(t)+'\n'+(t.active?L('Next ','بعدی ')+t.stamp:L('Paused','متوقف')),[
      [button(L('Run now','اجرای فوری'),'run:'+id),button(L('Edit','ویرایش'),'edit:'+id)],
      [button(t.active?L('Pause','توقف'):L('Resume','ادامه'),'toggle:'+id),button(L('Delete','حذف'),'delete:'+id)],home])
    s={...t,step:'name'}
  }
  if(action==='add') s={step:'name'}
  if(!s.step) return menu()
  const prompt=(text,rows=[])=>view(text,[...rows,home],s)
  if(s.step==='name') {
    if(!cb && !key && input.length && input.length<=200) s.name=input
    else if(key!=='keep'||!s.name) return prompt(L('Enter the research topic (1–200 characters)','موضوع پژوهش را وارد کنید (۱ تا ۲۰۰ نویسه)'),s.name?[line(s.name.slice(0,40),'keep')]:[])
    s.step='language'
  }
  if(s.step==='language') {
    if(!['Persian','English'].includes(key)) return prompt(L('Report language','زبان گزارش'),[[button('English','English'),button('فارسی','Persian')]])
    s.language=key;s.step='amount'
  }
  if(s.step==='amount') {
    if(!/^[1-8]$/.test(key)) return prompt(L('Maximum articles','حداکثر تعداد مقاله'),[1,5].map(i=>[0,1,2,3].map(j=>button(String(i+j),String(i+j)))))
    s.amount=Number(key);s.step='frequency'
  }
  if(s.step==='frequency') {
    if(!['daily','once','twice'].includes(key)) return prompt(L('Frequency','تناوب'),[line(L('Daily','روزانه'),'daily'),line(L('Weekly','هفتگی'),'once'),line(L('Twice weekly','هفته‌ای دو بار'),'twice')])
    s.days=key==='daily'?[0,1,2,3,4,5,6]:[]
    s.required=key==='twice'?2:1;s.step=s.days.length?'time':'days'
  }
  if(s.step==='days') {
    if(action==='day' && week[id] && !s.days.includes(id)) s.days.push(id)
    if(s.days.length<s.required) return prompt(L('Choose a weekday','روز هفته را انتخاب کنید'),days.flatMap((d,i)=>s.days.includes(i)?[]:[line(d,'day:'+i)]))
    s.step='time'
  }
  if(s.step==='time') {
    const time=digits(cb?(action==='time'?arg+':'+extra:''):input)
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return prompt(L('Enter Tehran time as HH:MM','ساعت تهران را به صورت HH:MM وارد کنید'),[['09:00','14:00','20:00'].map(t=>button(t,'time:'+t))])
    s.at_time=time;s.step='destination'
  }
  if(s.step==='destination') {
    const choices=['telegram','bale','both'].filter(configured)
    if(!choices.includes(key)) return prompt(choices.length?L('Destination','مقصد'):L('Configure a bot token and chat ID in .env','توکن و شناسه مقصد را در .env تنظیم کنید'),choices.map(c=>line(labels[c],c)))
    s.destination=key;s.step='review'
  }
  if(key!=='save') return prompt(describe(s),[line(L('Save','ذخیره'),'save'),line(L('Start over','از ابتدا'),s.id?'edit:'+s.id:'add')])
  const params=[s.name,s.language,s.amount,s.destination]
  const [topic]=s.id?await q('UPDATE topics SET name=$1,language=$2,amount=$3,destination=$4 WHERE id=$5 AND NOT deleted RETURNING id',[...params,s.id]):
    await q('INSERT INTO topics(name,language,amount,destination) VALUES($1,$2,$3,$4) RETURNING id',params)
  if(!topic) return menu()
  const [schedule]=await q(`INSERT INTO schedules(topic,days,at_time,next_at) VALUES($1,$2,$3,next_slot($2,$3,'Asia/Tehran'))
    ON CONFLICT(topic) DO UPDATE SET days=excluded.days,at_time=excluded.at_time,next_at=excluded.next_at
    RETURNING to_char(next_at AT TIME ZONE zone,'YYYY-MM-DD HH24:MI') stamp`,[topic.id,s.days,s.at_time])
  return view(L('Saved','ذخیره شد')+'\n'+describe(s)+'\n'+(s.active===false?L('Paused','متوقف'):schedule.stamp),[line(L('View topic','نمایش موضوع'),'show:'+topic.id),home])
}

let offset
async function poll() {
  if(offset===undefined) {
    const info=await api('telegram','getWebhookInfo',{})
    if(!info.ok||info.result.url) throw Error('Webhook conflict or unavailable')
    offset=Number((await pool.query('SELECT max(id) id FROM bot_updates')).rows[0].id||0)+1
    console.log('Private Telegram dashboard polling enabled')
  }
  const updates=await api('telegram','getUpdates',{offset,timeout:25,allowed_updates:['message','callback_query']})
  if(!updates.ok) throw Error('Polling unavailable')
  for(const u of updates.result) {
    const reply=await transaction(q=>dashboard(q,u))
    offset=u.update_id+1
    if(!reply) continue
    if(u.callback_query) await api('telegram','answerCallbackQuery',{callback_query_id:u.callback_query.id}).catch(()=>{})
    const sent=await api('telegram','sendMessage',reply)
    if(!sent.ok) console.error('Telegram menu failed',sent.error_code)
  }
}
module.exports={dashboard,poll}
