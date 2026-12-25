/* Enemigo terrestre: medusa de un ojo, animada con fotogramas de Blender. */
(function (global) {
'use strict';
class AlienClase1 {
    static load(three, url) {
        return new Promise((resolve, reject) => {
            new three.TextureLoader().load(url, texture => {
                texture.encoding=three.sRGBEncoding;
                texture.magFilter=three.LinearFilter;
                texture.minFilter=three.LinearFilter;
                resolve(texture);
            }, undefined, reject);
        });
    }
    constructor(scene, three, atlas, x) {
        this.scene=scene;this.origin=x;this.x=x;this.y=0;this.phase=x;
        this.hp=2;this.alive=true;this.flying=false;this.emerging=false;this.kind='medusa';
        // Each enemy has its own UV transform while sharing the image data.
        this.texture=atlas.clone();this.texture.needsUpdate=true;
        this.texture.repeat.set(1/4,1/3);
        const material=new three.MeshBasicMaterial({map:this.texture,transparent:true,alphaTest:.02,depthWrite:false,side:three.DoubleSide,toneMapped:false});
        this.g=new three.Group();
        this.sprite=new three.Mesh(new three.PlaneGeometry(2.1,2.1),material);
        this.sprite.position.set(0,.95,.08);this.sprite.renderOrder=1;
        this.g.add(this.sprite);scene.add(this.g);
        this.update(0);
    }
    salirDelCrater(time){this.emerging=true;this.emergenceStart=time;this.x=this.origin;}
    update(time) {
        const phase=time*.8+this.phase;
        const emerge=this.emerging?Math.max(0,Math.min(1,(time-this.emergenceStart)/1.1)):1;
        if(emerge>=1)this.emerging=false;
        this.x=this.origin+Math.sin(phase)*1.1*emerge;
        this.sprite.scale.x=Math.cos(phase)>=0?1:-1;
        this.sprite.scale.y=.35+.65*emerge;
        const frame=Math.floor((time+this.phase*.1)*12)%12;
        this.texture.offset.set((frame%4)/4,1-(Math.floor(frame/4)+1)/3);
        this.g.position.set(this.x,.75*(emerge-1),0);
    }
    destroy() {
        this.scene.remove(this.g);
        this.sprite.geometry.dispose();this.sprite.material.dispose();this.texture.dispose();
    }
}
global.AlienClase1=AlienClase1;
if(typeof module!=='undefined')module.exports=AlienClase1;
})(typeof window!=='undefined'?window:globalThis);
