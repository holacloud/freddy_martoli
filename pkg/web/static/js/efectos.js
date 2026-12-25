/* Efectos 2D: lava, proyectiles y salpicaduras alienígenas. */
(function (global) {
'use strict';
class Efectos {
    static load(three) {
        return new Promise((resolve,reject)=>new three.TextureLoader().load('/effects/llamarada.png',texture=>{
            texture.encoding=three.sRGBEncoding;texture.magFilter=three.LinearFilter;texture.minFilter=three.LinearFilter;resolve(texture);
        },undefined,reject));
    }
    constructor(scene,three,fire) {this.scene=scene;this.three=three;this.fire=fire;this.bursts=[];this.splashes=[];}
    crearLaser(x,y,dx,dy) {
        const t=this.three;
        const material=new t.ShaderMaterial({
            uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:t.DoubleSide,blending:t.AdditiveBlending,
            vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
            fragmentShader:`
                varying vec2 vUv; uniform float time;
                void main() {
                    float x=vUv.x, d=abs(vUv.y-.5);
                    float taper=smoothstep(.02,.23,x)*(1.0-smoothstep(.90,1.0,x));
                    float flicker=.88+.12*sin(time*27.0+x*16.0);
                    float halo=exp(-d*10.0)*taper*.42*flicker;
                    float core=exp(-d*55.0)*taper;
                    float tip=exp(-length(vec2((x-.82)*6.0,(vUv.y-.5)*8.0))*3.0)*.8;
                    vec3 color=vec3(.08,.72,1.0)*halo+vec3(.62,1.0,1.0)*(core+tip);
                    float alpha=clamp(halo+core+tip,0.0,1.0);
                    gl_FragColor=vec4(color,alpha);
                }`
        });
        const mesh=new t.Mesh(new t.PlaneGeometry(2.0,.62),material);
        mesh.position.set(x,y,.5);mesh.rotation.z=Math.atan2(dy,dx);mesh.renderOrder=3;this.scene.add(mesh);return mesh;
    }
    moverLaser(mesh,x,y,dt) {mesh.position.x=x;mesh.position.y=y;mesh.material.uniforms.time.value+=dt;}
    quitarLaser(mesh) {this.scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
    llamarada(x,y) {
        const t=this.three,group=new t.Group();group.position.set(x,y,.7);
        const material=new t.MeshBasicMaterial({map:this.fire,transparent:true,depthWrite:false,side:t.DoubleSide,toneMapped:false,blending:t.AdditiveBlending});
        const flame=new t.Mesh(new t.PlaneGeometry(3.2,4.2),material);flame.position.y=1.85;flame.renderOrder=25;group.add(flame);
        const sparkGeo=new t.CircleGeometry(.065,8);
        const sparkMat=new t.MeshBasicMaterial({color:0xffd06a,transparent:true,depthWrite:false,side:t.DoubleSide,toneMapped:false,blending:t.AdditiveBlending});
        const sparks=[];
        for(let i=0;i<8;i++){const spark=new t.Mesh(sparkGeo,sparkMat);spark.renderOrder=26;group.add(spark);sparks.push(spark);}
        this.scene.add(group);this.bursts.push({group,flame,material,sparkGeo,sparkMat,sparks,elapsed:0,duration:1.05});
        this.update(0);
    }
    explotarAlien(enemy) {
        const t=this.three,group=new t.Group();
        group.position.set(enemy.x,enemy.y+.95,.45);
        const material=new t.ShaderMaterial({
            uniforms:{progress:{value:0}},transparent:true,depthWrite:false,side:t.DoubleSide,toneMapped:false,
            vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
            fragmentShader:`
                varying vec2 vUv; uniform float progress;
                void main() {
                    vec2 v=(vUv-.5)*2.0;
                    float angle=atan(v.y,v.x), dist=length(v);
                    float shape=1.0+.19*sin(angle*7.0+.4)+.11*sin(angle*11.0-1.0)+.07*sin(angle*5.0+1.5);
                    float radius=mix(.05,.70,smoothstep(0.0,.38,progress))*shape;
                    float edge=1.0-smoothstep(radius-.055,radius+.025,dist);
                    float fade=1.0-smoothstep(.48,1.0,progress);
                    float center=1.0-smoothstep(.0,max(.01,radius*.7),dist);
                    vec3 color=mix(vec3(.32,.08,.54),vec3(.31,.91,.85),smoothstep(.72,1.0,dist/max(.01,radius))*.7);
                    color=mix(color,vec3(1.0,.66,.94),center*(1.0-progress)*.75);
                    gl_FragColor=vec4(color,edge*fade*.9);
                }`
        });
        const splash=new t.Mesh(new t.PlaneGeometry(3.8,3.8),material);splash.renderOrder=4;group.add(splash);
        const dropGeometry=new t.CircleGeometry(1,14);
        const dropMaterials=[0x88e9dc,0xc485d4,0x6ab8bd].map(color=>
            new t.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:t.DoubleSide,toneMapped:false}));
        const drops=[];
        for(let i=0;i<14;i++){
            const mesh=new t.Mesh(dropGeometry,dropMaterials[i%dropMaterials.length]);mesh.renderOrder=5;group.add(mesh);
            const angle=2*Math.PI*i/14+(i%3)*.1;
            drops.push({mesh,angle,speed:1.6+(i%5)*.24,size:.065+(i%4)*.025});
        }
        this.scene.add(group);
        this.splashes.push({enemy,group,splash,material,dropGeometry,dropMaterials,drops,elapsed:0,duration:.85,
            originalScaleX:enemy.sprite.scale.x,enemyRemoved:false});
        this.updateSplash(this.splashes[this.splashes.length-1],0);
    }
    updateSplash(b,dt) {
        b.elapsed+=dt;const p=Math.min(1,b.elapsed/b.duration);
        b.material.uniforms.progress.value=p;
        if(!b.enemyRemoved){
            const fade=Math.min(1,b.elapsed/.13);
            b.enemy.sprite.material.opacity=1-fade;
            b.enemy.sprite.scale.x=b.originalScaleX*(1+fade*.22);
            b.enemy.sprite.scale.y=1-fade*.35;
            if(fade>=1){b.enemy.destroy();b.enemyRemoved=true;}
        }
        const fade=1-Math.max(0,(p-.55)/.45);
        b.dropMaterials.forEach(m=>{m.opacity=fade;});
        b.drops.forEach(d=>{
            const distance=d.speed*b.elapsed;
            d.mesh.position.set(Math.cos(d.angle)*distance,Math.sin(d.angle)*distance-.9*b.elapsed*b.elapsed,.02);
            const size=d.size*Math.min(1,b.elapsed/.08)*(.65+.35*fade);
            d.mesh.scale.set(size,size*(1+.6*p),1);
        });
    }
    removeSplash(b) {
        if(!b.enemyRemoved){b.enemy.destroy();b.enemyRemoved=true;}
        this.scene.remove(b.group);b.splash.geometry.dispose();b.material.dispose();
        b.dropGeometry.dispose();b.dropMaterials.forEach(m=>m.dispose());
    }
    update(dt) {
        for(let i=this.splashes.length-1;i>=0;i--){
            const splash=this.splashes[i];this.updateSplash(splash,dt);
            if(splash.elapsed>=splash.duration){this.removeSplash(splash);this.splashes.splice(i,1);}
        }
        for(let i=this.bursts.length-1;i>=0;i--){
            const b=this.bursts[i];b.elapsed+=dt;const p=Math.min(1,b.elapsed/b.duration);
            if(p>=1){this.removeBurst(b);this.bursts.splice(i,1);continue;}
            const rise=Math.min(1,p/.18),fade=1-Math.max(0,(p-.58)/.42);
            const height=Math.max(.05,rise)*(1+.035*Math.sin(b.elapsed*28));
            b.flame.scale.set(.55+.45*rise,height,1);
            // Scale about the lava surface, not about the middle of the sprite.
            b.flame.position.y=2.1*height;
            b.material.opacity=fade;b.sparkMat.opacity=fade;
            b.sparks.forEach((s,j)=>{const a=j*Math.PI*2/8,drift=p*(.5+j*.045);s.position.set(Math.cos(a)*drift,.2+p*(1.4+(j%3)*.35),.02);s.scale.setScalar(Math.max(.05,1-p));});
        }
    }
    removeBurst(b) {this.scene.remove(b.group);b.flame.geometry.dispose();b.material.dispose();b.sparkGeo.dispose();b.sparkMat.dispose();}
    clear() {for(const b of this.bursts)this.removeBurst(b);this.bursts=[];for(const b of this.splashes)this.removeSplash(b);this.splashes=[];}
}
global.Efectos=Efectos;
if(typeof module!=='undefined')module.exports=Efectos;
})(typeof window!=='undefined'?window:globalThis);
