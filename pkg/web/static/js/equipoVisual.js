/* Capas del equipo: la ilustración base y sus articulaciones permanecen intactas. */
(function(global){
'use strict';
class EquipoVisual {
    static load(three){
        const assets=[...Inventario.ITEMS,Inventario.JETPACK,{id:'llama',icono:'/equipo/llama.svg'}];
        return Promise.all(assets.map(item=>new Promise((resolve,reject)=>{
            new three.TextureLoader().load(item.icono.replace('.svg','.png'),texture=>{
                texture.encoding=three.sRGBEncoding;texture.magFilter=three.LinearFilter;texture.minFilter=three.LinearFilter;
                resolve([item.id,texture]);
            },undefined,reject);
        }))).then(entries=>Object.fromEntries(entries));
    }
    constructor(parent,three,textures,avatar){
        this.three=three;this.textures=textures;this.avatar=avatar;this.root=new three.Group();parent.add(this.root);
        this.held={};
        for(const [id,w,h] of [['navaja',.68,.42],['pistola',.72,.55],['espada',1.25,.48]]){
            const mesh=this.plane(textures[id],2);mesh.scale.set(w,h,1);this.held[id]={mesh,w};this.root.add(mesh);
        }
        this.gunHolster=this.plane(textures.pistola,.8);this.gunHolster.scale.set(.42,.34,1);this.gunHolster.position.set(.10,1.02,-.04);this.gunHolster.rotation.z=-1.05;this.root.add(this.gunHolster);
        this.swordBack=this.plane(textures.espada,.8);this.swordBack.scale.set(1.05,.4,1);this.swordBack.position.set(-.23,1.55,-.05);this.swordBack.rotation.z=2.15;this.root.add(this.swordBack);
        this.pack=this.plane(textures.jetpack,1.2);this.pack.scale.set(.48,.58,1);this.pack.position.set(-.27,1.48,.06);this.root.add(this.pack);
        this.flame=this.plane(textures.llama,1.3);this.flame.scale.set(.20,.45,1);this.flame.position.set(-.27,1.01,.07);this.root.add(this.flame);
        this.trailSamples=[];this.trailGeometry=new three.BufferGeometry();
        this.trailGeometry.setAttribute('position',new three.BufferAttribute(new Float32Array(10*2*3),3));
        this.trailGeometry.setAttribute('intensity',new three.BufferAttribute(new Float32Array(10*2),1));
        const indices=[];for(let i=0;i<9;i++){const a=i*2,b=a+2;indices.push(a,a+1,b,a+1,b+1,b);}
        this.trailGeometry.setIndex(indices);this.trailGeometry.setDrawRange(0,0);
        const trailMaterial=new three.ShaderMaterial({transparent:true,depthWrite:false,side:three.DoubleSide,blending:three.AdditiveBlending,
            vertexShader:'attribute float intensity; varying float glow; void main(){glow=intensity; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
            fragmentShader:'varying float glow; void main(){gl_FragColor=vec4(.18,.95,1.0,glow*.52);}'});
        this.trail=new three.Mesh(this.trailGeometry,trailMaterial);this.trail.renderOrder=1.8;this.trail.frustumCulled=false;this.root.add(this.trail);
    }
    plane(texture,order){
        const t=this.three,material=new t.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.02,depthWrite:false,side:t.DoubleSide,toneMapped:false});
        const mesh=new t.Mesh(new t.PlaneGeometry(1,1),material);mesh.renderOrder=order;return mesh;
    }
    update(inventory,facing,yaw,boosting,aimAngle,dt=0){
        this.root.rotation.y=-yaw;this.root.scale.x=facing<0?-1:1;
        const down=this.avatar.current==='Derrota';this.root.visible=!down;
        const anchor=this.avatar.handAnchor();
        for(const [id,part] of Object.entries(this.held)){
            const switching=this.avatar.current==='Cambiar';
            part.mesh.visible=inventory.selected===id;
            const [x,y,anchorAngle]=anchor;
            const gunAngle=Number.isFinite(aimAngle)?(facing<0?Math.PI-aimAngle:aimAngle):anchorAngle;
            const angle=id==='pistola'?gunAngle+(this.avatar.recoil?.()||0):anchorAngle,offset=part.w*.36;
            let px=x+Math.cos(angle)*offset,py=y+Math.sin(angle)*offset,rotation=angle;
            if(switching){
                const start=id==='espada'?[-.23,1.55,2.15]:id==='pistola'?[.10,1.02,-1.05]:[.10,1.0,-1.2];
                const phase=Math.min(1,this.avatar.elapsed/.4),blend=phase*phase*(3-2*phase);
                px=start[0]+(px-start[0])*blend;py=start[1]+(py-start[1])*blend;rotation=start[2]+(angle-start[2])*blend;
            }
            part.mesh.position.set(px,py,.14);part.mesh.rotation.z=rotation;
        }
        const sword=this.held.espada.mesh,active=inventory.selected==='espada'&&/^Espada[12]$/.test(this.avatar.current)&&this.avatar.lock;
        const phase=active?this.avatar.elapsed/this.avatar.lock.duration:0;
        this.updateTrail(dt,active&&phase>.16&&phase<.9,sword);
        this.gunHolster.visible=inventory.tiene('pistola')&&inventory.selected!=='pistola';
        this.swordBack.visible=inventory.tiene('espada')&&inventory.selected!=='espada';
        this.pack.visible=inventory.tiene('jetpack');this.flame.visible=this.pack.visible&&boosting;
    }
    updateTrail(dt,active,sword){
        for(const sample of this.trailSamples)sample.age+=dt;
        this.trailSamples=this.trailSamples.filter(sample=>sample.age<.2);
        if(active&&dt>0){
            const x=sword.position.x,y=sword.position.y,a=sword.rotation.z,c=Math.cos(a),s=Math.sin(a);
            this.trailSamples.unshift({age:0,inner:[x+c*.05,y+s*.05],tip:[x+c*.58,y+s*.58]});
            this.trailSamples.length=Math.min(10,this.trailSamples.length);
        }
        const positions=this.trailGeometry.attributes.position,intensities=this.trailGeometry.attributes.intensity;
        this.trailSamples.forEach((sample,i)=>{
            const fade=Math.max(0,1-sample.age/.2);
            positions.setXYZ(i*2,sample.inner[0],sample.inner[1],.11);positions.setXYZ(i*2+1,sample.tip[0],sample.tip[1],.11);
            intensities.setX(i*2,fade*.18);intensities.setX(i*2+1,fade);
        });
        positions.needsUpdate=true;intensities.needsUpdate=true;
        this.trailGeometry.setDrawRange(0,Math.max(0,this.trailSamples.length-1)*6);
        this.trail.visible=this.trailSamples.length>1;
    }
}
class ObjetosNivel {
    constructor(scene,three,textures,inventory){this.scene=scene;this.three=three;this.textures=textures;this.inventory=inventory;this.items=[];}
    reset(){this.clear();this.spawn('pistola',8.5,0);this.spawn('jetpack',31,0);this.spawn('espada',49,0);}
    clear(){for(const item of this.items){this.scene.remove(item.mesh);item.mesh.geometry.dispose();item.mesh.material.dispose();}this.items=[];}
    spawn(id,x,y){
        if(this.inventory.tiene(id))return;
        const t=this.three,material=new t.MeshBasicMaterial({map:this.textures[id],transparent:true,alphaTest:.02,depthWrite:false,side:t.DoubleSide,toneMapped:false});
        const mesh=new t.Mesh(new t.PlaneGeometry(.92,.92),material);mesh.position.set(x,y+.58,.3);mesh.renderOrder=3;this.scene.add(mesh);
        this.items.push({id,x,y,mesh});
    }
    update(time,x,y){
        const picked=[];
        for(let i=this.items.length-1;i>=0;i--){
            const item=this.items[i];item.mesh.position.y=item.y+.58+.08*Math.sin(time*3+item.x);
            if(this.inventory.tiene(item.id)||(Math.abs(x-item.x)<.72&&Math.abs(y-item.y)<1.5)){
                if(this.inventory.obtener(item.id))picked.push(item.id);
                this.scene.remove(item.mesh);item.mesh.geometry.dispose();item.mesh.material.dispose();this.items.splice(i,1);
            }
        }
        return picked;
    }
}
global.EquipoVisual=EquipoVisual;global.ObjetosNivel=ObjetosNivel;
if(typeof module!=='undefined')module.exports={EquipoVisual,ObjetosNivel};
})(typeof window!=='undefined'?window:globalThis);
