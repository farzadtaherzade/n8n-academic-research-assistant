const {transaction,claim,finish,reserve,sendPart,record,api}=require('./research')
const {dashboard,shortcuts}=require('./dashboard')
const {authorized,initialize}=require('./runtime')
const operations={
  claim:'Claim Due Runs',finish:'Record Run Outcome',menu:'Dashboard and Settings',
  topics:'Topic Actions',schedule:'Schedule Wizard',sources:'Academic Sources',library:'Library and History',
  edit:'Update Telegram Menu',reply:'Send Telegram Menu',reserve:'Reserve Next Delivery',
  telegram:'Deliver Telegram Report',bale:'Deliver Bale Report',record:'Record Delivery Status'
}
async function executeAction(op,data){
  if(data.preview)return
  await initialize()
  if(op==='claim')return transaction(claim)
  if(op==='finish')return transaction(q=>finish(q,data))
  if(op==='reserve'){
    const d=await reserve()
    if(!d)return
    return {delivery:d}
  }
  if(op==='record')return record(data.delivery,data.response)
  if(op==='telegram'||op==='bale'){
    const d=data.delivery
    if(d.channel!==op)throw Error('Incorrect delivery channel')
    const res=await sendPart(d)
    return {delivery:d,response:{ok:res.ok,parameters:res.parameters}}
  }
  if(op==='edit'||op==='reply'){
    if(String(data.reply?.chat_id)!==process.env.TELEGRAM_ADMIN_ID)throw Error('Invalid menu recipient')
    if(op==='edit'){
      const edited=await api('telegram','editMessageText',{...data.reply,message_id:data.message_id})
      if(edited.ok||edited.description?.includes('message is not modified'))return {updated:true}
    }
    const sent=await api('telegram','sendMessage',data.reply)
    if(!sent.ok)throw Error('Telegram rejected menu '+sent.error_code)
    return {sent:true}
  }
  if(!authorized(data)||data.route!==op)return
  const reply=await transaction(q=>dashboard(q,data))
  if(!reply)return
  const cb=data.callback_query
  if(['fa','en'].includes(cb?.data))shortcuts(cb.data).catch(()=>{})
  return {reply,message_id:cb?.message?.message_id}
}
class ResearchAction {
  description={
    displayName:'Research Action',name:'researchAction',version:1,group:['transform'],
    description:'Manage scheduled research, Telegram menus and delivery receipts',
    defaults:{name:'Research Action'},inputs:['main'],outputs:['main'],
    properties:[{displayName:'Operation',name:'operation',type:'options',default:'menu',
      options:Object.entries(operations).map(([value,name])=>({name,value}))}]
  }
  async execute(){
    const op=this.getNodeParameter('operation',0)
    const result=await executeAction(op,this.getInputData()[0].json)
    return [result?[{json:result}]:[]]
  }
}
module.exports={ResearchAction,executeAction}
