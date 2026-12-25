const test=require('node:test');
const assert=require('node:assert/strict');
const Nivel1Visual=require('../../pkg/web/static/js/nivel1.js');
class Node {
    constructor(){this.children=[];this.position={set:(x,y,z)=>{Object.assign(this.position,{x,y,z});}};this.scale={set:(x,y,z)=>{Object.assign(this.scale,{x,y,z});}};this.quaternion={copy(q){this.source=q;}};}
    add(o){this.children.push(o);}
}
class Mesh extends Node {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
const three={
    DoubleSide:'both',LinearFilter:'linear',sRGBEncoding:'srgb',
    TextureLoader:class {load(url,ok){ok({url,image:{width:1800,height:600},clone(){return {repeat:{set(x,y){this.x=x;this.y=y;}},offset:{set(x,y){this.x=x;this.y=y;}}};}});}},
    MeshBasicMaterial:class {constructor(options){Object.assign(this,options);}},
    PlaneGeometry:class {constructor(){this.attributes={uv:{count:4,getX(){return 1;},setX(){}}};}},
    CircleGeometry:class {},BufferGeometry:class {constructor(){this.attributes={};}setAttribute(n,v){this.attributes[n]=v;}},
    Float32BufferAttribute:class {constructor(values,size){this.array=values;this.itemSize=size;}},Mesh
};

test('layers translucent clouds and solid rocky terrain without changing platforms',async()=>{
    const textures=await Nivel1Visual.load(three);
    assert.equal(Object.keys(textures).length,10);
    const scene=new Node(),camera=new Node();Object.assign(camera,{left:-12,right:12,top:6.5,bottom:-6.5});
    const level=new Nivel1Visual(scene,camera,three,textures,[{a:-8,b:19,y:0},{a:23,b:39,y:0},{a:43,b:60,y:0},{a:64,b:83,y:0},{a:87,b:112,y:0}]);
    level.update(0);
    assert.deepEqual(level.layers.map(layer=>layer.factor),[.07,.15,.35,.65,1.25]);
    assert.ok(level.layers.slice(0,4).every(layer=>layer.z<0&&layer.order<0));
    assert.ok(level.layers[0].opacity<1&&!level.layers[0].solidRock);
    assert.ok(level.layers.slice(1,4).every(layer=>layer.opacity===1&&layer.solidRock&&layer.writesDepth));
    const rockyShader={fragmentShader:'#include <map_fragment>'};
    level.layers[1].tiles[0].material.onBeforeCompile(rockyShader);
    assert.match(rockyShader.fragmentShader,/255\.0 \/ 250\.0/);
    assert.ok(level.surfaceDetails.length>0);
    assert.ok(level.surfaceDetails.every(detail=>detail.material.depthWrite===false));
    assert.ok(level.layers[4].order>1&&level.cave.renderOrder>level.layers[4].order);
    assert.equal(level.cave.material.depthWrite,false);
    const starting=level.layers.map(layer=>layer.tiles[0].position.x);
    const caveStart=level.cave.position.x;
    const lavaX=level.lavaTexture.offset.x;
    level.update(8,1);
    assert.notEqual(level.lavaTexture.offset.x,lavaX);
    assert.equal(level.bubbles.length,16);
    const deepRock=scene.children.find(o=>o.geometry instanceof three.BufferGeometry);
    assert.ok(deepRock.geometry.attributes.position.array.some((v,i)=>i%3===1&&v < -10));
    level.layers.forEach((layer,i)=>assert.ok(Math.abs((starting[i]-layer.tiles[0].position.x)-8*layer.factor)<1e-8));
    assert.equal(level.sky.position.x,0);
    assert.ok(Math.abs((caveStart-level.cave.position.x)-8*.12)<1e-8);
    for (const layer of level.layers){
        const visible=layer.tiles.filter(tile=>tile.visible);
        assert.ok(visible[0].position.x-layer.width/2 <= camera.left);
        assert.ok(visible.at(-1).position.x+layer.width/2 >= camera.right);
    }
});

test('background patrols scroll with their layers and lava shores have irregular edges',async()=>{
    const textures=await Nivel1Visual.load(three);
    const scene=new Node(),camera=new Node();Object.assign(camera,{left:-12,right:12,top:6.5,bottom:-6.5});
    const platforms=[{a:-8,b:19,y:0},{a:23,b:39,y:0}];
    const original=JSON.stringify(platforms);
    class DecorativeEnemy {
        constructor(parent,t,atlas,x){this.origin=x;this.x=x;this.g=new Node();this.sprite={material:{color:{setHex(){}}}};parent.add(this.g);}
        update(time){this.x=this.origin+time;}
    }
    const level=new Nivel1Visual(scene,camera,three,textures,platforms);
    level.addBackgroundEnemies({},DecorativeEnemy);
    level.update(0,0);
    assert.equal(level.backgroundEnemies.length,3);
    assert.ok(level.backgroundEnemies.every(b=>b.enemy.g.position.z<0));
    const first=level.backgroundEnemies[0].enemy.g.position.x;
    level.update(8,0);
    assert.ok(Math.abs((first-level.backgroundEnemies[0].enemy.g.position.x)-8*.35)<1e-8);
    assert.equal(level.lavaPools.length,1);
    const coords=level.lavaPools[0].geometry.attributes.position.array;
    assert.ok(new Set(coords.filter((_,i)=>i%3===1)).size>2,'lava surface is not rectangular');
    assert.equal(JSON.stringify(platforms),original,'decorative terrain must not change collisions');
});
