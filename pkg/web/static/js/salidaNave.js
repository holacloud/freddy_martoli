/* Nave de salida: el interior y dos hojas móviles forman el acceso. */
(function(global){
'use strict';
class SalidaNave {
    static load(three){return new Promise((resolve,reject)=>new three.TextureLoader().load('/levels/nivel1/nave-salida.png',texture=>{
        texture.encoding=three.sRGBEncoding;texture.magFilter=three.LinearFilter;texture.minFilter=three.LinearFilter;resolve(texture);
    },undefined,reject));}
    constructor(scene,three,texture,x){
        this.scene=scene;this.x=x;this.group=new three.Group();this.group.position.set(x,0,-.4);scene.add(this.group);
        const hull=new three.Mesh(new three.PlaneGeometry(12,8.4),new three.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.02,depthWrite:false,side:three.DoubleSide,toneMapped:false}));
        hull.position.set(0,3.65,0);hull.renderOrder=0;this.group.add(hull);
        const panelMaterial=new three.MeshBasicMaterial({color:0x526d7a,side:three.DoubleSide,toneMapped:false});
        const stripeMaterial=new three.MeshBasicMaterial({color:0x9de8db,side:three.DoubleSide,toneMapped:false});
        this.doors=[-1,1].map(side=>{
            const group=new three.Group();const panel=new three.Mesh(new three.PlaneGeometry(1.13,4.55),panelMaterial);group.add(panel);
            for(const y of [-1.4,0,1.4]){const bar=new three.Mesh(new three.PlaneGeometry(.86,.06),stripeMaterial);bar.position.set(0,y,.02);group.add(bar);}
            group.position.set(side*.58,3.01,.08);this.group.add(group);return {group,side};
        });
    }
    abrir(amount){const p=Math.max(0,Math.min(1,amount));for(const door of this.doors)door.group.position.x=door.side*(.58+1.18*p);}
}
global.SalidaNave=SalidaNave;
if(typeof module!=='undefined')module.exports=SalidaNave;
})(typeof window!=='undefined'?window:globalThis);
