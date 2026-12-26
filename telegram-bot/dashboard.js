const {api,transaction,pool,configured}=require('./research')
const owner=process.env.TELEGRAM_ADMIN_ID
const button=(text,callback_data)=>{
  const action=callback_data.split(':')[0]
  const style=action==='confirm'?'danger':action==='save'?'success':
    ['add','run','quick'].includes(action)?'primary':undefined
  return {text,callback_data,style}
}
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const short=(s,n=48)=>s.length<=n?s:s.slice(0,n-1)+'…'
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
  if(!cb && input.startsWith('/')) key=({'/topics':'list','/new':'add','/help':'help','/settings':'settings','/history':'history','/library':'library','/schedule':'schedule','/sources':'sources'})[input]||'home'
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
  const home=line(L('⌂  Dashboard','⌂  پیشخوان'),'home')
  const view=async(text,rows=[],state={})=>{
    await q('UPDATE settings SET state=$1 WHERE owner=$2',[state,owner])
    const [title,...body]=text.split('\n')
    return {chat_id:owner,text:'<b>'+escape(title)+'</b>'+body.map(l=>'\n'+escape(l)).join(''),
      parse_mode:'HTML',link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:rows}}
  }
  if(!user.lang || key==='lang') return view('Language · زبان',[[button('English','en'),button('فارسی','fa')]])
  const menu=async(note='')=>{
    const [a]=await q(`SELECT count(*) total,count(*) FILTER(WHERE active) active,
      (SELECT count(*) FROM runs WHERE status IN ('queued','running')) busy,
      (SELECT count(*) FROM deliveries WHERE status IN ('unknown','failed')) problems
      FROM topics WHERE NOT deleted`)
    const [next]=await q(`SELECT name,to_char(next_at AT TIME ZONE zone,'YYYY-MM-DD · HH24:MI') stamp
      FROM topics t JOIN schedules ON t.id=topic WHERE active AND NOT deleted ORDER BY next_at,t.id LIMIT 1`)
    const text=[L('🔬 Research desk','🔬 میز پژوهش'),note,
      a.total==='0'?L('Type a topic here to get started, or tap New topic for examples.','برای شروع موضوعی بنویسید یا برای دیدن نمونه‌ها «موضوع جدید» را بزنید.'):
      L(a.active+' active  ·  '+(a.total-a.active)+' paused  ·  '+a.busy+' in progress',
        a.active+' فعال  ·  '+(a.total-a.active)+' متوقف  ·  '+a.busy+' در صف یا در حال اجرا'),
      next?'\n'+L('Next search · Tehran','جست‌وجوی بعدی · تهران')+'\n'+short(next.name,80)+'\n'+next.stamp:'',
      Number(a.problems)?L('⚠ Check deliveries in History','⚠ وضعیت ارسال را در تاریخچه بررسی کنید'):'']
    return view(text.filter(Boolean).join('\n'),[
      [button(L('＋ New topic','＋ موضوع جدید'),'add'),button(L('My topics','موضوع‌ها'),'list')],
      [button(L('📅 Schedule','📅 زمان‌بندی'),'schedule'),button(L('🕓 History','🕓 تاریخچه'),'history')],
      [button(L('📚 Library','📚 کتابخانه'),'library'),button(L('Sources','منابع'),'sources')],
      [button(L('Statistics','آمار'),'stats'),button(L('Settings','تنظیمات'),'settings')],
      [button(L('Help','راهنما'),'help'),button(L('↻ Refresh','↻ تازه‌سازی'),'home')]])
  }
  const describe=t=>[t.name,labels[t.language]+' · '+t.amount+' · '+labels[t.destination],
    (t.days.length===7?L('Daily','روزانه'):t.days.map(i=>days[i]).join(' + '))+' · '+t.at_time.slice(0,5)+' '+(t.zone||'Asia/Tehran')].join('\n')
  const [action,arg,extra]=key.split(':')
  const id=Number(arg),page=Number.isInteger(id)&&id>=0?id:0
  if(key==='home') return menu()
  if(key==='settings') return view([L('⚙ Settings','⚙ تنظیمات'),L('Time zone · Tehran','منطقه زمانی · تهران'),L('Configured channels','مقصدهای تنظیم‌شده'),'Telegram '+(configured('telegram')?'✓':'—'),'Bale '+(configured('bale')?'✓':'—')].join('\n'),[line(L('Dashboard language','زبان پنل'),'lang'),home])
  if(key==='help') return view(L('Type a topic or use /new. Use /cancel to leave a draft. Open /library to read saved summaries.\n\nCreate a topic, choose its days and time in Tehran, then save. Run now keeps your next schedule. Only new papers are delivered per topic and recipient. Check History for failed or uncertain deliveries.','موضوع را بنویسید یا /new را بزنید. برای خروج از پیش‌نویس /cancel و برای خواندن خلاصه‌ها /library را بزنید.\n\nیک موضوع بسازید، روزها و ساعت تهران را انتخاب و ذخیره کنید. اجرای فوری زمان بعدی را تغییر نمی‌دهد. برای هر موضوع و گیرنده فقط مقاله‌های جدید ارسال می‌شوند. وضعیت ارسال را در تاریخچه ببینید.'),[home])
  if(key==='stats') {
    const [a]=await q(`SELECT (SELECT count(*) FROM topics WHERE active AND NOT deleted) active,
      (SELECT count(*) FROM runs) runs,(SELECT count(*) FROM articles) papers,
      (SELECT count(*) FROM delivery_articles a JOIN deliveries d ON d.id=a.delivery WHERE d.status='sent') sent`)
    return view([L('Active topics','موضوع فعال')+' '+a.active,L('Runs','اجرا')+' '+a.runs,L('Indexed papers','مقاله ثبت‌شده')+' '+a.papers,L('Paper deliveries','مقاله ارسال‌شده')+' '+a.sent].join('\n'),[home])
  }
  const pages=rows=>[...(page?[button('◀',action+':'+(page-1))]:[]),...(rows.length>6?[button('▶',action+':'+(page+1))]:[])]
  if(['manage','catalog','include','remove','input'].includes(action)||(!key&&!cb&&s.adding)){
    return require('./resources').resources({q,s,action,arg,extra,input,cb,L,view,line,button,home,digits})
  }
  if(action==='sources'){
    const rows=await q(`SELECT DISTINCT ON (v.key) v.key,v.value->>'label' label,
      v.value->>'status' status,v.value->>'eligible' eligible,
      to_char(finished AT TIME ZONE 'Asia/Tehran','MM-DD HH24:MI') stamp
      FROM runs CROSS JOIN LATERAL jsonb_each(coverage) v WHERE v.key NOT LIKE 'manual%'
      ORDER BY v.key,finished DESC`)
    return view([L('🔎 Last scheduled source checks','🔎 آخرین بررسی منابع زمان‌بندی‌شده'),
      ...rows.map(r=>(r.status==='ok'?'✓ ':'⚠ ')+(r.label||r.key)+'  ·  '+r.stamp+'\n'+
        (r.status==='ok'?L(r.eligible+' eligible abstracts',r.eligible+' چکیدهٔ واجد شرایط'):L('Unavailable','در دسترس نبود'))),
      rows.length?L('Tehran time · Counts before merging duplicates.','زمان تهران · تعداد پیش از حذف تکراری‌ها.'):
      L('Results appear after your first saved topic runs.','پس از اولین اجرای موضوع ذخیره‌شده، نتایج اینجا نمایش داده می‌شوند.')].join('\n\n'),
      [line(L('＋ Manage topic sources','＋ افزودن و مدیریت منابع'),'pick'),line(L('↻ Refresh','↻ تازه‌سازی'),'sources'),home])
  }
  if(action==='library'){
    const rows=await q(`SELECT * FROM (SELECT DISTINCT ON (a.article) a.run,a.article,a.paper->>'title' title,
       a.paper->>'titleTranslated' translated,r.finished FROM run_articles a JOIN runs r ON r.id=a.run
       WHERE a.paper IS NOT NULL ORDER BY a.article,r.finished DESC,r.id) latest
       ORDER BY finished DESC,article LIMIT 7 OFFSET $1`,[page*6])
    const nav=pages(rows),items=rows.slice(0,6)
    return view([L('📚 Saved summaries','📚 خلاصه‌های ذخیره‌شده'),
      items.length?L('Choose a paper to read its findings.','برای خواندن یافته‌ها یک مقاله را انتخاب کنید.'):
      L('Run a saved topic to start your library.','برای ساخت کتابخانه یک موضوع ذخیره‌شده را اجرا کنید.'),
      ...items.map((r,i)=>(page*6+i+1)+'. '+short(r.translated||r.title,145))].join('\n\n'),
      [...items.map((r,i)=>line((page*6+i+1)+' · '+short(r.translated||r.title,33),'paper:'+page+':'+i)),
       ...(nav.length?[nav]:[]),home],{library:items.map(r=>[r.run,r.article]),page})
  }
  if(action==='paper' || action==='detail'){
    const selected=s.page===page && s.library?.[extra]
    if(!Array.isArray(selected)) return view(L('Open the library again','کتابخانه را دوباره باز کنید'),[line(L('Library','کتابخانه'),'library'),home])
    const [row]=await q('SELECT paper FROM run_articles WHERE run=$1 AND article=$2',selected)
    if(!row?.paper) return menu()
    const p=row.paper,detail=action==='detail'
    const fields=detail?[[L('Introduction','مقدمه'),p.introduction],[L('Methods','روش'),p.methods],[L('Limitations','محدودیت‌ها'),p.limitations]]:
      [[L('Findings','یافته‌ها'),p.findings],[L('Conclusion','نتیجه‌گیری'),p.conclusion]]
    const parts=[short(p.titleTranslated||p.title,300),[p.journal,p.year].filter(Boolean).join(' · '),
      ...fields.map(([title,text])=>title+'\n'+(text||'—')),L('Abstract summary · Review pending','خلاصهٔ چکیده · در انتظار بررسی')]
    const link=/^https?:\/\/\S+$/i.test(p.url)?[[{text:L('Open original ↗','مشاهدهٔ مقاله ↗'),url:p.url}]]:[]
    return view(short(parts.join('\n\n'),3800),[...link,line(detail?L('Findings','یافته‌ها'):L('Methods & limitations','روش و محدودیت‌ها'),
      (detail?'paper:':'detail:')+page+':'+extra),line(L('‹ Library','بازگشت به کتابخانه'),'library:'+page),home],s)
  }
  if(action==='retry') {
    await q(`UPDATE deliveries SET status='pending',attempts=0,next_try=now() WHERE id=$1 AND status='failed' AND recipient<>''`,[id])
    return menu(L('Check history for delivery status','وضعیت ارسال را در تاریخچه بررسی کنید'))
  }
  if(action==='history') {
    const rows=await q(`SELECT t.name,r.status,d.status ds,d.id,d.channel,to_char(r.created AT TIME ZONE 'Asia/Tehran','MM-DD HH24:MI') stamp,
      r.coverage::text LIKE '%"failed"%' partial FROM runs r JOIN topics t ON r.topic=t.id LEFT JOIN deliveries d ON d.run=r.id
      ORDER BY r.created DESC,d.id LIMIT 7 OFFSET $1`,[page*6])
    const nav=pages(rows),items=rows.slice(0,6)
    return view(L('🕓 Run history','🕓 تاریخچهٔ اجرا')+'\n\n'+(items.map(r=>[r.stamp,r.name,labels[r.status],r.partial?L('Partial coverage','پوشش ناقص'):'',labels[r.channel],labels[r.ds]].filter(Boolean).join(' · ')).join('\n\n')||L('No runs','بدون اجرا')),
      [...items.filter(r=>r.ds==='failed').map(r=>line(L('Retry ','تلاش مجدد ')+r.id+' '+labels[r.channel],'retry:'+r.id)),...(nav.length?[nav]:[]),[button(L('↻ Refresh','↻ تازه‌سازی'),'history:'+page),button(L('Library','کتابخانه'),'library')],home])
  }
  const select=`SELECT t.*,s.*,to_char(next_at AT TIME ZONE zone,'YYYY-MM-DD HH24:MI') stamp FROM topics t JOIN schedules s ON s.topic=t.id WHERE NOT deleted `
  if(['list','schedule','pick'].includes(action)) {
    const rows=await q(select+' ORDER BY '+(action==='list'?'t.id':'next_at,t.id')+' LIMIT 7 OFFSET $1',[page*6])
    const nav=pages(rows)
    return view(rows.length?L('Select a topic · Tehran','موضوع را انتخاب کنید · تهران'):L('No topics yet','هنوز موضوعی ندارید'),
      [...rows.slice(0,6).map(t=>line((t.active?(action==='list'?'▶ ':t.stamp+' '):'⏸ ')+t.name.slice(0,36),(action==='pick'?'manage:':'show:')+t.id)),
       ...(nav.length?[nav]:[]),line(L('New topic','موضوع جدید'),'add'),home])
  }
  if(['show','edit','clock','toggle','run','delete','confirm'].includes(action)) {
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
      return view((queued.length?L('✓ Search queued','✓ جست‌وجو در صف است'):L('Already queued or running','در صف یا در حال اجرا'))+'\n'+t.name+'\n\n'+L('Your regular schedule stays the same.','زمان‌بندی عادی شما تغییری نمی‌کند.'),[line(L('Check progress','مشاهدهٔ وضعیت'),'history'),line(L('Back to topic','بازگشت به موضوع'),'show:'+id),home])
    }
    if(action==='show') return view(describe(t)+'\n'+(t.active?L('Next ','بعدی ')+t.stamp:L('Paused','متوقف')),[
      [button(L('Run now','اجرای فوری'),'run:'+id),button(L('Edit','ویرایش'),'edit:'+id)],
      line(L('＋ Manage sources','＋ مدیریت منابع'),'manage:'+id),
      line(L('Change time','تغییر ساعت')+' · '+t.at_time.slice(0,5),'clock:'+id),
      [button(t.active?L('Pause','توقف'):L('Resume','ادامه'),'toggle:'+id),button(L('Delete','حذف'),'delete:'+id)],home])
    s={...t,step:action==='clock'?'time':'name',timeOnly:action==='clock'}
  }
  const examples=['Artificial intelligence in medical imaging','Solar power forecasting','Digital feedback in higher education']
  if(action==='add') s={step:'name'}
  if(!s.step && !cb && !key && input) s={step:'name'}
  if(!s.step) return menu()
  const steps=['name','language','amount','frequency','days','time','destination','review']
  const stepIndex=step=>[1,2,3,4,4,5,6,7][steps.indexOf(step)]
  if(s.step==='review' && action==='change' && ['language','amount','destination'].includes(arg)){
    s.step=arg
    s.single=true
    s.timeOnly=false
  }
  if(key==='back') {
    if(s.single) {s.step='review';delete s.single}
    else if(s.step==='days' && s.days.length>0) s.days.pop()
    else if(s.step==='time' && !s.timeOnly && s.days.length<7) {
      s.days.pop()
      s.step='days'
    } else if(s.step==='time' && s.timeOnly) {
      s.step='review'
    } else if(s.step==='destination') {
      delete s.hour
      s.step='time'
    } else s.step=({language:'name',amount:'language',frequency:'amount',days:'frequency',time:'frequency',review:'destination'})[s.step]||'name'
  }
  const prompt=(text,rows=[])=>{
    const i=stepIndex(s.step)
    const head=s.single?L('Edit selection','ویرایش انتخاب'):s.timeOnly?L('🕓 Edit time','🕓 ویرایش ساعت'):
      (s.step==='review'?L('Review & save','بازبینی و ذخیره'):L('Research topic','موضوع پژوهش'))+'  ·  '+i+'/7'
    const progress='●'.repeat(i)+'○'.repeat(7-i)
    const nav=[]
    if(i>1 && !s.timeOnly) nav.push(button(L('‹ Back','بازگشت'),'back'))
    nav.push(button(L('Cancel','انصراف'),s.id?'show:'+s.id:'home'))
    const context=!['time','name','review'].includes(s.step)?short(s.name,75)+'\n\n':''
    return view(head+'\n'+(s.timeOnly||s.single?'':progress+'\n')+'\n'+context+text,[...rows,nav],s)
  }
  if(action==='example' && s.step==='name' && examples[id]) {
    s.name=examples[id];s.step='language'
  }
  if(key==='quick' && !s.single && !s.id && s.step==='language' && configured('telegram')) {
    Object.assign(s,{language:fa?'Persian':'English',amount:3,days:[0,1,2,3,4,5,6],
      at_time:'09:00',destination:'telegram',step:'review'})
  }
  if(s.step==='name') {
    if(!cb && !key && input.length && input.length<=200) s.name=input
    else if(key!=='keep'||!s.name) return prompt(L('Type a topic (1–200 characters) or pick an example.','موضوع را بنویسید (۱ تا ۲۰۰ نویسه) یا نمونه‌ای انتخاب کنید.'),s.name?[line(L('Keep · ','حفظ · ')+short(s.name,36),'keep')]:
      [line(L('AI in medical imaging','هوش مصنوعی در تصویربرداری پزشکی'),'example:0'),line(L('Solar forecasting','پیش‌بینی انرژی خورشیدی'),'example:1'),line(L('Digital feedback','بازخورد دیجیتال'),'example:2')])
    s.step='language'
  }
  if(s.step==='language') {
    if(!['Persian','English'].includes(key)) return prompt(L('Choose the report language.','زبان گزارش را انتخاب کنید.'),
      [[button('English','English'),button('فارسی','Persian')],...(!s.id && !s.single && configured('telegram')?[line(L('Quick setup · Daily 09:00 · 3 papers','تنظیم سریع · روزانه ۰۹:۰۰ · ۳ مقاله'),'quick')]:[])])
    s.language=key;s.step=s.single?'review':'amount'
  }
  if(s.step==='amount') {
    if(!/^[1-8]$/.test(key)) return prompt(L('Maximum articles','حداکثر تعداد مقاله'),[1,5].map(i=>[0,1,2,3].map(j=>button(String(i+j),String(i+j)))))
    s.amount=Number(key);s.step=s.single?'review':'frequency'
  }
  if(s.step==='frequency') {
    if(!['daily','once','twice'].includes(key)) return prompt(L('Frequency','تناوب'),[line(L('Daily','روزانه'),'daily'),line(L('Weekly','هفتگی'),'once'),line(L('Twice weekly','هفته‌ای دو بار'),'twice')])
    s.days=key==='daily'?[0,1,2,3,4,5,6]:[]
    s.required=key==='twice'?2:1;s.step=s.days.length?'time':'days'
  }
  if(s.step==='days') {
    if(action==='day' && week[id] && !s.days.includes(id)) s.days.push(id)
    if(s.days.length<s.required) {
      const remaining=[6,0,1,2,3,4,5].filter(i=>!s.days.includes(i)).map(i=>button(days[i],'day:'+i))
      const rows=[]
      while(remaining.length) rows.push(remaining.splice(0,3))
      return prompt(s.days.length?L('First day · ','روز اول · ')+days[s.days[0]]+'\n'+L('Choose a second day','روز دوم را انتخاب کنید'):L('Choose a weekday','روز هفته را انتخاب کنید'),rows)
    }
    s.step='time'
  }
  if(key==='hours' && ['destination','review'].includes(s.step)){
    s.timeOnly=s.single||s.step==='review'
    delete s.single
    s.step='time'
  }
  if(s.step==='time') {
    const pad=n=>String(n).padStart(2,'0')
    const grid=(count,width,cell)=>Array.from({length:count/width},(_,row)=>
      Array.from({length:width},(_,col)=>cell(row*width+col)))
    const typed=cb?'':digits(input).replace(/\s*[:：]\s*/,':')
    const time=cb?(action==='time'?arg+':'+extra:''):typed
    const slot=time.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
    if(slot) {
      s.at_time=pad(slot[1])+':'+slot[2]
      delete s.hour
      s.step=s.timeOnly?'review':'destination'
    } else {
      if(key==='hours') delete s.hour
      if(action==='hour' && /^([01]\d|2[0-3])$/.test(arg)) s.hour=arg
      const header=[s.name,L('Tehran · 24-hour clock','تهران · قالب ۲۴ ساعته'),
        typed?L('Invalid time. Try 08:35 or 21:07.','زمان نامعتبر است. مثلاً ۰۸:۳۵ یا ۲۱:۰۷ را وارد کنید.'):
        L('You can also type a time like 8:35.','می‌توانید زمان را هم بنویسید، مثلاً ۸:۳۵.')].join('\n')
      if(!s.hour) {
        const current=s.at_time?.slice(0,5)
        const keep=current?[line(L('Keep ','حفظ ساعت ')+current,'time:'+current)]:[]
        return prompt(header+'\n\n'+L('Choose an hour','ساعت را انتخاب کنید'),
          [...keep,...grid(24,4,i=>button(pad(i),'hour:'+pad(i)))])
      }
      const hour=s.hour
      const choose=i=>button(hour+':'+pad(i),'time:'+hour+':'+pad(i))
      const back=line(L('Change hour','تغییر ساعت'),'hours')
      if(action==='range' && /^[0-5]$/.test(arg)) {
        return prompt(header+'\n\n'+L('Choose the exact time','زمان دقیق را انتخاب کنید'),
          [...grid(10,2,i=>choose(id*10+i)),line(L('All minutes','همهٔ دقیقه‌ها'),'hour:'+hour),back])
      }
      return prompt(header+'\n\n'+L('Choose a time or a minute range','زمان یا بازهٔ دقیقه را انتخاب کنید'),
        [...grid(12,3,i=>choose(i*5)),...grid(6,3,i=>button(i+'0–'+i+'9','range:'+i)),back])
    }
  }
  if(s.step==='destination') {
    const choices=['telegram','bale','both'].filter(configured)
    if(!choices.includes(key)) return prompt(s.at_time+L(' Tehran',' تهران')+'\n'+(choices.length?L('Destination','مقصد'):L('Configure a bot token and chat ID in .env','توکن و شناسه مقصد را در .env تنظیم کنید')),[...choices.map(c=>line(labels[c],c)),line(L('Change time','تغییر ساعت'),'hours')])
    s.destination=key;s.step='review'
  }
  delete s.single
  if(key!=='save') return prompt(describe(s),[line(L('✓ Save','✓ ذخیره'),'save'),
    [button(L('Language','زبان'),'change:language'),button(L('Paper count','تعداد مقاله'),'change:amount')],
    [button(L('Change time','تغییر ساعت'),'hours'),button(L('Destination','مقصد'),'change:destination')],
    line(L('Start over','از ابتدا'),s.id?'edit:'+s.id:'add')])
  const params=[s.name,s.language,s.amount,s.destination]
  const [topic]=s.id?await q('UPDATE topics SET name=$1,language=$2,amount=$3,destination=$4 WHERE id=$5 AND NOT deleted RETURNING id',[...params,s.id]):
    await q('INSERT INTO topics(name,language,amount,destination) VALUES($1,$2,$3,$4) RETURNING id',params)
  if(!topic) return menu()
  const [schedule]=await q(`INSERT INTO schedules(topic,days,at_time,next_at) VALUES($1,$2,$3,next_slot($2,$3,'Asia/Tehran'))
    ON CONFLICT(topic) DO UPDATE SET days=excluded.days,at_time=excluded.at_time,next_at=excluded.next_at
    RETURNING to_char(next_at AT TIME ZONE zone,'YYYY-MM-DD HH24:MI') stamp`,[topic.id,s.days,s.at_time])
  return view(L('Saved','ذخیره شد')+'\n'+describe(s)+'\n'+(s.active===false?L('Paused','متوقف'):schedule.stamp),[line(L('＋ Add sources','＋ افزودن منابع'),'manage:'+topic.id),line(L('View topic','نمایش موضوع'),'show:'+topic.id),home])
}

// Only register shortcuts for this installation's private owner chat.
async function shortcuts(lang) {
  const entries=[
    ['start','Open dashboard','پیشخوان پژوهش'],
    ['new','Create a topic','موضوع جدید'],
    ['topics','Manage topics','مدیریت موضوع‌ها'],
    ['schedule','Upcoming searches','جست‌وجوهای بعدی'],
    ['library','Read saved papers','کتابخانهٔ مقاله‌ها'],
    ['history','Check progress and deliveries','وضعیت اجرا و ارسال'],
    ['sources','Last source checks','وضعیت منابع'],
    ['settings','Language and channels','زبان و مقصدها'],
    ['cancel','Leave the current draft','انصراف از پیش‌نویس'],
    ['help','How to use the bot','راهنما']
  ]
  const scope={type:'chat',chat_id:owner}
  const current=await api('telegram','getMyCommands',{scope})
  if(!current.ok || current.result.some(c=>!entries.some(e=>e[0]===c.command && e.slice(1).includes(c.description)))) return
  const commands=entries.map(([command,en,fa])=>({command,description:lang==='fa'?fa:en}))
  if(JSON.stringify(commands)===JSON.stringify(current.result)) return
  const result=await api('telegram','setMyCommands',{scope,commands})
  if(!result.ok) console.error('Shortcut setup failed',result.error_code)
}
let offset
async function poll() {
  if(offset===undefined) {
    const info=await api('telegram','getWebhookInfo',{})
    if(!info.ok||info.result.url) throw Error('Webhook conflict or unavailable')
    offset=Number((await pool.query('SELECT max(id) id FROM bot_updates')).rows[0].id||0)+1
    const [user]=(await pool.query('SELECT lang FROM settings WHERE owner=$1',[owner])).rows
    if(user?.lang) shortcuts(user.lang).catch(()=>console.error('Shortcut setup unavailable'))
    console.log('Private Telegram dashboard polling enabled')
  }
  const updates=await api('telegram','getUpdates',{offset,timeout:25,allowed_updates:['message','callback_query']})
  if(!updates.ok) throw Error('Polling unavailable')
  for(const u of updates.result) {
    const ack=u.callback_query?api('telegram','answerCallbackQuery',{callback_query_id:u.callback_query.id}).catch(()=>{}):null
    const reply=await transaction(q=>dashboard(q,u))
    offset=u.update_id+1
    if(!reply) continue
    if(['fa','en'].includes(u.callback_query?.data)) shortcuts(u.callback_query.data).catch(()=>console.error('Shortcut setup unavailable'))
    await ack
    if(u.callback_query?.message?.message_id) {
      const edited=await api('telegram','editMessageText',{...reply,message_id:u.callback_query.message.message_id})
      if(edited.ok||edited.description?.includes('message is not modified')) continue
    }
    const sent=await api('telegram','sendMessage',reply)
    if(!sent.ok) console.error('Telegram menu failed',sent.error_code)
  }
}
module.exports={dashboard,poll}
