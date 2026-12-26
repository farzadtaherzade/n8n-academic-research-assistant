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
test('both workflow graphs have unique nodes and valid edges',()=>{
  for(const w of [workflow,require('../workflows/scheduler.json')]){
    const names=new Set(w.nodes.map(n=>n.name))
    assert.equal(names.size,w.nodes.length)
    for(const [name,links] of Object.entries(w.connections)){
      assert.ok(names.has(name))
      for(const edge of links.main.flat()) assert.ok(names.has(edge.node))
    }
  }
})
