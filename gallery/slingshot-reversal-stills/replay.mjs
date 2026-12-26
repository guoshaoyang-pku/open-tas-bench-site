// Only stills for which the entire rotated 50 x 50 projectile is off canvas.
// Replay the untouched local HTML, game, p5, DOM and Matter through the pinned host.
import assert from 'node:assert/strict';
import {resolve,join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {read,parse,sha,spec,input,finish} from './common.mjs';
const local=resolve(process.env.OTB_SLING);
process.env.GIT_NO_LAZY_FETCH='1';
for(const [file,h] of Object.entries(spec.runtime_sha256))assert.equal(sha(read(join(local,file))),h,file);
const dep=name=>import(pathToFileURL(join(local,name)));
const {raw,pin}=await dep('source.mjs'); // verifies Git HEAD, git blobs, working tree and library pins
assert.deepEqual(pin,spec.pin);
assert.equal(pin.commit,'d8b75cb1db52a90449793d30c707f834d0bc0351');
assert.equal(input.commit_sha,pin.commit);
assert.equal(input.tick_rate_hz,60);
assert.equal('sha256:'+sha(JSON.stringify(input.actions)),spec.expected.actions_sha256);
assert.deepEqual(input.actions.flatMap((a,i)=>a?[[i,...a]]:[]),spec.expected.events);
const sound=[...raw.keys()].filter(url=>url.endsWith('/p5.sound.min.js'));
assert.equal(sound.length,1);
// Return an empty resource for the optional audio add-on in this process only.
// No track, audio add-on or streaming resource reaches the browser.
raw.set(sound[0],Buffer.alloc(0));
const {replay,pwVersion}=await dep('native.mjs');
const {summarize}=await dep('benchmark.mjs');
const executablePath=process.env.HEADLESS_SHELL;
assert.equal(basename(executablePath),'chrome-headless-shell');
const {chromium}=createRequire(import.meta.url)(process.env.PW_PACKAGE);
assert.deepEqual(spec.select,[5,8,11,21,22,25,30,34,37,39]);
const browser=await chromium.launch({executablePath,headless:true,args:[
 '--mute-audio','--disable-audio-output','--disable-gpu','--disable-background-networking',
 '--disable-component-update','--disable-sync','--disable-crash-reporter','--disable-breakpad',
 '--disable-extensions','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND',
 '--renderer-process-limit=1','--num-raster-threads=1','--disable-dev-shm-usage','--disk-cache-size=1'
]});
try{
  const {trace,images,log,requests}=await replay(browser,input.actions,[...spec.select,38,180].sort((a,b)=>a-b));
  assert.equal(trace.length,180);
  for(const frame of images.keys()){
    const [x,y]=trace[frame-1].projectile;
    assert(Math.max(-x,-y,x-800,y-600)>25*Math.SQRT2,'Projectile within capture bounds');
  }
  // Only one of the three identical empty fields is stored in the gallery.
  const emptyFieldHashes={};
  for(const k of [38,39,180]){
    assert(images.get(k).equals(images.get(39)));
    emptyFieldHashes[k]=sha(images.get(k));
    if(k!==39)images.delete(k);
  }
  const result=summarize(trace);
  assert.deepEqual(result,spec.expected.result);
  assert.equal(result.score,input.final_score);
  assert.equal('sha256:'+spec.trace_sha256,input.state_sha256);
  finish(trace,images,{client:'p5 0.9.0 + Matter.js 0.14.2',size:[800,600],playwright:pwVersion,
    chromium:browser.version(),offlineFulfilled:requests,emptySoundAddon:true,
    emptyFieldHashes,trustedMouseAndTimers:log,result});
}finally{await browser.close()}
