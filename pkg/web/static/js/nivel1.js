/* Escenario 2D por capas; la cámara y la física del juego no dependen de él. */
(function (global) {
'use strict';
const ASSETS={
    cielo:'/levels/nivel1/espacio.png',
    nubes:'/levels/nivel1/nubes.png',
    montanas:'/levels/nivel1/montanas.png',
    mesetas:'/levels/nivel1/mesetas.png',
    rocas:'/levels/nivel1/rocas.png',
    arena:'/levels/nivel1/primer-plano.png',
    cueva:'/levels/nivel1/cueva.png',
    suelo:'/levels/nivel1/suelo.png',
    superficie:'/levels/nivel1/superficie.png',
    lava:'/levels/nivel1/lava.png'
};
class Nivel1Visual {
    static load(three) {
        return Promise.all(Object.entries(ASSETS).map(([name,url])=>new Promise((resolve,reject)=>{
            new three.TextureLoader().load(url,texture=>{
                texture.encoding=three.sRGBEncoding;
                texture.magFilter=three.LinearFilter;texture.minFilter=three.LinearFilter;
                resolve([name,texture]);
            },undefined,reject);
        }))).then(entries=>Object.fromEntries(entries));
    }
    constructor(scene,camera,three,textures,platforms) {
        this.scene=scene;this.camera=camera;this.three=three;this.textures=textures;
        scene.add(camera);
        this.sky=this.plane(textures.cielo,{transparent:false,depthTest:false},-100);
        this.sky.position.set(0,0,-80);camera.add(this.sky);
        // Factors are relative to the camera: 0 is fixed, 1 matches the game plane,
        // and values above 1 move faster in the foreground.
        this.layers=[
            this.layer(textures.nubes,.07,42,11,-.3,-70,-40,0xd0bbc7,.52),
            this.layer(textures.montanas,.15,36,13,-4.8,-65,-30,0xb7afc7,1,true),
            this.layer(textures.mesetas,.35,29,11,-4.7,-60,-20,0xd7bdba,1,true),
            this.layer(textures.rocas,.65,23,9,-4.55,-55,-10,0xffffff,1,true),
            this.layer(textures.arena,1.25,24,10,-7.2,-4,20,0xffffff,1,true,false)
        ];
        this.buildGround(platforms);
        // A world-anchored foreground tunnel covers the characters only where
        // the artwork is opaque. It has no collision geometry.
        this.caves=[53,205,425,635,805].map(x=>{
            const mesh=this.plane(textures.cueva,{depthTest:true},30);
            this.solidifyRock(mesh.material);mesh.position.set(x,2.1,5.5);mesh.scale.set(22,16,1);scene.add(mesh);
            return {x,mesh};
        });
        this.cave=this.caves[0].mesh;this.craterGroups=[];
    }
    plane(texture,options={},order=0) {
        const t=this.three;
        const material=new t.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.005,depthWrite:false,side:t.DoubleSide,toneMapped:false,fog:false,...options});
        const mesh=new t.Mesh(new t.PlaneGeometry(1,1),material);mesh.renderOrder=order;
        return mesh;
    }
    layer(texture,factor,width,height,bottom,z,order,color,opacity,solidRock=false,writesDepth=solidRock) {
        return {texture,factor,width,height,bottom,z,order,color,opacity,solidRock,writesDepth,tiles:[]};
    }
    solidifyRock(material) {
        // Generated cutouts have alpha ~250 even inside solid rock. Restore
        // opaque interiors without destroying the anti-aliased silhouette.
        material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
                '#include <map_fragment>\n diffuseColor.a = min(diffuseColor.a * (255.0 / 250.0), 1.0);');
        };
        material.customProgramCacheKey=()=> 'solid-rock-alpha-v1';
    }
    addBackgroundEnemies(atlas,Enemy) {
        // Decorative patrols live on the camera's parallax planes, not in the
        // gameplay enemy list. They cannot collide, attack or be hit.
        const specs=[
            {x:-7,y:-1.6,z:-62,factor:.35,scale:.58,order:-25},
            {x:15,y:-1.6,z:-62,factor:.35,scale:.58,order:-25},
            {x:5,y:-1.9,z:-57,factor:.65,scale:.75,order:-15}
        ];
        this.backgroundEnemies=specs.map(spec=>{
            const enemy=new Enemy(this.camera,this.three,atlas,spec.x);
            enemy.g.scale.set(spec.scale,spec.scale,1);
            enemy.sprite.renderOrder=spec.order;
            enemy.sprite.material.color.setHex(0xc9bac7);
            return {enemy,...spec};
        });
    }
    setCraters(positions,secret=null){
        for(const group of this.craterGroups)this.scene.remove(group);
        this.craterGroups=[];
        const t=this.three;
        if(!this.craterGeometry){
            this.craterGeometry=new t.CircleGeometry(1,24);
            const vertices=this.craterGeometry.attributes.position;
            for(let i=1;i<vertices.count;i++){const rough=1+.13*Math.sin(i*2.7)+.06*Math.sin(i*5.1);vertices.setX(i,vertices.getX(i)*rough);vertices.setY(i,vertices.getY(i)*rough);}
            this.craterHoleGeometry=new t.CircleGeometry(1,24);
            this.craterRim=new t.MeshBasicMaterial({map:this.textures.suelo,color:0xffc7a2,side:t.DoubleSide,toneMapped:false});
            this.craterHole=new t.MeshBasicMaterial({map:this.textures.suelo,color:0x59312a,side:t.DoubleSide,toneMapped:false});
            this.secretRim=new t.MeshBasicMaterial({map:this.textures.suelo,color:0xffd18c,side:t.DoubleSide,toneMapped:false});
            this.secretGlow=new t.MeshBasicMaterial({color:0x55dfcf,side:t.DoubleSide,toneMapped:false});
        }
        for(const x of positions){
            const group=new t.Group();group.position.set(x,.04,.2);
            const rim=new t.Mesh(this.craterGeometry,x===secret?this.secretRim:this.craterRim);rim.scale.set(1.3,.25,1);rim.renderOrder=2;group.add(rim);
            const hole=new t.Mesh(this.craterHoleGeometry,this.craterHole);hole.scale.set(1.03,.14,1);hole.position.set(0,.025,.02);hole.renderOrder=2;group.add(hole);
            if(x===secret){const glow=new t.Mesh(this.craterHoleGeometry,this.secretGlow);glow.scale.set(.32,.035,1);glow.position.set(0,.035,.04);glow.renderOrder=3;group.add(glow);}
            this.scene.add(group);this.craterGroups.push(group);
        }
    }
    setSecretRoom(visible,cleared=false,rewardTaken=false){
        const t=this.three;
        this.underground=visible;
        if(!visible&&!this.secretRoom)return;
        if(!this.secretRoom){
            const room=new t.Group();room.position.set(-100,0,0);
            const plane=(texture,color,x,y,z,w,h,order)=>{
                const mesh=this.plane(texture,{color,transparent:false,depthWrite:true},order);
                mesh.position.set(x,y,z);mesh.scale.set(w,h,1);room.add(mesh);return mesh;
            };
            const background=plane(this.textures.suelo,0x56352f,0,2.5,-3,26,18,-5);
            const cave=this.plane(this.textures.cueva,{color:0xcfa494,depthWrite:false},-1);
            cave.position.set(0,3,-1);cave.scale.set(21,12,1);room.add(cave);
            plane(this.textures.suelo,0xa36f58,0,-1.7,-.1,20,3.4,1);
            const archGeo=new t.CircleGeometry(1,32);
            const exit=new t.Mesh(archGeo,new t.MeshBasicMaterial({map:this.textures.suelo,color:0xb8886c,side:t.DoubleSide,toneMapped:false}));
            exit.position.set(-7.2,1.2,-.4);exit.scale.set(.9,1.45,1);exit.renderOrder=0;room.add(exit);
            const opening=new t.Mesh(archGeo,new t.MeshBasicMaterial({map:this.textures.suelo,color:0x3a1c24,side:t.DoubleSide,toneMapped:false}));
            opening.position.set(-7.2,1.2,-.35);opening.scale.set(.68,1.25,1);opening.renderOrder=0;room.add(opening);
            const heart=new t.Shape();heart.moveTo(0,-.42);heart.bezierCurveTo(-.95,.15,-.55,.8,0,.4);heart.bezierCurveTo(.55,.8,.95,.15,0,-.42);
            const glow=new t.Mesh(new t.ShapeGeometry(heart),new t.MeshBasicMaterial({color:0xff657e,side:t.DoubleSide,toneMapped:false}));
            glow.position.set(0,1.2,.2);glow.renderOrder=3;room.add(glow);
            this.scene.add(room);this.secretRoom={room,background,exit,glow};
        }
        this.secretRoom.room.visible=visible;
        if(visible)this.secretRoom.background.scale.set(Math.max(26,this.camera.right-this.camera.left+4),Math.max(18,this.camera.top-this.camera.bottom+4),1);
        this.secretRoom.glow.visible=visible&&cleared&&!rewardTaken;
        this.secretRoom.exit.material.color.setHex(rewardTaken?0x8fffe4:0xb8886c);
    }
    buildGround(platforms) {
        const t=this.three,texture=this.textures.suelo;
        const groundMaterials=[0xffffff,0xf6ebe5,0xf4e1dc].map(color=>
            new t.MeshBasicMaterial({map:texture,color,side:t.DoubleSide,toneMapped:false,fog:false}));
        const rimMaterials=[0xffffff,0xf1dfdb].map(color=>{
            const material=new t.MeshBasicMaterial({map:this.textures.superficie,color,transparent:true,alphaTest:.02,depthWrite:false,side:t.DoubleSide,toneMapped:false,fog:false});
            this.solidifyRock(material);return material;
        });
        this.surfaceDetails=[];
        for(const p of platforms){
            let index=0;
            for(let x=p.a;x<p.b;index++){
                const planned=[3,2.4,3.8,2.7][index%4];
                const width=Math.min(planned,p.b-x),geometry=new t.PlaneGeometry(width,1.6);
                const uv=geometry.attributes.uv;
                // Vary the width and mirror alternate tiles to break repetition.
                for(let i=0;i<uv.count;i++){
                    const u=uv.getX(i)*width/planned;
                    uv.setX(i,index%2?width/planned-u:u);
                }
                const mesh=new t.Mesh(geometry,groundMaterials[index%groundMaterials.length]);
                mesh.position.set(x+width/2,p.y-.8,-.12);this.scene.add(mesh);x+=width;
            }
            // Low, irregular rock silhouettes are decorative, not colliders.
            let detailIndex=0;
            for(let x=p.a;x<p.b;detailIndex++){
                const planned=[5.4,6.1,4.8][detailIndex%3],width=Math.min(planned,p.b-x);
                const geometry=new t.PlaneGeometry(width,2.5),uv=geometry.attributes.uv;
                for(let i=0;i<uv.count;i++){
                    const u=uv.getX(i)*width/planned;
                    uv.setX(i,detailIndex%2?width/planned-u:u);
                }
                const detail=new t.Mesh(geometry,rimMaterials[detailIndex%rimMaterials.length]);
                detail.position.set(x+width/2,p.y+1.17,-.08);
                detail.renderOrder=0;this.scene.add(detail);this.surfaceDetails.push(detail);x+=width;
            }
        }
        // The visible top remains unchanged; a single batched mesh fills the
        // deep rock beneath it, including the rock below the lava pits.
        const positions=[],uvs=[];
        const quad=(x,y,w,h)=>{
            // Exclude the sandy surface strip when repeating underground.
            const bottom=.03,top=.03+.85*h/1.6;
            const vertices=[[x,y,0,bottom],[x+w,y,w/3,bottom],[x+w,y+h,w/3,top],
                            [x,y,0,bottom],[x+w,y+h,w/3,top],[x,y+h,0,top]];
            for(const [vx,vy,u,v] of vertices){positions.push(vx,vy,-.14);uvs.push(u,v);}
        };
        const tileStrip=(a,b,bottom,top)=>{
            for(let x=a;x<b;){const w=Math.min(3,b-x);for(let y=bottom;y<top;){const h=Math.min(1.6,top-y);quad(x,y,w,h);y+=h;}x+=w;}
        };
        for(const p of platforms)if(p.y===0)tileStrip(p.a,p.b,-2.76,-1.6);
        const ground=platforms.filter(p=>p.y===0).sort((a,b)=>a.a-b.a);
        tileStrip(ground[0].a,ground[ground.length-1].b,-14.4,-2.76);
        const deepGeometry=new t.BufferGeometry();
        deepGeometry.setAttribute('position',new t.Float32BufferAttribute(positions,3));
        deepGeometry.setAttribute('uv',new t.Float32BufferAttribute(uvs,2));
        const deepMaterial=new t.MeshBasicMaterial({map:texture,color:0xbba3a0,side:t.DoubleSide,toneMapped:false,fog:false});
        this.scene.add(new t.Mesh(deepGeometry,deepMaterial));

        // Cropped UVs drift inside the image (no texture wrapping needed),
        // while tiny bubbles rise in each pool.
        this.lavaTexture=this.textures.lava.clone();this.lavaTexture.needsUpdate=true;
        this.lavaTexture.repeat.set(.88,.94);
        this.lavaMaterial=new t.MeshBasicMaterial({map:this.lavaTexture,side:t.DoubleSide,toneMapped:false,fog:false});
        this.bubbles=[];
        const bubbleGeo=new t.CircleGeometry(1,12);
        const bubbleMat=new t.MeshBasicMaterial({color:0xffc45b,transparent:true,opacity:.7,depthWrite:false,side:t.DoubleSide,toneMapped:false});
        const polygon=(points,material,z)=>{
            const positions=[],uvs=[];
            for(let i=1;i<points.length-1;i++)for(const p of [points[0],points[i],points[i+1]]){
                positions.push(p[0],p[1],z);uvs.push((p[0]%3+3)%3/3,(p[1]+3)/3);
            }
            const geometry=new t.BufferGeometry();
            geometry.setAttribute('position',new t.Float32BufferAttribute(positions,3));
            geometry.setAttribute('uv',new t.Float32BufferAttribute(uvs,2));
            const mesh=new t.Mesh(geometry,material);this.scene.add(mesh);return mesh;
        };
        this.lavaPools=[];
        const gaps=[];for(let i=1;i<ground.length;i++)if(ground[i].a>ground[i-1].b+.01)gaps.push([ground[i-1].b,ground[i].a]);
        for(const [a,b] of gaps){
            // Uneven shorelines and rocky banks are visual only: the actual
            // platforms and lava-death threshold stay exactly as before.
            const shore=[[a,-2.1],[a+.4,-2.02],[a+.95,-2.08],[(a+b)/2,-2.02],
                [b-.95,-2.09],[b-.45,-2.04],[b,-2.1]];
            const lavaPositions=[],lavaUV=[];
            for(let i=0;i<shore.length-1;i++){
                const [x1,y1]=shore[i],[x2,y2]=shore[i+1];
                for(const [x,y,v] of [[x1,-2.76,0],[x2,-2.76,0],[x2,y2,1],
                                      [x1,-2.76,0],[x2,y2,1],[x1,y1,1]]){
                    lavaPositions.push(x,y,0);lavaUV.push((x-a)/(b-a),v);
                }
            }
            const lavaGeometry=new t.BufferGeometry();
            lavaGeometry.setAttribute('position',new t.Float32BufferAttribute(lavaPositions,3));
            lavaGeometry.setAttribute('uv',new t.Float32BufferAttribute(lavaUV,2));
            const lava=new t.Mesh(lavaGeometry,this.lavaMaterial);this.scene.add(lava);
            this.lavaPools.push(lava);
            const bank=groundMaterials[1];
            polygon([[a,0],[a+.12,-.28],[a+.20,-.61],[a+.37,-.92],
                [a+.39,-1.23],[a+.57,-1.56],[a+.69,-1.96],[a+.82,-2.32],[a,-2.76]],bank,.04);
            polygon([[b,0],[b-.16,-.34],[b-.22,-.67],[b-.37,-.98],
                [b-.42,-1.26],[b-.58,-1.62],[b-.69,-1.98],[b-.83,-2.33],[b,-2.76]],bank,.04);
            for(let i=0;i<4;i++){
                const mesh=new t.Mesh(bubbleGeo,bubbleMat);mesh.renderOrder=2;this.scene.add(mesh);
                this.bubbles.push({mesh,x:a+.45+i*(b-a-.9)/3,phase:i*.23+a*.015});
            }
        }
    }
    update(cameraX,time=0) {
        this.lavaTexture.offset.set(.06+.05*Math.sin(time*.85),.03+.02*Math.sin(time*1.1));
        for(const b of this.bubbles){
            const phase=(time*.6+b.phase)%1;
            b.mesh.position.set(b.x+.08*Math.sin(time*2+b.phase*8),-2.31+.25*phase,.08);
            const size=.025+.05*Math.sin(Math.PI*phase);
            b.mesh.scale.set(size,size*.6,1);
        }
        const width=this.camera.right-this.camera.left,height=this.camera.top-this.camera.bottom;
        const image=this.textures.cielo.image;
        const aspect=(image&&image.width&&image.height)?image.width/image.height:1.5;
        const skyHeight=Math.max(height,width/aspect);
        this.sky.scale.set(skyHeight*aspect,skyHeight,1);
        for(const layer of this.layers){
            const count=Math.ceil(width/layer.width)+4;
            while(layer.tiles.length<count){
                const tile=this.plane(layer.texture,{color:layer.color,opacity:layer.opacity,depthWrite:layer.writesDepth},layer.order);
                if(layer.solidRock)this.solidifyRock(tile.material);
                tile.position.z=layer.z;tile.scale.set(layer.width,layer.height,1);
                this.camera.add(tile);layer.tiles.push(tile);
            }
            const offset=((cameraX*layer.factor)%layer.width+layer.width)%layer.width;
            const first=-Math.floor(count/2);
            layer.tiles.forEach((tile,i)=>{
                tile.visible=i<count&&!this.underground;
                tile.position.x=(first+i)*layer.width-offset;
                tile.position.y=layer.bottom+layer.height/2;
            });
        }
        for(const b of this.backgroundEnemies||[]){
            b.enemy.g.visible=!this.underground;
            b.enemy.update(time);
            const x=((b.enemy.x-cameraX*b.factor+24)%48+48)%48-24;
            b.enemy.g.position.set(x,b.y,b.z);
        }
        // The cave remains tied to its section while scrolling slightly faster
        // than the game plane, like a closer foreground object.
        for(const cave of this.caves){cave.mesh.position.x=cave.x+(cave.x-cameraX)*.12;cave.mesh.quaternion.copy(this.camera.quaternion);}
    }
}
global.Nivel1Visual=Nivel1Visual;
if(typeof module!=='undefined')module.exports=Nivel1Visual;
})(typeof window!=='undefined'?window:globalThis);
