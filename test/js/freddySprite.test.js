const test=require('node:test');
const assert=require('node:assert/strict');
require('../../pkg/web/static/js/freddyCapasV2.js');
const FreddySprite=require('../../pkg/web/static/js/freddySprite.js');
class Texture{}
class UV{constructor(){this.xy=[[0,1],[1,1],[0,0],[1,0]];this.count=4;}getX(i){return this.xy[i][0];}getY(i){return this.xy[i][1];}setXY(i,x,y){this.xy[i]=[x,y];}}
class Node{constructor(){this.children=[];this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};this.rotation={};this.scale={};}add(child){this.children.push(child);}}
class Mesh extends Node{constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
function makeThree(){const textures=[];return {textures,Group:Node,LinearFilter:'linear',sRGBEncoding:'srgb',DoubleSide:'both',
 TextureLoader:class{load(url,ok){const t=new Texture();t.url=url;textures.push(t);ok(t);}},
 MeshBasicMaterial:class{constructor(options){Object.assign(this,options);}},PlaneGeometry:class{constructor(){this.attributes={uv:new UV()};}},Mesh};}
const motion=(overrides={})=>({grounded:true,vy:0,crouch:false,moving:false,weapon:'navaja',...overrides});
async function loaded(random){const three=makeThree(),parent=new Node(),sprite=new FreddySprite(parent,three,random);await sprite.load(Array.from({length:global.FREDDY_LAYERS_V2.atlasCount},(_,i)=>`${i}.png`));return {sprite,three,parent};}

test('loads shared atlases and independently renders legs and an alert weapon posture',async()=>{
 const {sprite,three,parent}=await loaded();assert.equal(parent.children[0],sprite.root);assert.equal(sprite.root.children.length,2);
 assert.equal(three.textures.length,global.FREDDY_LAYERS_V2.atlasCount);assert.equal(sprite.current,'AlertaNavaja');assert.equal(sprite.lowerCurrent,'PiernasReposo');
 sprite.update(.1,motion({weapon:'pistola'}));assert.equal(sprite.current,'AlertaPistola');
 sprite.update(.1,motion({weapon:'espada'}));assert.equal(sprite.current,'AlertaEspada');
 const hand=sprite.handAnchor();assert.equal(hand.length,3);assert.ok(hand.every(Number.isFinite));
 sprite.orient(-1,-1.05);assert.equal(sprite.root.scale.x,-1);assert.equal(sprite.root.rotation.y,1.05);
 sprite.orient(1,1.05);assert.equal(sprite.root.scale.x,1);
});

test('walk has 24 frames and keeps its phase during attacks, changes and brief stops',async()=>{
 const {sprite}=await loaded(()=>0);const walk=motion({moving:true,weapon:'navaja'});
 assert.equal(global.FREDDY_LAYERS_V2.clips.PiernasCaminar.frames,24);
 sprite.update(.25,walk);assert.equal(sprite.lowerCurrent,'PiernasCaminar');assert.equal(sprite.lowerFrame,9);
 sprite.playAttack('navaja');sprite.update(.125,walk);assert.equal(sprite.current,'Navaja1');assert.equal(sprite.lowerFrame,14,'legs continue while striking');
 sprite.playOnce('Cambiar');sprite.update(.125,walk);assert.equal(sprite.lowerFrame,19,'legs continue while switching equipment');
 sprite.update(.125,walk);assert.equal(sprite.lowerFrame,0,'walk loops without being restarted by the action');
 sprite.update(.125,motion());const pausedPhase=sprite.walkElapsed;
 sprite.update(.125,walk);assert.ok(sprite.walkElapsed>pausedPhase,'walking resumes at its previous phase');
});

test('both attack variants can occur for every weapon and pistol shows recoil',async()=>{
 for(const weapon of ['navaja','pistola','espada']){
  const values=[.1,.9],{sprite}=await loaded(()=>values.shift()??.9);
  const first=sprite.playAttack(weapon),second=sprite.playAttack(weapon);assert.notEqual(first,second);
  sprite.update(.12,motion({weapon}));
  if(weapon==='pistola')assert.ok(sprite.recoil()>0,'gun kicks after the shot');
 }
});

test('the walking layers and weapon hand remain aligned for every frame and weapon',async()=>{
 const {sprite}=await loaded(()=>0);
 for(const weapon of ['navaja','pistola','espada']){
  for(let i=0;i<24;i++){
   sprite.walkElapsed=(i+.01)/24;sprite.update(0,motion({moving:true,weapon}));
   assert.equal(sprite.lowerFrame,i);assert.equal(sprite.frame,i);
   assert.ok(sprite.hipOffset.every(value=>Math.abs(value)<.002),`${weapon}, frame ${i}: hips align`);
   assert.ok(sprite.handAnchor().every(Number.isFinite),`${weapon}, frame ${i}: usable hand anchor`);
  }
 }
});

test('every upper-body action has complete hip and hand anchors for its frames',()=>{
 const data=global.FREDDY_LAYERS_V2;
 const actions=['AlertaNavaja','AlertaPistola','AlertaEspada','Navaja1','Navaja2','Pistola1','Pistola2','Espada1','Espada2','Saltar','Caer','Agacharse','Cambiar','Dano','Derrota'];
 for(const name of actions){
  const clip=data.clips[name];assert.ok(clip&&clip.layer==='upper',name);
  assert.equal(data.anchors[name].length,clip.frames,`${name}: hand anchors`);
  assert.equal(data.hips[name].length,clip.frames,`${name}: hip anchors`);
  for(let i=0;i<clip.frames;i++){
   assert.ok(data.anchors[name][i].length===3&&data.anchors[name][i].every(Number.isFinite),`${name} ${i}: hand`);
   assert.ok(data.hips[name][i].length===2&&data.hips[name][i].every(Number.isFinite),`${name} ${i}: hip`);
  }
 }
});

test('jump, landing and damage preserve the correct lower-body state',async()=>{
 const {sprite}=await loaded(()=>0);
 sprite.update(.1,motion({grounded:false,vy:5,weapon:'pistola'}));
 assert.equal(sprite.current,'Saltar');assert.equal(sprite.lowerCurrent,'PiernasSaltar');
 sprite.update(.1,motion({grounded:false,vy:-2,weapon:'pistola'}));
 assert.equal(sprite.current,'Caer');assert.equal(sprite.lowerCurrent,'PiernasCaer');
 sprite.update(.1,motion({grounded:true,crouch:true,weapon:'pistola'}));
 assert.equal(sprite.current,'Agacharse');assert.equal(sprite.lowerCurrent,'PiernasAgacharse');
 sprite.playAttack('pistola');sprite.update(.1,motion({grounded:false,vy:5,moving:true,weapon:'pistola'}));
 assert.equal(sprite.current,'Pistola1');assert.equal(sprite.lowerCurrent,'PiernasSaltar');
 sprite.playOnce('Aterrizar');sprite.update(.1,motion({moving:true,weapon:'pistola'}));
 assert.equal(sprite.lowerCurrent,'PiernasCaminar','landing does not freeze a moving player');
 sprite.playOnce('Dano');sprite.update(.1,motion({moving:true,weapon:'pistola'}));assert.equal(sprite.current,'Dano');assert.equal(sprite.lowerCurrent,'PiernasCaminar');
 sprite.playOnce('Derrota');sprite.update(.1,motion());assert.equal(sprite.lowerCurrent,'PiernasDerrota');
 sprite.reset();assert.equal(sprite.current,'AlertaNavaja');assert.equal(sprite.walkElapsed,0);
});
