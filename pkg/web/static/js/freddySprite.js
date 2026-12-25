/* Freddy 2D: upper body and legs have independent Blender-rendered clocks. */
(function(global){
'use strict';
const weaponName={navaja:'Navaja',pistola:'Pistola',espada:'Espada'};
const aliases={DispararV2:'Pistola1',Navaja:'Navaja1',Espada:'Espada1'};
// Match the cadence more closely to the speed at which Freddy crosses a level.
const WALK_RATE=1.6;
class FreddySprite {
    constructor(parent,three,random=Math.random){
        this.parent=parent;this.three=three;this.random=random;this.lastVariant={};this.model=null;this.upper=null;
        this.current='AlertaNavaja';this.lowerCurrent='PiernasReposo';this.elapsed=0;this.lowerElapsed=0;this.walkElapsed=0;
        this.lock=null;this.weapon='navaja';this.frame=0;this.lowerFrame=0;this.hipOffset=[0,0];
    }
    load(urls){
        const data=global.FREDDY_LAYERS_V2;
        if(!data||urls.length!==data.atlasCount)return Promise.reject(new Error('Faltan los atlas de animación de Freddy'));
        return Promise.all(urls.map(url=>new Promise((resolve,reject)=>new this.three.TextureLoader().load(url,resolve,undefined,reject))))
            .then(textures=>{
                textures.forEach(texture=>{texture.encoding=this.three.sRGBEncoding;texture.magFilter=this.three.LinearFilter;texture.minFilter=this.three.LinearFilter;});
                this.textures=textures;
                this.root=new this.three.Group();this.parent.add(this.root);
                this.model=this.layer(1,.03);this.upper=this.layer(1.1,.04);this.drawFrame();
            });
    }
    layer(order,z){
        const t=this.three,geometry=new t.PlaneGeometry(2.36,2.95);
        const material=new t.MeshBasicMaterial({map:this.textures[0],transparent:true,alphaTest:.02,depthWrite:false,side:t.DoubleSide,toneMapped:false});
        const mesh=new t.Mesh(geometry,material);mesh.position.set(0,1.15,z);mesh.renderOrder=order;
        const uv=geometry.attributes.uv;mesh.baseUV=Array.from({length:uv.count},(_,i)=>[uv.getX(i),uv.getY(i)]);
        this.root.add(mesh);return mesh;
    }
    sample(mesh,name,time){
        const data=global.FREDDY_LAYERS_V2,clip=data.clips[name];
        const fraction=clip.loop?(time%clip.duration)/clip.duration:Math.min(Math.max(0,time)/clip.duration,.999999);
        const frame=Math.min(clip.frames-1,Math.floor(fraction*clip.frames));
        const absolute=clip.start+frame,capacity=data.columns*data.rows,local=absolute%capacity;
        const column=local%data.columns,row=Math.floor(local/data.columns),u=column/data.columns,v=1-(row+1)/data.rows;
        const uv=mesh.geometry.attributes.uv;
        mesh.baseUV.forEach(([x,y],i)=>uv.setXY(i,u+x/data.columns,v+y/data.rows));uv.needsUpdate=true;
        mesh.material.map=this.textures[Math.floor(absolute/capacity)];
        return frame;
    }
    drawFrame(){
        if(!this.textures)return;
        const data=global.FREDDY_LAYERS_V2;
        this.lowerFrame=this.sample(this.model,this.lowerCurrent,this.lowerCurrent==='PiernasCaminar'?this.walkElapsed:this.lowerElapsed);
        this.frame=this.sample(this.upper,this.current,this.current.startsWith('Caminar')?this.walkElapsed:this.elapsed);
        const lowerHip=data.hips[this.lowerCurrent]?.[this.lowerFrame]||[0,1],upperHip=data.hips[this.current]?.[this.frame]||[0,1];
        this.hipOffset=[lowerHip[0]-upperHip[0],lowerHip[1]-upperHip[1]];
        this.upper.position.set(this.hipOffset[0],1.15+this.hipOffset[1],.04);
    }
    handAnchor(){
        const anchor=global.FREDDY_LAYERS_V2.anchors[this.current]?.[this.frame]||[.04,.94,-Math.PI/2];
        return [anchor[0]+this.hipOffset[0],anchor[1]+this.hipOffset[1],anchor[2]];
    }
    playOnce(name){
        name=aliases[name]||name;
        const clip=global.FREDDY_LAYERS_V2.clips[name],duration=name==='Aterrizar'?.5:clip?.duration;
        if(!duration)return;
        this.lock={name,remaining:duration,duration};this.elapsed=0;
        if(name!=='Aterrizar')this.current=name;
        this.drawFrame();
    }
    playAttack(weapon){
        const prefix=weaponName[weapon];if(!prefix)return;
        let variant=this.random()<.5?1:2;
        if(this.lastVariant[weapon]===variant&&this.random()<.65)variant=3-variant;
        this.lastVariant[weapon]=variant;const name=prefix+variant;this.playOnce(name);return name;
    }
    recoil(){
        if(!/^Pistola[12]$/.test(this.current)||!this.lock)return 0;
        const phase=this.elapsed/this.lock.duration;
        if(phase<=.3||phase>=.78)return 0;
        return Math.sin(Math.PI*(phase-.3)/.48)*(this.current==='Pistola2'?.23:.15);
    }
    update(dt,motion){
        const moving=!!motion.moving&&motion.grounded&&!motion.crouch;
        if(moving)this.walkElapsed=(this.walkElapsed+dt*WALK_RATE)%1;
        this.weapon=weaponName[motion.weapon]?motion.weapon:this.weapon;
        if(this.lock){this.elapsed+=dt;this.lock.remaining-=dt;if(this.lock.remaining<=0||(this.lock.name==='Aterrizar'&&moving))this.lock=null;}
        const lower=this.lock?.name==='Derrota'?'PiernasDerrota':!motion.grounded?(motion.vy>0?'PiernasSaltar':'PiernasCaer'):motion.crouch?'PiernasAgacharse':moving?'PiernasCaminar':this.lock?.name==='Aterrizar'?'PiernasAterrizar':'PiernasReposo';
        if(lower!==this.lowerCurrent){this.lowerCurrent=lower;this.lowerElapsed=0;}else this.lowerElapsed+=dt;
        const current=this.lock&&this.lock.name!=='Aterrizar'?this.lock.name:
            !motion.grounded?(motion.vy>0?'Saltar':'Caer'):
            motion.crouch?'Agacharse':(moving?'Caminar':'Alerta')+weaponName[this.weapon];
        if(current!==this.current){this.current=current;this.elapsed=0;}else if(!this.lock)this.elapsed+=dt;
        this.drawFrame();
    }
    orient(facing,yaw){
        if(!this.model)return;
        this.root.rotation.y=-yaw;this.root.scale.x=facing<0?-1:1;
    }
    reset(){
        this.lock=null;this.current='AlertaNavaja';this.lowerCurrent='PiernasReposo';this.elapsed=0;this.lowerElapsed=0;this.walkElapsed=0;
        this.weapon='navaja';this.frame=0;this.lowerFrame=0;this.hipOffset=[0,0];this.lastVariant={};this.drawFrame();
    }
}
global.FreddySprite=FreddySprite;
if(typeof module!=='undefined')module.exports=FreddySprite;
})(typeof window!=='undefined'?window:globalThis);
