// An event host and read-only observer for the upstream, unmodified DemoRunner.
// All pixels originate from its Canvas2DAdapter. No drawing, camera or state overrides.
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {readFileSync as read} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const parse=f=>JSON.parse(read(f));
export function check(src,spec){

const pin=parse(join(src,'source.json'));
assert.equal(pin.commit,'b6b0e867a670ed8678446a91bc281c66500d8a9d');
assert.deepEqual(pin,spec.pin);
for(const [file,h] of Object.entries(pin.files))assert.equal(sha(read(join(src,'upstream',file))),h,file);
for(const [file,h] of Object.entries(spec.runtime_sha256))assert.equal(sha(read(join(src,file))),h,file);
}
export async function simulate(src,t,spec,pixels=true){
const fromLocal=file=>import(pathToFileURL(join(src,'upstream/docs',file)));
const {DemoRunner}=await fromLocal('demo-runner.js');
const {Canvas2DAdapter}=await fromLocal('renderers/canvas2d-adapter.js');
const {default:game}=await fromLocal('demos/contraption-garage.js');
const {VERSION}=await fromLocal('nape-js.esm.js');
const require=createRequire(join(src,'package.json'));
const {createCanvas}=require('@napi-rs/canvas');
const canvasVersion=parse(join(src,'node_modules/@napi-rs/canvas/package.json')).version;
assert.equal(VERSION,'3.43.5');assert.equal(canvasVersion,'1.2.1');
const W=900,H=500;
function host(){
  const listeners=new Map();
  return {style:{},devicePixelRatio:1,closest(){return null},setPointerCapture(){},
    getBoundingClientRect(){return {width:W,height:H,top:0,left:0}},
    addEventListener(k,cb){assert(!listeners.has(k));listeners.set(k,cb)},
    removeEventListener(k,cb){if(listeners.get(k)===cb)listeners.delete(k)},
    emit(k,fields){assert(listeners.has(k));listeners.get(k)({target:this,pointerId:1,preventDefault(){},...fields})}};
}
let now=0,callback=null;
globalThis.window=host();globalThis.performance={now:()=>now};
globalThis.requestAnimationFrame=fn=>{assert(!callback);callback=fn;return 1};
globalThis.cancelAnimationFrame=()=>{callback=null};
function advance(){const fn=callback;callback=null;fn()}
const canvas=pixels?createCanvas(W,H):null,el=host(),runner=new DemoRunner(el,{W,H});
runner.registerAdapter(pixels?new Canvas2DAdapter({canvas}):{id:'headless',attach(){},setOutlines(){},onDemoLoad(){},onDemoUnload(){},renderFrame(){}});
runner.wireInteraction(el);
runner.load(game);
runner.start();
let held=false;
function send([type,x,y],setup=false){
  if(type==='key'){
    assert(setup&&['Digit1','Digit2','Digit3','Digit4','Space'].includes(x));
    window.emit('keydown',{code:x});return;
  }
  if(type==='up'){assert(held);held=false;el.emit('pointerup',{});return}
  assert(Number.isInteger(x)&&x>=0&&x<W&&Number.isInteger(y)&&y>=44&&y<H);
  assert(!(x>=752&&x<=890&&y>=458&&y<=490));
  if(type==='down'){assert(!held);held=true}else assert(type==='move'&&held);
  el.emit(type==='down'?'pointerdown':'pointermove',{clientX:x,clientY:y});
}
assert.equal(t.id,game.id);assert.equal(t.Hz,60);assert.deepEqual(t.launch,['key','Space']);
for(const e of t.setup){assert(e[1]!=='Space');send(e,true)}
assert(!held);
advance(); // Untimed assembled build with unchanged virtual clock.
let s=game._testState();
assert.equal(s.phase,'build');assert.equal(runner.space.elapsedTime,0);
assert.deepEqual(s.parts.map(p=>[p.x,p.y,p.drive]),t.parts);
assert.deepEqual(s.rods.map(r=>[s.parts.indexOf(r.a),s.parts.indexOf(r.b)]),t.rods);
const images=new Map(),trace=[];
function save(frame){if(pixels&&spec.select.includes(frame))images.set(frame,canvas.toBuffer('image/png'))}
save(0);
send(t.launch,true);s=game._testState();assert.equal(s.phase,'run');
const motors=s.motors.map(m=>[s.parts.indexOf(m.wheel),s.parts.indexOf(m.partner)]);
assert.deepEqual(s.goal,{x:3194,y:326});
const xy=b=>[b.position.x,b.position.y];
const body=b=>b?[...xy(b),b.velocity.x,b.velocity.y,b.rotation,b.angularVel]:null;
const dist=([x,y])=>Math.hypot(x-s.goal.x,y-s.goal.y);
let cursor=0,firstMotion=null,previous=null,decision=null;
for(let k=0;k<=t.limit;++k){
  while(cursor<t.controls.length&&t.controls[cursor][0]===k)send(t.controls[cursor++].slice(1));
  const cargo=xy(s.cargo);
  if(firstMotion===null&&Math.abs(cargo[0]-2524)>0.1)firstMotion=k;
  if(dist(cargo)<=48){
    assert(previous&&dist(previous)>48&&!decision);
    decision={tick:k,previous,previousDistance:dist(previous),cargo,decisionDistance:dist(cargo),
      bodies:s.parts.map(p=>body(p.body))};
  }
  now=(k+1)*1000/60+1e-6; // Same one-nanosecond accumulator offset as the input producer.
  advance();s=game._testState();
  assert(Math.abs(runner.space.elapsedTime-(k+1)/60)<1e-8);
  const row=[k,s.phase,s.time,runner.camera.x,body(s.cargo),s.parts.map(p=>body(p.body)),
    s.rods.map(r=>[r.strain,r.over,r.broken]),s.snaps,held];
  trace.push(row);save(k+1);
  assert.equal(s.phase,decision?'won':'run');
  if(decision)break;
  previous=cargo;
}

const after=xy(s.cargo),hold=[];
for(let i=1;i<=(spec.holdSteps??120);i++){
  const k=decision.tick+i;
  now=(k+1)*1000/60+1e-6;
  advance();s=game._testState();
  assert.equal(s.phase,'won');assert(Math.abs(s.winTime-decision.tick/60)<1e-8);
  assert(Math.abs(runner.space.elapsedTime-(k+1)/60)<1e-8);
  hold.push([k+1,s.phase,s.winTime,runner.camera.x,body(s.cargo)]);
  save(k+1);
}
runner.stop();
assert.equal(cursor,t.controls.length);assert(!held);assert(decision);
assert.equal(decision.tick,spec.tick);assert(Math.abs(s.winTime-decision.tick/60)<1e-8);
assert.equal(s.snaps,0);assert(s.parts.every(p=>!p.dead));assert(s.rods.every(r=>!r.broken));
return {trace,images,hold,result:{client:pixels?'DemoRunner + Canvas2DAdapter':'DemoRunner numeric only',canvasVersion,engine:VERSION,
  size:[W,H],phase:s.phase,winTime:s.winTime,goal:s.goal,radius:48,firstMotion,decision,
  after,motors,broken:s.snaps,lost:s.parts.filter(p=>p.dead).length,
  setupEvents:t.setup.length,timedEvents:cursor,displayedSeconds:s.winTime.toFixed(1)}};
}
