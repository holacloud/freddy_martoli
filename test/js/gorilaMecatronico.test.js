const test=require('node:test');
const assert=require('node:assert/strict');
const Gorilla=require('../../pkg/web/static/js/gorilaMecatronico.js');
class Node{constructor(){this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};this.scale={set:(x,y,z)=>Object.assign(this.scale,{x,y,z})};this.rotation={};this.children=[];}add(o){this.children.push(o);}}
class Mesh extends Node{constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
class Disposable{constructor(opts){Object.assign(this,opts);}dispose(){this.disposed=true;}}
const THREE={Group:Node,Mesh,PlaneGeometry:Disposable,MeshBasicMaterial:Disposable,DoubleSide:2,LinearFilter:1,sRGBEncoding:1,TextureLoader:class{load(url,ok){ok({url});}}};
test('gorilla crosses the background layers, lands, chases and throws rocks',async()=>{
    const scene={add(o){this.added=o;},remove(o){this.removed=o;}},texture=await Gorilla.load(THREE,'/gorila.png');
    const g=new Gorilla(scene,THREE,texture,30,{a:20,b:40},0);
    assert.equal(g.hp,6);g.update(0,.1,20,0);assert.equal(g.g.position.z,-32);assert.equal(g.emerging,true);
    g.update(1.15,.1,20,0);assert.ok(g.g.position.z>-32&&g.g.position.z<0);
    g.update(2.4,.1,20,0);assert.equal(g.emerging,false);assert.equal(g.g.position.z,0);
    const previous=g.x;g.update(3,.5,20,0);assert.ok(g.x<previous,'chases player');
    const rock=g.update(4.5,.1,20,0);assert.ok(rock&&rock.vx<0&&rock.vy>0,'throws towards the player');
    assert.equal(g.update(4.7,.1,20,0),null,'respects throwing cooldown');
    g.destroy();assert.equal(scene.removed,g.g);assert.ok(g.sprite.geometry.disposed&&g.sprite.material.disposed);
});
