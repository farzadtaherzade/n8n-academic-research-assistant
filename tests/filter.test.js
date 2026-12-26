const test = require('node:test')
const assert = require('node:assert/strict')
const workflow = require('../workflow.json')
const run = new Function('$input','$',workflow.nodes.find(n=>n.name==='Filter New Articles').parameters.jsCode)
function filter(scheduled,seen=[],count=28) {
  const candidates = Array.from({length:count},(_,i)=>({articleKey:'doi:'+i,manualInputs:[],sources:['s'],abstract:'abstract'}))
  const input={first:()=>({json:{plan:{count:1},candidates,availableCount:1,sourceStatus:{s:'ok'},sourceCoverage:{}}})}
  const lookup = name=>{
    if(name==='Build Search Targets') return {all:()=>[{json:{label:'s'}}]}
    if(!scheduled) throw Error('not executed')
    return {first:()=>({json:{job:'job',seen}})}
  }
  return run(input,lookup)[0].json
}
test('history is applied before the shortlist limit',()=>{
  const keys=Array.from({length:27},(_,i)=>'doi:'+i)
  assert.deepEqual(filter(true,keys).candidates.map(p=>p.articleKey),['doi:27'])
  assert.equal(filter(false,keys).candidates[0].articleKey,'doi:0')
})
test('an all-seen schedule takes the empty branch',()=>{
  assert.equal(filter(true,['doi:0'],1).candidates.length,0)
  assert.throws(()=>filter(false,[],0),/No eligible/)
})
test('all workflow graphs have unique nodes and valid edges',()=>{
  for(const w of [workflow,require('../workflows/scheduler.json'),require('../workflows/telegram.json'),require('../workflows/delivery.json')]){
    const names=new Set(w.nodes.map(n=>n.name))
    assert.equal(names.size,w.nodes.length)
    for(const [name,links] of Object.entries(w.connections)){
      assert.ok(names.has(name))
      for(const edge of links.main.flat()) assert.ok(names.has(edge.node))
    }
  }
})

test('incomplete AI output gets one compact retry with original evidence only',()=>{
  const find=name=>workflow.nodes.find(n=>n.name===name)
  const validate=new Function('$input',find('Validate AI Format').parameters.jsCode)
  const check=json=>validate({first:()=>({json})})[0].json.complete
  assert.equal(find('Complete AI Response').parameters.conditions.conditions[0].leftValue,'={{ $json.complete }}')
  const result=(content,finish_reason='stop')=>({choices:[{finish_reason,message:{content}}]})
  const valid=JSON.stringify({synthesis:'No eligible papers',papers:[]})
  assert.equal(check(result(valid)),true)
  assert.equal(check(result(valid,'length')),false)
  assert.equal(check(result('invalid')),false)
  assert.equal(check(result('{}')),false)
  const retry=find('Retry Incomplete Report')
  const body=new Function('$','$env','return '+retry.parameters.jsonBody.slice(3,-2))
  const data={topic:'test',count:1,language:'Persian',candidates:Array.from({length:10},(_,i)=>({id:i,title:'Paper',abstract:'Example'}))}
  const request=body(()=>({first:()=>({json:data})}),{AI_MODEL:'test'})
  assert.equal(JSON.parse(request.messages[1].content).candidates.length,4)
  assert.equal(workflow.connections[retry.name].main[0][0].node,'Build Research Report')
})

test('a truncated search plan uses only the validated topic as fallback',()=>{
  const plan=new Function('$input','$',workflow.nodes.find(n=>n.name==='Search Plan').parameters.jsCode)
  const request={topic:'Solar energy forecasting',translation:'Persian'}
  for(const content of ['invalid','{}','null','{"query":7}']){
    const [item]=plan({first:()=>({json:{choices:[{message:{content}}]}})},()=>({first:()=>({json:request})}))
    assert.equal(item.json.queryOrigin,'topic')
    assert.equal(item.json.query,request.topic)
    assert.equal(item.json.language,'Persian')
  }
})
