const catalog={
  crossref:'Crossref',openalex:'OpenAlex',doaj:'DOAJ',semantic_scholar:'Semantic Scholar',
  europe_pmc:'Europe PMC / PubMed',eric:'ERIC',ieee:'IEEE Xplore',scopus:'Scopus'
}
const available=id=>Object.hasOwn(catalog,id)&&
  (!['ieee','scopus'].includes(id)||process.env[id.toUpperCase()+'_ENABLED']==='true')
function journal(input){
  const v=input.toUpperCase().replace(/^ISSN[: ]*/,'').replace(/[-\s]/g,'')
  if(!/^\d{7}[\dX]$/.test(v))return
  const sum=[...v].reduce((n,c,i)=>n+(c==='X'?10:Number(c))*(8-i),0)
  if(sum%11===0)return v.slice(0,4)+'-'+v.slice(4)
}
function article(input){
  if(input.length>500 || /[,\s]/.test(input))return
  let value
  try { value=decodeURIComponent(input) } catch { return }
  const doi=value.match(/(?:^|\/|doi:)(10\.\d{4,9}\/[^\s?#,]+)/i)
  if(doi)return doi[1].toLowerCase()
  if(/^https?:\/\/(?:pubmed\.ncbi\.nlm\.nih\.gov\/\d+|(?:pmc\.ncbi\.nlm\.nih\.gov|www\.ncbi\.nlm\.nih\.gov)\/(?:pmc\/)?articles\/PMC\d+|(?:www\.)?openalex\.org\/W\d+|(?:www\.)?semanticscholar\.org\/paper\/(?:[^/]+\/)?[a-f0-9]{40})(?:[/?#]|$)/i.test(value))return input
}
async function resources({q,s,action,arg,extra,input,cb,L,view,line,button,home,digits}){
  const id=action==='manage'?Number(arg):s.resourceTopic
  if(!Number.isSafeInteger(id)) return view(L('Select a topic','موضوع را انتخاب کنید'),[line(L('Topics','موضوع‌ها'),'list'),home])
  const [topic]=await q('SELECT name,resources FROM topics WHERE id=$1 AND NOT deleted FOR UPDATE',[id])
  if(!topic)return view(L('Topic unavailable','موضوع در دسترس نیست'),[home])
  const r={databases:[],journals:[],articles:[],...topic.resources}
  const state={resourceTopic:id}
  const back=line(L('‹ Sources','بازگشت به منابع'),'manage:'+id)
  const cancel=[back,home]
  if(action==='input' && ['journals','articles'].includes(arg)){
    const prompt=arg==='journals'?L('Enter the journal ISSN\nExample 2045-2322','شناسهٔ ISSN مجله را وارد کنید\nنمونه 2045-2322'):
      L('Send one DOI or article link\nDOI · PubMed · PMC · OpenAlex · Semantic Scholar','یک DOI یا لینک مقاله بفرستید\nDOI · PubMed · PMC · OpenAlex · Semantic Scholar')
    return view(prompt,cancel,{...state,adding:arg})
  }
  let note=''
  if(!cb && s.adding) {
    const kind=s.adding
    const value=kind==='journals'?journal(digits(input)):article(input)
    if(!value) return view(L('Invalid identifier. Check the format and try again.','شناسه معتبر نیست. قالب ورودی را بررسی و دوباره ارسال کنید.'),cancel,s)
    if(r[kind].includes(value)) note=L('Already added','قبلاً اضافه شده است')
    else if(r[kind].length>=5) note=L('Five per type. Remove one first.','حداکثر پنج مورد از هر نوع. ابتدا یکی را حذف کنید.')
    else { r[kind].push(value);note=L('✓ Saved for the next search','✓ برای جست‌وجوی بعدی ذخیره شد') }
  }
  if(action==='include') {
    if(r.databases.includes(arg))r.databases=r.databases.filter(d=>d!==arg)
    else if(available(arg))r.databases.push(arg)
    else note=L('Configure the API key first.','ابتدا کلید API را تنظیم کنید.')
  }
  if(action==='remove' && ['journals','articles'].includes(arg) && /^\d$/.test(extra)){
    const value=s[arg]?.[Number(extra)]
    r[arg]=r[arg].filter(v=>v!==value)
    note=L('Removed from this topic','از این موضوع حذف شد')
  }
  if(action==='include'||action==='remove'||(!cb && s.adding))
    await q('UPDATE topics SET resources=$1 WHERE id=$2',[r,id])
  if(action==='include'||action==='catalog'){
    const rows=Object.entries(catalog).map(([k,name])=>line((r.databases.includes(k)?'✓ ':available(k)?'＋ ':'🔒 ')+name,'include:'+k))
    return view([topic.name,note,L('Always search these databases alongside automatic selection. Tap again to unpin.','این پایگاه‌ها همیشه در کنار انتخاب خودکار جست‌وجو می‌شوند. برای برداشتن انتخاب دوباره بزنید.')].filter(Boolean).join('\n'),[...rows,...cancel],state)
  }
  const list=['journals','articles'].flatMap(kind=>r[kind].map((v,i)=>line('− '+v.slice(0,45),'remove:'+kind+':'+i)))
  return view([topic.name,note,L('Automatic search is on','جست‌وجوی خودکار فعال است'),
    r.databases.map(k=>catalog[k]).join(' · '),
    L('Journals via Crossref · ','مجله‌ها از طریق Crossref · ')+r.journals.length+' / 5',
    L('Articles · ','مقاله‌ها · ')+r.articles.length+' / 5',
    list.length?L('Tap − to remove a source.','برای حذف منبع روی − بزنید.'):''].filter(Boolean).join('\n'),
    [line(L('＋ Databases','＋ پایگاه علمی'),'catalog'),
     [button(L('＋ Journal','＋ مجله'),'input:journals'),button(L('＋ Article','＋ مقاله'),'input:articles')],
     ...list,line(L('Run now','اجرای فوری'),'run:'+id),line(L('‹ Topic','بازگشت به موضوع'),'show:'+id),home],
    {...state,articles:r.articles,journals:r.journals})
}
module.exports={resources,journal,article}
