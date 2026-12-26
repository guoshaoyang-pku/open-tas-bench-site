import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
export const read=readFileSync;
export const parse=p=>JSON.parse(read(p));
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const spec=parse('binding.json');
export const bytes=read('actions.json');
assert.equal(sha(bytes),spec.input_sha256);
export const input=JSON.parse(bytes);
const out=process.argv[2];
assert(!out || ['A','B'].includes(out));
if(out)mkdirSync(out,{recursive:true});
function emit(file,bytes){
  if(out)writeFileSync(join(out,file),bytes);
  else assert(read(file).equals(Buffer.from(bytes)),'Mismatch '+file);
}
export function finish(trace,images,result){
  const trajectory=trace.map(row=>JSON.stringify(row)+'\n').join('');
  assert.equal(sha(trajectory),spec.trace_sha256,'Mismatch vs original PB');
  assert.deepEqual([...images.keys()],spec.select);
  const frames=[];
  for(const [frame,png] of images){
    const file='frame-'+String(frame).padStart(3,'0')+'.png';
    frames.push({frame,file,sha256:sha(png)});
    emit(file,png);
  }
  emit('trace.jsonl',trajectory);
  const data={id:spec.id,input_sha256:sha(bytes),trace_sha256:sha(trajectory),
    rows:trace.length,node:process.version,platform:process.platform,arch:process.arch,...result,frames};
  emit('capture.json',JSON.stringify(data,null,2)+'\n');
  console.log(spec.id,out||'verification',data.rows,'observations',frames.length,'PNG',sha(trajectory),'OK');
}
