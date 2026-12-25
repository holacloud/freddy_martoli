/* Enemigo de clase 2: salta desde el fondo y ataca con rocas. */
(function(global){
'use strict';
class GorilaMecatronico {
    static load(three,url){return new Promise((resolve,reject)=>new three.TextureLoader().load(url,texture=>{
        texture.encoding=three.sRGBEncoding;texture.magFilter=three.LinearFilter;texture.minFilter=three.LinearFilter;resolve(texture);
    },undefined,reject));}
    constructor(scene,three,texture,x,platform,time){
        this.scene=scene;this.three=three;this.x=x;this.origin=x;this.y=0;this.hp=6;this.alive=true;this.kind='gorila';
        this.emerging=true;this.start=time;this.nextThrow=time+4.4;this.platform=platform;
        this.g=new three.Group();
        const material=new three.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.02,depthWrite:false,side:three.DoubleSide,toneMapped:false});
        this.sprite=new three.Mesh(new three.PlaneGeometry(4.5,3),material);this.sprite.position.set(0,1.48,.08);
        this.sprite.renderOrder=-5;this.g.add(this.sprite);scene.add(this.g);
    }
    update(time,dt,playerX,playerY){
        if(this.emerging){
            // Cross two depth planes on a visible arc before becoming dangerous.
            const p=Math.min(1,Math.max(0,(time-this.start)/2.3));
            const z=p<.5?-32+24*p:-20+40*(p-.5);
            const scale=.48+.52*p;
            this.g.scale.set(scale,scale,1);
            // Offset the camera's downward tilt so the leap stays visible as
            // the gorilla crosses the distant planes toward the ground.
            this.g.position.set(this.x,z*.225+Math.sin(Math.PI*p)*2.6,z);
            this.sprite.renderOrder=p<.75?-5:1;
            if(p>=1){this.emerging=false;this.g.scale.set(1,1,1);this.g.position.set(this.x,0,0);}
            return null;
        }
        const distance=playerX-this.x;
        const walking=Math.abs(distance)>3&&Math.abs(distance)<19;
        if(walking){
            this.x=Math.max(this.platform.a+1.5,Math.min(this.platform.b-1.5,this.x+Math.sign(distance)*1.25*dt));
        }
        this.sprite.scale.x=distance>0?-1:1;
        this.sprite.scale.y=1+.025*Math.sin(time*5);
        this.sprite.position.y=1.48+(walking?.06*Math.abs(Math.sin(time*6)):0);
        this.sprite.rotation.z=(walking?.025*Math.sin(time*6):0)+(this.nextThrow-time<.35?.08:0);
        this.g.position.set(this.x,0,0);
        if(Math.abs(distance)<17&&time>=this.nextThrow){
            this.nextThrow=time+2.8;
            return {x:this.x+Math.sign(distance||1)*1.15,y:1.75,vx:Math.max(-8,Math.min(8,distance/1.15)),vy:7.5+(playerY||0)*.4};
        }
        return null;
    }
    destroy(){this.scene.remove(this.g);this.sprite.geometry.dispose();this.sprite.material.dispose();}
}
global.GorilaMecatronico=GorilaMecatronico;
if(typeof module!=='undefined')module.exports=GorilaMecatronico;
})(typeof window!=='undefined'?window:globalThis);
