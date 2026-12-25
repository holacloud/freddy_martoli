/* Efecto del patrón a00bed2bcb del Secuenciador hola.cloud.
   Caja + charles, seguidos de charles abierto + tom a 96 BPM. */
(function (global) {
'use strict';
class Sonido {
    constructor(options={}) {
        this.AudioContext=options.AudioContext||global.AudioContext||global.webkitAudioContext;
        this.storage=options.storage||global.localStorage;
        this.fetch=options.fetch===undefined?global.fetch?.bind(global):options.fetch;
        this.context=null;this.master=null;this.noise=null;this.voices=new Set();this.generation=0;
        this.clips=new Map();this.loads=new Map();
        this.clipUrls={medusa:'/audio/medusa.mp3',muerte:'/audio/muerte.mp3',lava:'/audio/lava.mp3'};
        this.volume=this.readVolume();this.muted=this.read('freddy-sfx-muted')==='true';
    }
    read(key) {try{return this.storage?.getItem(key);}catch(_){return null;}}
    write(key,value) {try{this.storage?.setItem(key,String(value));}catch(_){/* El sonido también funciona sin almacenamiento. */}}
    readVolume() {
        const value=this.read('freddy-sfx-volume');
        if(value===null||value===undefined||value==='')return .8;
        const number=Number(value);return Number.isFinite(number)?Math.max(0,Math.min(1,number)):.8;
    }
    setVolume(value) {
        const number=Number(value);if(!Number.isFinite(number))return;
        this.volume=Math.max(0,Math.min(1,number));this.write('freddy-sfx-volume',this.volume);this.applyVolume();
    }
    setMuted(value) {this.muted=!!value;this.write('freddy-sfx-muted',this.muted);this.applyVolume();}
    applyVolume() {
        if(this.master&&this.context)this.master.gain.setTargetAtTime(this.muted?0:this.volume**2,this.context.currentTime,.02);
    }
    activar() {
        if(!this.AudioContext)return Promise.resolve(false);
        try {
            if(!this.context){
                this.context=new this.AudioContext();
                this.master=this.context.createGain();this.master.gain.value=this.muted?0:this.volume**2;
                this.master.connect(this.context.destination);
                this.noise=this.context.createBuffer(1,this.context.sampleRate,this.context.sampleRate);
                const samples=this.noise.getChannelData(0);
                for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
                for(const name of Object.keys(this.clipUrls))this.cargar(name);
            }
            if(this.context.state==='suspended'||this.context.state==='interrupted')return this.context.resume().then(()=>this.context.state==='running').catch(()=>false);
            return Promise.resolve(this.context.state==='running');
        } catch(_){return Promise.resolve(false);}
    }
    detener() {
        this.generation++;
        for(const voice of this.voices)voice.disconnect();
        this.voices.clear();
    }
    cargar(name) {
        if(this.loads.has(name))return this.loads.get(name);
        if(!this.fetch||!this.context||!this.clipUrls[name])return Promise.resolve(null);
        const load=Promise.resolve().then(()=>this.fetch(this.clipUrls[name]))
            .then(response=>{if(!response.ok)throw new Error('Audio no disponible');return response.arrayBuffer();})
            .then(data=>this.context.decodeAudioData(data))
            .then(buffer=>{this.clips.set(name,buffer);return buffer;})
            .catch(()=>{this.loads.delete(name);return null;});
        this.loads.set(name,load);return load;
    }
    efecto(name) {
        if(this.muted||this.volume===0)return;
        const requested=Date.now(),generation=this.generation;
        this.activar().then(ready=>ready?this.cargar(name):null).then(buffer=>{
            if(!buffer||this.muted||this.volume===0||generation!==this.generation||Date.now()-requested>350)return;
            const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.master);
            this.voices.add(source);
            source.onended=()=>{source.disconnect();this.voices.delete(source);};
            source.start();
        }).catch(()=>{});
    }
    medusa() {this.efecto('medusa');}
    muerte() {this.efecto('muerte');}
    lava() {this.efecto('lava');}
    disparo() {
        if(this.muted||this.volume===0)return;
        const requested=Date.now(),generation=this.generation;
        this.activar().then(ready=>{
            // Una autorización tardía del navegador no debe reproducir disparos antiguos.
            if(!ready||this.muted||this.volume===0||generation!==this.generation||Date.now()-requested>350)return;
            this.reproducirDisparo();
        }).catch(()=>{});
    }
    reproducirDisparo() {
        const a=this.context,t=a.currentTime+.01,step=60/96/4;
        const bus=a.createGain();bus.connect(this.master);this.voices.add(bus);
        const env=(at,peak,attack,decay)=>{
            const gain=a.createGain();gain.gain.setValueAtTime(.0001,at);
            gain.gain.exponentialRampToValueAtTime(peak,at+attack);
            gain.gain.exponentialRampToValueAtTime(.0001,at+attack+decay);
            gain.connect(bus);return gain;
        };
        const filter=(type,freq,out)=>{const f=a.createBiquadFilter();f.type=type;f.frequency.value=freq;f.connect(out);return f;};
        const noise=(at,duration,out)=>{const n=a.createBufferSource();n.buffer=this.noise;n.connect(out);n.start(at);n.stop(at+duration);};
        const osc=(type,freq,at,duration,out)=>{const o=a.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,at);o.connect(out);o.start(at);o.stop(at+duration);return o;};
        // Mismos instrumentos, envolventes y posición que el patrón compartido.
        noise(t,.25,filter('highpass',1200,env(t,.7,.002,.18)));
        osc('triangle',190,t,.12,env(t,.5,.002,.1));
        noise(t,.08,filter('highpass',7500,env(t,.35,.001,.045)));
        const next=t+step;
        noise(next,.45,filter('highpass',7000,env(next,.3,.002,.32)));
        const tom=osc('sine',220,next,.45,env(next,.8,.002,.35));
        tom.frequency.exponentialRampToValueAtTime(110,next+.3);
        // Los nodos se detienen solos; desconectar el bus permite cortar colas al pausar.
        setTimeout(()=>{bus.disconnect();this.voices.delete(bus);},800);
    }
}
global.Sonido=Sonido;
if(typeof module!=='undefined')module.exports=Sonido;
})(typeof window!=='undefined'?window:globalThis);
