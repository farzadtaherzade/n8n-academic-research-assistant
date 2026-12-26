const {authorized,initialize}=require('./runtime')
const {pool}=require('./research')
const routes=['menu','topics','schedule','sources','library']
async function route(u){
  if(!authorized(u))return
  const key=u.callback_query?.data||u.message?.text?.trim()||''
  const cmd=key.split(':')[0]
  if(['sources','/sources','pick','manage','catalog','include','remove','input'].includes(cmd))return 'sources'
  if(['library','/library','history','/history','retry','detail','paper','stats'].includes(cmd))return 'library'
  if(['list','/topics','show','run','toggle','confirm','delete'].includes(cmd))return 'topics'
  if(['home','lang','settings','help','fa','en'].includes(cmd)||key.startsWith('/')&&!['/new','/schedule'].includes(cmd))return 'menu'
  if(u.message){
    const [user]=(await pool.query('SELECT state FROM settings WHERE owner=$1',[process.env.TELEGRAM_ADMIN_ID])).rows
    if(user?.state?.adding&&!key.startsWith('/'))return 'sources'
  }
  return 'schedule'
}
class ResearchRouter{
  description={
    displayName:'Research Router',name:'researchRouter',version:1,group:['transform'],
    description:'Verify the private owner and route a command or wizard response',
    defaults:{name:'Research Router'},inputs:['main'],outputs:routes.map(()=>'main'),
    outputNames:['Dashboard','Topics','Scheduling','Sources','Library'],properties:[]
  }
  async execute(){
    await initialize()
    const u=this.getInputData()[0].json
    const selected=await route(u)
    return routes.map(name=>name===selected?[{json:{...u,route:selected}}]:[])
  }
}
module.exports={ResearchRouter,route}
