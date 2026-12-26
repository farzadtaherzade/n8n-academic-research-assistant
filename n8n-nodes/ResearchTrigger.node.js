const {listen}=require('./runtime')
class ResearchTrigger {
  description={
    displayName:'Research Trigger',name:'researchTrigger',group:['trigger'],version:1,
    description:'Receive private bot updates or watch the saved report queue',
    defaults:{name:'Research Trigger'},inputs:[],outputs:['main'],
    properties:[{displayName:'Listen For',name:'source',type:'options',default:'telegram',
      options:[{name:'Private Telegram Updates',value:'telegram'},{name:'Due Deliveries',value:'delivery'}]}]
  }
  async trigger(){
    const source=this.getNodeParameter('source')
    const controller=new AbortController()
    // Editor tests must never compete with the production long poll.
    if(this.getMode()==='manual')return {
      manualTriggerFunction:async()=>{this.emit([[{json:{preview:true,source}}]])},
      closeFunction:async()=>{}
    }
    const task=listen(source,data=>this.emit([[{json:data}]]),controller.signal)
    return {closeFunction:async()=>{controller.abort();await task}}
  }
}
module.exports={ResearchTrigger}
