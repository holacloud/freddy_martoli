const test=require('node:test');
const assert=require('node:assert/strict');
const {EquipoVisual}=require('../../pkg/web/static/js/equipoVisual.js');
class Node{constructor(){this.children=[];this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};this.scale={set:(x,y,z)=>Object.assign(this.scale,{x,y,z})};this.rotation={};}add(child){this.children.push(child);}}
class Mesh extends Node{constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
class BufferAttribute{constructor(array,size){this.array=array;this.itemSize=size;}setX(i,x){this.array[i]=x;}setXYZ(i,x,y,z){this.array[i*3]=x;this.array[i*3+1]=y;this.array[i*3+2]=z;}}
class BufferGeometry{constructor(){this.attributes={};}setAttribute(name,value){this.attributes[name]=value;}setIndex(value){this.index=value;}setDrawRange(start,count){this.range={start,count};}}
const THREE={Group:Node,Mesh,BufferAttribute,BufferGeometry,PlaneGeometry:class{},MeshBasicMaterial:class{constructor(options){Object.assign(this,options);}},ShaderMaterial:class{constructor(options){Object.assign(this,options);}},DoubleSide:2,AdditiveBlending:1};
test('sword swings leave a fading trail and pistol aim includes recoil',()=>{
 let angle=-.5;const avatar={current:'Espada1',elapsed:.2,lock:{duration:.62},handAnchor(){return [.5,1.3,angle];},recoil(){return .16;}};
 const equipment=new EquipoVisual(new Node(),THREE,{navaja:{},pistola:{},espada:{},jetpack:{},llama:{}},avatar);
 const bag={selected:'espada',tiene(id){return id==='espada';}};
 equipment.update(bag,1,1.05,false,0,.016);angle=-.2;avatar.elapsed=.24;equipment.update(bag,1,1.05,false,0,.016);
 assert.equal(equipment.trail.visible,true);assert.ok(equipment.trailGeometry.range.count>0);
 avatar.current='AlertaEspada';avatar.lock=null;equipment.update(bag,1,1.05,false,0,.21);assert.equal(equipment.trail.visible,false);
 bag.selected='pistola';equipment.update(bag,1,1.05,false,.4,.016);assert.ok(Math.abs(equipment.held.pistola.mesh.rotation.z-.56)<1e-8);
});

test('grips stay under the glove, sword points up at rest and the knife can override a selected gun',()=>{
 const avatar={current:'AlertaEspada',elapsed:0,lock:null,handAnchor(){return [.3,1,-1.2];},recoil(){return 0;}};
 const equipment=new EquipoVisual(new Node(),THREE,{navaja:{},pistola:{},espada:{},jetpack:{},llama:{}},avatar);
 const bag={selected:'espada',tiene(id){return id==='espada'||id==='pistola';}};
 for(const facing of [1,-1]){
  equipment.update(bag,facing,facing*1.05,false,null,.016);
  const {mesh,w,h,u,v}=equipment.held.espada,a=mesh.rotation.z;
  assert.ok(Math.sin(a)>.8,'sword blade points upwards');
  const dx=(u-.5)*w,dy=(.5-v)*h;
  assert.ok(Math.abs(mesh.position.x+Math.cos(a)*dx-Math.sin(a)*dy-.3)<1e-8);
  assert.ok(Math.abs(mesh.position.y+Math.sin(a)*dx+Math.cos(a)*dy-1)<1e-8);
  assert.ok(mesh.renderOrder<1.1,'glove is drawn over the grip');
 }
 avatar.current='Espada1';avatar.lock={duration:.62};avatar.elapsed=.62*.2;
 equipment.update(bag,1,1.05,false,null,.016);const raised=equipment.held.espada.mesh.rotation.z;
 avatar.elapsed=.62*.62;equipment.update(bag,1,1.05,false,null,.016);
 assert.ok(equipment.held.espada.mesh.rotation.z<raised-1,'swing follows an arc');
 bag.selected='pistola';avatar.current='Navaja1';avatar.lock={duration:.45};
 equipment.update(bag,1,1.05,false,null,.016);
 assert.equal(equipment.held.navaja.mesh.visible,true);assert.equal(equipment.held.pistola.mesh.visible,false);
 assert.equal(equipment.gunHolster.visible,true);assert.equal(bag.selected,'pistola');
 avatar.current='AlertaPistola';avatar.lock=null;equipment.update(bag,1,1.05,false,null,.016);
 assert.equal(equipment.held.pistola.mesh.visible,true);assert.equal(equipment.held.navaja.mesh.visible,false);
});
