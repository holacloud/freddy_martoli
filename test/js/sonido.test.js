const test=require('node:test');
const assert=require('node:assert/strict');
const Sonido=require('../../pkg/web/static/js/sonido.js');

class Param {
    constructor(){this.value=0;this.calls=[];}
    setValueAtTime(value,time){this.calls.push(['set',value,time]);}
    exponentialRampToValueAtTime(value,time){this.calls.push(['ramp',value,time]);}
    setTargetAtTime(value,time,constant){this.calls.push(['target',value,time,constant]);}
}
class Node {
    constructor(){this.gain=new Param();this.frequency=new Param();this.connections=[];}
    connect(target){this.connections.push(target);}disconnect(){this.disconnected=true;}
    start(time){this.startTime=time;}stop(time){this.stopTime=time;}
}
class AudioContext {
    constructor(){this.state='running';this.sampleRate=100;this.currentTime=2;this.destination={};this.nodes=[];}
    add(type){const n=new Node();n.kind=type;this.nodes.push(n);return n;}
    createGain(){return this.add('gain');}
    createBiquadFilter(){return this.add('filter');}
    createOscillator(){return this.add('oscillator');}
    createBufferSource(){return this.add('noise');}
    createBuffer(c,n){return {getChannelData(){return new Float32Array(n);}};}
    decodeAudioData(data){return Promise.resolve({decoded:data});}
    resume(){this.state='running';return Promise.resolve();}
}
function storage(initial={}) {const data={...initial};return {getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;},data};}

test('reproduces the linked two-step effect with independent voices and persisted volume',async()=>{
    const store=storage(),fx=new Sonido({AudioContext,storage:store,fetch:null});
    assert.equal(fx.volume,.8);assert.equal(await fx.activar(),true);assert.ok(Math.abs(fx.master.gain.value-.64)<1e-10);
    fx.disparo();await Promise.resolve();
    const noise=fx.context.nodes.filter(n=>n.kind==='noise'),osc=fx.context.nodes.filter(n=>n.kind==='oscillator');
    assert.equal(noise.length,3);assert.equal(osc.length,2);
    assert.equal(osc[0].type,'triangle');assert.equal(osc[1].type,'sine');
    assert.ok(Math.abs((osc[1].startTime-osc[0].startTime)-(60/96/4))<1e-10);
    fx.setVolume(.45);fx.setMuted(true);assert.equal(store.data['freddy-sfx-volume'],'0.45');assert.equal(store.data['freddy-sfx-muted'],'true');
    fx.disparo();await Promise.resolve();assert.equal(fx.context.nodes.filter(n=>n.kind==='oscillator').length,2);
    const voice=[...fx.voices][0];fx.detener();assert.equal(voice.disconnected,true);assert.equal(fx.voices.size,0);
    const restored=new Sonido({AudioContext,storage:store,fetch:null});assert.equal(restored.volume,.45);assert.equal(restored.muted,true);
});

test('cancelled or unsupported audio does not interrupt the game',async()=>{
    const fx=new Sonido({AudioContext,storage:storage(),fetch:null});
    fx.disparo();fx.detener();await Promise.resolve();assert.equal(fx.voices.size,0);
    const silent=new Sonido({storage:storage()});assert.equal(await silent.activar(),false);silent.disparo();
});


test('preloads game effects once, routes them through the master and cancels them on pause',async()=>{
    const urls=[];const fetch=async url=>{urls.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};};
    const fx=new Sonido({AudioContext,storage:storage(),fetch});await fx.activar();await Promise.all(fx.loads.values());
    assert.deepEqual(urls.sort(),['/audio/lava.mp3','/audio/medusa.mp3','/audio/muerte.mp3']);
    fx.medusa();await new Promise(resolve=>setImmediate(resolve));
    const voices=[...fx.voices];assert.equal(voices.length,1);assert.equal(voices[0].buffer,fx.clips.get('medusa'));
    assert.equal(voices[0].connections[0],fx.master);
    fx.setMuted(true);fx.lava();await new Promise(resolve=>setImmediate(resolve));assert.equal(fx.voices.size,1);
    fx.detener();assert.equal(voices[0].disconnected,true);assert.equal(fx.voices.size,0);
    fx.setMuted(false);fx.muerte();fx.detener();await new Promise(resolve=>setImmediate(resolve));assert.equal(fx.voices.size,0);
});
