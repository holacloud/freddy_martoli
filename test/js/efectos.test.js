const test=require('node:test');
const assert=require('node:assert/strict');
const Efectos=require('../../pkg/web/static/js/efectos.js');
class Node {
    constructor(){this.children=[];this.rotation={};this.position={set:(x,y,z)=>{Object.assign(this.position,{x,y,z});}};this.scale={set:(x,y,z)=>{Object.assign(this.scale,{x,y,z});},setScalar:v=>{this.scale.value=v;}};}
    add(o){this.children.push(o);}remove(o){this.children=this.children.filter(x=>x!==o);}
}
class Mesh extends Node {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
class Geometry {dispose(){this.disposed=true;}}
class Material {constructor(o){Object.assign(this,o);}dispose(){this.disposed=true;}}
const three={Mesh,Group:Node,PlaneGeometry:Geometry,CircleGeometry:Geometry,MeshBasicMaterial:Material,ShaderMaterial:Material,
    DoubleSide:2,AdditiveBlending:1,LinearFilter:1,sRGBEncoding:1,
    TextureLoader:class {load(url,ok){ok({url});}}};

test('laser follows gameplay coordinates and burst cleans itself up',async()=>{
    const scene=new Node(),texture=await Efectos.load(three),fx=new Efectos(scene,three,texture);
    const shot=fx.crearLaser(3,1,0,1);assert.equal(shot.rotation.z,Math.PI/2);assert.equal(shot.position.x,3);
    fx.moverLaser(shot,8,4,.1);assert.equal(shot.position.x,8);assert.equal(shot.position.y,4);assert.equal(shot.material.uniforms.time.value,.1);
    fx.quitarLaser(shot);assert.ok(shot.geometry.disposed&&shot.material.disposed);
    fx.llamarada(20,-2);assert.equal(fx.bursts.length,1);
    const burst=fx.bursts[0];assert.equal(burst.group.position.x,20);assert.equal(burst.group.position.y,-2);
    fx.update(.3);assert.ok(burst.flame.scale.y>.9);assert.equal(burst.flame.position.y,2.1*burst.flame.scale.y);assert.equal(fx.bursts.length,1);
    fx.update(.8);assert.equal(fx.bursts.length,0);assert.ok(burst.material.disposed&&burst.sparkGeo.disposed);
});

test('alien death flashes, splashes into moving drops and disposes resources exactly once',()=>{
    const scene=new Node(),fx=new Efectos(scene,three,{});
    const enemy={x:14,y:0,sprite:{scale:{x:-1,y:1},material:{opacity:1}},destroy(){this.destroyed=(this.destroyed||0)+1;}};
    fx.explotarAlien(enemy);
    const splash=fx.splashes[0];assert.equal(splash.group.position.x,14);assert.equal(splash.group.position.y,.95);
    fx.update(.07);assert.equal(enemy.destroyed,undefined);assert.ok(enemy.sprite.material.opacity<1);
    const firstX=splash.drops[0].mesh.position.x;
    fx.update(.1);assert.equal(enemy.destroyed,1);assert.notEqual(splash.drops[0].mesh.position.x,firstX);
    fx.update(.7);assert.equal(fx.splashes.length,0);assert.equal(enemy.destroyed,1);
    assert.ok(splash.material.disposed&&splash.dropGeometry.disposed&&splash.dropMaterials.every(m=>m.disposed));
    const other={x:2,y:0,sprite:{scale:{x:1,y:1},material:{}},destroy(){this.destroyed=(this.destroyed||0)+1;}};
    fx.explotarAlien(other);fx.clear();assert.equal(other.destroyed,1);assert.equal(fx.splashes.length,0);
});
