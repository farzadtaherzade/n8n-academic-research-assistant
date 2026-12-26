const https=require('node:https')
const env=process.env
const telegram=env.TELEGRAM_PROXY?new https.Agent({
  keepAlive:true,proxyEnv:{HTTPS_PROXY:env.TELEGRAM_PROXY}
}):undefined

// Keep credentials in the node process and out of workflow items and errors.
function api(channel,method,payload,signal){
  const tg=channel==='telegram'
  const host=tg?'api.telegram.org':'tapi.bale.ai'
  const token=tg?env.TELEGRAM_BOT_TOKEN:env.BALE_BOT_TOKEN
  return new Promise((resolve,reject)=>{
    const data=Buffer.from(JSON.stringify(payload))
    const req=https.request({hostname:host,method:'POST',path:'/bot'+token+'/'+method,
      agent:tg?telegram:undefined,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000),
      headers:{'content-type':'application/json','content-length':data.length}},res=>{
      let body=''
      res.setEncoding('utf8')
      res.on('data',chunk=>{body+=chunk})
      res.on('error',()=>reject(Error('Messenger response interrupted')))
      res.on('end',()=>{
        try{resolve(JSON.parse(body))}catch{reject(Error('Invalid messenger response'))}
      })
    })
    req.on('error',e=>reject(Error('Messenger request failed '+(e.code||''))))
    req.end(data)
  })
}
module.exports={api}
