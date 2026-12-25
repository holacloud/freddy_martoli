const test=require('node:test');
const assert=require('node:assert/strict');
const Inventario=require('../../pkg/web/static/js/inventario.js');
const {ObjetosNivel}=require('../../pkg/web/static/js/equipoVisual.js');
class Node {constructor(){this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};} }
class Mesh extends Node {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
class Disposable {constructor(){}dispose(){this.disposed=true;}}
const THREE={Mesh,PlaneGeometry:Disposable,MeshBasicMaterial:Disposable,DoubleSide:2};
function scene(){return {children:[],add(x){this.children.push(x);},remove(x){this.children=this.children.filter(y=>x!==y);}};}

test('fixed slots start with knife; empty and repeated selections cannot be equipped',()=>{
 const bag=new Inventario();assert.deepEqual(Inventario.ITEMS.map(x=>x.id),['navaja','pistola','espada']);
 assert.equal(bag.selected,'navaja');assert.equal(bag.seleccionar(1),false);
 assert.equal(bag.obtener('pistola'),true);assert.equal(bag.obtener('pistola'),false);assert.equal(bag.obtener('missing'),false);
 assert.equal(bag.seleccionar(1),true);assert.equal(bag.selected,'pistola');assert.equal(bag.seleccionar(1),false);
 assert.equal(bag.obtener('jetpack'),true);assert.equal(bag.tiene('jetpack'),true);assert.equal(bag.seleccionar(3),false);assert.equal(bag.selected,'pistola');
 bag.reset();assert.equal(bag.selected,'navaja');assert.equal(bag.tiene('pistola'),false);assert.equal(bag.tiene('navaja'),true);
});
test('pickups collect on contact, remove duplicates and reset cleanly',()=>{
 const bag=new Inventario(),world=scene(),textures={pistola:{},jetpack:{},espada:{}};
 const items=new ObjetosNivel(world,THREE,textures,bag);items.reset();assert.equal(items.items.length,3);
 items.spawn('pistola',14,0);assert.equal(items.items.length,4);
 assert.deepEqual(items.update(0,8.5,0),['pistola']);assert.equal(bag.tiene('pistola'),true);
 assert.deepEqual(items.update(1,14,0),[]);assert.equal(items.items.length,2,'other copy is removed without collecting twice');
 assert.deepEqual(items.update(1,31,4),[],'a high jump does not pick up a ground item');
 assert.deepEqual(items.update(1,31,0),['jetpack']);assert.equal(bag.tiene('jetpack'),true);
 bag.reset();items.reset();assert.equal(items.items.length,3);items.clear();assert.equal(world.children.length,0);
});
