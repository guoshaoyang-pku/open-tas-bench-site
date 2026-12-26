import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {check,simulate} from './observe.mjs'
const src=resolve(process.env.GARAGE_SRC),spec=JSON.parse(read('binding.json'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=read('actions.json'),t=JSON.parse(bytes),out=process.argv[2]
assert.equal(sha(bytes),spec.input_sha256)
check(src,spec)
assert.equal(sha(read(join(src,'adapter.mjs'))),spec.adapter_sha256)
const {tape}=await import(join(src,'adapter.mjs'))
assert.deepEqual(t,tape(t.parts,t.rods,t.controls,t.limit))
const c=t.controls
if(spec.mode==='automatic')assert.deepEqual(c,[])
else {
 assert(['throw','drag'].includes(spec.mode))
 assert.deepEqual(c[0],[0,'down',...t.parts[0].slice(0,2)])
 assert.deepEqual(c.at(-1),[c.length-2,'up'])
 for(let j=1;j<c.length-1;j++)assert.deepEqual(c[j].slice(0,2),[j-1,'move'])
 if(spec.mode==='throw')assert.equal(c.length,3)
}
const {trace,hold,images,result}=await simulate(src,t,spec,true)
assert.equal(result.motors.length,t.parts.filter(p=>p[2]).length)
if(spec.mode==='drag')assert(result.firstMotion<c.at(-1)[0]&&c.at(-1)[0]<spec.tick)
assert.deepEqual([...images.keys()],spec.select)
if(out){assert(['A','B'].includes(out));mkdirSync(out)}
function emit(f,b){
 if(out)writeFileSync(join(out,f),b,{flag:'wx'})
 else assert(read(f).equals(Buffer.from(b)),f)
}
const text=rows=>rows.map(a=>JSON.stringify(a)+'\n').join('')
const trajectory=text(trace),post=text(hold)
assert.equal(sha(trajectory),spec.trace_sha256)
emit('trace.jsonl',trajectory);emit('hold.jsonl',post)
const frames=[]
for(const [frame,b] of images){
 const file='frame-'+String(frame).padStart(3,'0')+'.png'
 emit(file,b);frames.push({frame,file,sha256:sha(b)})
}
const capture={id:spec.id,input_sha256:sha(bytes),trace_sha256:sha(trajectory),rows:trace.length,hold_sha256:sha(post),extraSteps:hold.length,node:process.version,platform:process.platform,arch:process.arch,...result,frames}
emit('capture.json',JSON.stringify(capture,null,2)+'\n')
console.log(spec.id,out||'replay',spec.tick,'won',sha(trajectory),sha(post),frames.length,'PNG PASS')
