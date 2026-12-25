const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const Inventory=require('../../pkg/web/static/js/inventario.js');
const DefaultLevel=require('../../pkg/web/static/js/nivel1Datos.js');
const TestLevel={...DefaultLevel,crateres:platforms=>[8,...DefaultLevel.crateres(platforms).slice(1)]};

// Exercise the real game loop with a minimal renderer, deterministic time and
// harmless enemies. This covers the actual fall, the effect, respawn and defeat.
async function startGame({coarse=false,enemyX=1000,enemyY=0,startWeapon=null,withJetpack=false,levelData=TestLevel}={}){
    const elements=new Map(), listeners={};let scheduled,now=0,effects,avatar,sound,inventory,objects,ship,enemyCount=0;
    function el(id){
        if(!elements.has(id))elements.set(id,{id,hidden:false,textContent:'',value:'normal',style:{},handlers:{},attributes:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(name,value){this.attributes[name]=value;},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}});
        return elements.get(id);
    }
    class V {constructor(){this.x=0;this.y=0;this.z=0;}set(x,y,z){Object.assign(this,{x,y,z});}copy(v){Object.assign(this,v);}}
    class Obj {constructor(){this.position=new V();this.rotation={};this.scale={set(x,y,z){Object.assign(this,{x,y,z});}};this.visible=true;this.children=[];}add(o){this.children.push(o);}remove(o){this.children=this.children.filter(x=>x!==o);}}
    class Camera extends Obj {constructor(l,r,t,b){super();Object.assign(this,{left:l,right:r,top:t,bottom:b});}updateProjectionMatrix(){}updateMatrixWorld(){}lookAt(){}}
    class Renderer {constructor(){this.shadowMap={};this.domElement=el('canvas');}setPixelRatio(){}setSize(){}render(){}}
    class Light extends Obj {constructor(){super();this.shadow={mapSize:{set(){}},camera:{}};this.target=new Obj();}}
    class Mesh extends Obj {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
    const THREE={Scene:class extends Obj {},Color:class {},WebGLRenderer:Renderer,OrthographicCamera:Camera,
        HemisphereLight:Light,DirectionalLight:Light,Group:Obj,Mesh,MeshStandardMaterial:class {dispose(){}},IcosahedronGeometry:class {dispose(){}},Vector2:V,Vector3:V,Plane:class {},
        Raycaster:class {constructor(){this.ray={intersectPlane:(plane,target)=>{target.set(this.x,this.y,.5);return target;}};}setFromCamera(p,c){this.x=c.position.x+(p.x+1)/2*(c.right-c.left)+c.left;this.y=2.5+p.y*(c.top-c.bottom)/2;}} ,
        BoxGeometry:class {},SphereGeometry:class {},PCFSoftShadowMap:1,sRGBEncoding:1};
    class Sonido {constructor(){sound=this;this.volume=.8;this.muted=false;this.shots=0;this.stops=0;this.medusas=0;this.muertes=0;this.lavas=0;}activar(){}detener(){this.stops++;}disparo(){this.shots++;}medusa(){this.medusas++;}muerte(){this.muertes++;}lava(){this.lavas++;}setVolume(v){this.volume=v;}setMuted(v){this.muted=v;}}
    class FreddySprite {constructor(player){this.player=player;avatar=this;this.plays=[];}load(){return Promise.resolve();}reset(){}playOnce(n){this.plays.push(n);}playAttack(weapon){const name={pistola:'Pistola1',navaja:'Navaja1',espada:'Espada1'}[weapon];this.playOnce(name);return name;}handAnchor(){return [.6,1.44,0];}update(){}orient(){}}
    class Inventario extends Inventory {constructor(){super();inventory=this;}reset(){super.reset();if(startWeapon){this.obtener(startWeapon);this.seleccionar(Inventory.ITEMS.findIndex(x=>x.id===startWeapon));}if(withJetpack)this.obtener('jetpack');}}
    class EquipoVisual {constructor(){}update(){}} EquipoVisual.load=()=>Promise.resolve({});
    class ObjetosNivel {
        constructor(scene,three,textures,bag){this.bag=bag;this.items=[];objects=this;}
        reset(){this.items=[{id:'pistola',x:8.5,y:0},{id:'jetpack',x:31,y:0},{id:'espada',x:49,y:0}];}
        spawn(id,x,y){if(!this.bag.tiene(id))this.items.push({id,x,y});}
        update(time,x,y){const picked=[];this.items=this.items.filter(item=>{if(this.bag.tiene(item.id))return false;if(Math.abs(x-item.x)<.72&&Math.abs(y-item.y)<1.5){if(this.bag.obtener(item.id))picked.push(item.id);return false;}return true;});return picked;}
    }
    class AlienClase1 {constructor(scene,three,atlas,x){this.alive=true;this.hp=2;this.kind='medusa';this.x=x<=-90?x:(enemyCount++%9===0?enemyX:1000);this.y=x<=-90?0:enemyY;this.g=new Obj();}update(){}destroy(){this.destroyed=true;}}
    AlienClase1.load=()=>Promise.resolve({});
    class Nivel1Visual {constructor(){}update(){}addBackgroundEnemies(){}setCraters(){}} Nivel1Visual.load=()=>Promise.resolve({});
    class GorilaMecatronico {constructor(scene,three,texture,x){this.scene=scene;this.x=x;this.y=0;this.alive=true;this.kind='gorila';this.emerging=false;this.hp=6;this.thrown=false;}update(time,dt,x,y){if(this.thrown)return null;this.thrown=true;return {x,y:y+1,vx:0,vy:0};}destroy(){this.destroyed=true;}} GorilaMecatronico.load=()=>Promise.resolve({});
    class SalidaNave {constructor(){ship=this;this.open=[];}abrir(n){this.open.push(n);}} SalidaNave.load=()=>Promise.resolve({});
    class Efectos {
        constructor(){effects=this;this.flares=[];this.lasers=[];this.removed=[];this.explosions=[];}
        llamarada(x,y){this.flares.push({x,y});}explotarAlien(e){this.explosions.push(e);}update(){}clear(){}
        crearLaser(x,y,dx,dy){const laser={x,y,dx,dy};this.lasers.push(laser);return laser;}
        moverLaser(laser,x,y){laser.x=x;laser.y=y;}
        quitarLaser(laser){this.removed.push(laser);}
    } Efectos.load=()=>Promise.resolve({});
    const window={THREE,innerWidth:1000,innerHeight:700,devicePixelRatio:1,addEventListener(name,fn){listeners[name]=fn;}};
    el('touchJump').dataset={key:'ArrowUp'};el('touchFire').dataset={key:'Attack'};el('touchDagger').dataset={key:'Dagger'};for(let i=0;i<3;i++)el('slot'+i).dataset={slot:String(i)};
    const context={window,THREE,Sonido,FreddySprite,Inventario,EquipoVisual,ObjetosNivel,AlienClase1,Nivel1Visual,Nivel1Datos:levelData,GorilaMecatronico,SalidaNave,Efectos,FREDDY_LAYERS_V2:{atlasCount:7},document:{getElementById:el,querySelectorAll(selector){return selector==='[data-key]'?[el('touchJump'),el('touchFire'),el('touchDagger')]:selector==='[data-slot]'?[0,1,2].map(i=>el('slot'+i)):[];},documentElement:{}},
        localStorage:{getItem(){return null;},setItem(){}},matchMedia(){return {matches:coarse};},performance:{now(){return 0;}},
        requestAnimationFrame(fn){scheduled=fn;},console};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../pkg/web/static/js/game.js'),'utf8'),context);
    await new Promise(resolve=>setImmediate(resolve));el('play').onclick();
    return {el,listeners,get effects(){return effects;},get sound(){return sound;},get avatar(){return avatar;},get inventory(){return inventory;},get objects(){return objects;},get ship(){return ship;},step(count){for(let i=0;i<count;i++){now+=1000/60;scheduled(now);}},
        key(code,down=true){listeners[down?'keydown':'keyup']({code,repeat:false,preventDefault(){}});},
        pointer(id,type,props={}){el(id).handlers[type]({pointerId:1,pointerType:'mouse',button:0,clientX:50,clientY:50,preventDefault(){},...props});}};
}

test('lava plays one burst per fall, costs a life, respawns, then ends the game',async()=>{
    const game=await startGame({startWeapon:'pistola'});
    game.key('KeyK');game.step(10);assert.equal(game.effects.lasers.length,1);
    for(let life=2;life>=0;life--){
        const before=game.effects.flares.length;game.key('KeyD');
        for(let i=0;i<600&&game.effects.flares.length===before;i++)game.step(1);
        assert.equal(game.effects.flares.length,before+1,'fall triggers exactly one flare');
        assert.equal(game.sound.lavas,3-life,'one lava sound per fall');
        assert.equal(game.el('health').textContent,'♥ '.repeat(life)+'♡ '.repeat(3-life));
        assert.equal(game.avatar.player.visible,false);
        game.step(30);assert.equal(game.effects.flares.length,before+1);assert.equal(game.avatar.player.visible,false);
        game.step(40);
        if(life>0){assert.equal(game.avatar.player.visible,true);assert.equal(game.el('result').hidden,true);}
    }
    assert.equal(game.el('result').hidden,false);
    assert.equal(game.el('resultTitle').textContent,'MISIÓN INTERRUMPIDA');
    assert.equal(game.sound.muertes,1,'the fatal lava fall also plays the death cue');
    assert.equal(game.effects.removed.length,1,'the laser is released after expiring');
});


test('mouse can move, jump and attack without interfering with keyboard controls',async()=>{
    const game=await startGame({startWeapon:'pistola'});game.step(1);const start=game.avatar.player.position.x;
    game.pointer('canvas','pointerdown',{button:2,clientX:85});game.step(30);
    assert.ok(game.avatar.player.position.x>start+1);
    game.pointer('canvas','wheel',{deltaY:-100});game.step(5);assert.ok(game.avatar.player.position.y>0);
    game.pointer('canvas','pointerdown',{button:0});game.step(8);assert.equal(game.effects.lasers.length,1);
    const x=game.avatar.player.position.x;game.key('KeyA');game.step(5);game.key('KeyA',false);
    assert.ok(game.avatar.player.position.x<x,'keyboard overrides mouse destination');
});

test('touch joystick supports movement, release and cancellation on pause',async()=>{
    const game=await startGame({coarse:true});game.step(1);assert.equal(game.el('touch').hidden,false);
    const start=game.avatar.player.position.x;game.pointer('moveStick','pointerdown',{pointerType:'touch',clientX:90});game.step(12);
    assert.ok(game.avatar.player.position.x>start+.5);
    game.pointer('moveStick','pointercancel',{pointerType:'touch'});game.step(2);const stopped=game.avatar.player.position.x;game.step(5);
    assert.equal(game.avatar.player.position.x,stopped);
    game.pointer('moveStick','pointerdown',{pointerType:'touch',clientX:90});game.el('pauseButton').onclick();game.el('resume').onclick();game.step(4);
    assert.equal(game.avatar.player.position.x,stopped,'pause clears held movement');
});


test('a lethal knife strike or laser triggers exactly one alien explosion',async()=>{
    for(const attack of ['KeyJ','KeyK']){
        const game=await startGame({enemyX:attack==='KeyJ'?2.83:3.5,startWeapon:attack==='KeyJ'?null:'pistola'});
        game.key(attack);game.key(attack,false);game.step(30);
        assert.equal(game.effects.explosions.length,0,'a surviving enemy does not explode');assert.equal(game.sound.medusas,0);
        game.key(attack);game.key(attack,false);game.step(12);
        assert.equal(game.effects.explosions.length,1,attack);assert.equal(game.sound.medusas,1);
        assert.equal(game.effects.explosions[0].alive,false);
        game.key(attack);game.step(30);assert.equal(game.effects.explosions.length,1,'dead enemy cannot be hit twice');assert.equal(game.sound.medusas,1);
    }
});


test('shot audio plays once only for a valid shot across keyboard and mouse controls',async()=>{
    const game=await startGame({startWeapon:'pistola'});
    game.key('KeyK');game.key('KeyK',false);game.step(8);assert.equal(game.sound.shots,1);
    game.key('KeyK');game.key('KeyK',false);assert.equal(game.sound.shots,1,'cooldown blocks the sound too');
    game.step(20);game.pointer('canvas','pointerdown',{button:0});game.step(8);assert.equal(game.sound.shots,2);
    game.el('pauseButton').onclick();game.key('KeyK');assert.equal(game.sound.shots,2,'no shots while paused');
    assert.ok(game.sound.stops>0,'pausing stops active sound');
});


test('space, up arrow and wheel jump; left click still fires',async()=>{
    const game=await startGame({startWeapon:'pistola'});game.step(1);const originalY=game.avatar.player.position.y;
    game.key('Space');game.key('Space',false);game.step(8);
    assert.equal(game.effects.lasers.length,0,'space does not fire');assert.ok(game.avatar.player.position.y>originalY,'space jumps');
    game.pointer('canvas','pointerdown',{button:0});game.step(8);assert.equal(game.effects.lasers.length,1,'left click fires');
    const arrowGame=await startGame();arrowGame.step(1);arrowGame.key('ArrowUp');arrowGame.key('ArrowUp',false);arrowGame.step(4);assert.ok(arrowGame.avatar.player.position.y>0);
    const wheelGame=await startGame();wheelGame.step(1);wheelGame.pointer('canvas','wheel',{deltaY:100});wheelGame.step(2);
    assert.equal(wheelGame.avatar.player.position.y,0,'wheel down does not jump');
    wheelGame.pointer('canvas','wheel',{deltaY:-100});wheelGame.step(4);assert.ok(wheelGame.avatar.player.position.y>0);
    wheelGame.el('pauseButton').onclick();wheelGame.pointer('canvas','pointerdown',{button:0});
    assert.equal(wheelGame.effects.lasers.length,0,'mouse cannot fire while paused');
});

test('touch jump and fire remain separate actions',async()=>{
    const game=await startGame({coarse:true,startWeapon:'pistola'});game.step(1);
    game.pointer('touchJump','pointerdown',{pointerType:'touch'});game.step(4);
    assert.ok(game.avatar.player.position.y>0);assert.equal(game.effects.lasers.length,0);
    game.pointer('touchJump','pointerup',{pointerType:'touch'});
    game.pointer('touchFire','pointerdown',{pointerType:'touch',pointerId:2});game.step(8);
    assert.equal(game.effects.lasers.length,1);
});

test('secondary knife works with a gun or sword selected without spending energy or switching slots',async()=>{
    for(const weapon of ['pistola','espada']){
        const game=await startGame({startWeapon:weapon,enemyX:2.83});game.step(1);
        game.key('KeyJ');game.key('KeyJ',false);game.step(12);
        assert.equal(game.avatar.plays.at(-1),'Navaja1');assert.equal(game.inventory.selected,weapon);
        assert.equal(game.effects.lasers.length,0);assert.equal(game.el('energy').style.width,'100%');
        game.step(20);game.pointer('canvas','pointerdown',{button:1});game.step(12);
        assert.equal(game.effects.explosions.length,1,'knife damages enemies');
        assert.equal(game.inventory.selected,weapon);
        game.step(30);game.key('KeyK');game.key('KeyK',false);game.step(15);
        assert.equal(game.avatar.plays.at(-1),weapon==='pistola'?'Pistola1':'Espada1');
    }
    const mobile=await startGame({coarse:true,startWeapon:'pistola',enemyX:2.83});mobile.step(1);
    mobile.pointer('touchDagger','pointerdown',{pointerType:'touch'});mobile.step(12);
    assert.equal(mobile.avatar.plays.at(-1),'Navaja1');assert.equal(mobile.inventory.selected,'pistola');
    mobile.pointer('touchDagger','pointerup',{pointerType:'touch'});
});


test('death by enemy plays the death cue exactly once without playing lava',async()=>{
    const game=await startGame({enemyX:2});game.step(270);
    assert.equal(game.sound.muertes,1);assert.equal(game.sound.lavas,0);
    assert.equal(game.el('resultTitle').textContent,'MISIÓN INTERRUMPIDA');
    game.step(120);assert.equal(game.sound.muertes,1);
});


test('collecting a pistol unlocks slot 2 without replacing the equipped knife',async()=>{
    const game=await startGame();game.step(1);assert.equal(game.inventory.selected,'navaja');
    game.key('Digit2');game.key('Digit2',false);assert.equal(game.inventory.selected,'navaja');
    game.key('KeyD');game.step(75);game.key('KeyD',false);assert.ok(game.inventory.tiene('pistola'));
    assert.equal(game.inventory.selected,'navaja');game.key('Digit2');game.key('Digit2',false);
    assert.equal(game.inventory.selected,'pistola');assert.equal(game.avatar.plays.at(-1),'Cambiar');
    game.key('KeyK');game.step(5);assert.equal(game.effects.lasers.length,0,'cannot fire during equipment change');
    game.step(25);game.key('KeyK',false);game.key('KeyK');game.step(10);
    assert.equal(game.effects.lasers.length,1);assert.equal(game.avatar.plays.at(-1),'Pistola1');
});

test('jetpack works with the pistol equipped, drains in 1.5 seconds and recharges on the ground',async()=>{
    const game=await startGame({startWeapon:'pistola'});
    game.objects.items.find(item=>item.id==='jetpack').x=2;game.step(1);
    assert.ok(game.inventory.tiene('jetpack'),'jetpack is collected without changing weapons');
    assert.equal(game.inventory.selected,'pistola');assert.equal(game.el('jetGauge').attributes['aria-valuenow'],'100');
    game.key('Digit4');game.key('Digit4',false);assert.equal(game.inventory.selected,'pistola','jetpack is not a selectable slot');
    game.key('Space');game.step(45);const halfway=Number(game.el('jetGauge').attributes['aria-valuenow']);
    assert.ok(halfway>=48&&halfway<=52,`half a tank after .75 s: ${halfway}`);
    game.key('KeyK');game.step(10);assert.equal(game.effects.lasers.length,1,'pistol remains usable while boosting');
    game.step(35);assert.equal(game.el('jetGauge').attributes['aria-valuenow'],'0');
    game.key('Space',false);game.step(210);assert.equal(game.el('jetGauge').attributes['aria-valuenow'],'100','fuel recharges after landing');
});

test('jetpack only consumes fuel while boosting in the air; wheel gives a short impulse',async()=>{
    const game=await startGame({withJetpack:true});game.step(60);
    assert.equal(game.el('jetGauge').attributes['aria-valuenow'],'100');
    game.pointer('canvas','wheel',{deltaY:-100});game.step(10);
    const after=Number(game.el('jetGauge').attributes['aria-valuenow']);
    assert.ok(after<100&&after>85,`wheel uses a short impulse: ${after}`);
    game.step(12);assert.equal(Number(game.el('jetGauge').attributes['aria-valuenow']),after,'fuel stops draining after the impulse');
    const normal=await startGame();normal.step(1);normal.key('ArrowUp');normal.step(30);
    assert.ok(game.avatar.player.position.y>normal.avatar.player.position.y,'jetpack extends a jump');
});

test('the sword defeats a nearby enemy and touch selects an unlocked slot',async()=>{
    const game=await startGame({coarse:true,enemyX:3.5});game.step(1);
    game.inventory.obtener('espada');game.el('slot2').handlers.click();
    assert.equal(game.inventory.selected,'espada');assert.equal(game.avatar.plays.at(-1),'Cambiar');
    game.step(26);game.key('KeyK');game.step(15);
    assert.equal(game.avatar.plays.at(-1),'Espada1');assert.equal(game.effects.explosions.length,1);
});


test('mouse and touch fire horizontally in the direction Freddy is facing',async()=>{
    const game=await startGame({startWeapon:'pistola'});game.step(1);
    game.pointer('canvas','pointerdown',{button:0,clientX:10,clientY:90});game.step(10);
    assert.equal(game.effects.lasers[0].dx,1);assert.equal(game.effects.lasers[0].dy,0);
    game.step(20);game.key('KeyA');game.step(1);game.key('KeyA',false);
    game.pointer('canvas','pointerdown',{button:0,clientX:95,clientY:10});game.step(10);
    assert.equal(game.effects.lasers[1].dx,-1);assert.equal(game.effects.lasers[1].dy,0);
    const touch=await startGame({coarse:true,startWeapon:'pistola'});touch.step(1);
    touch.pointer('canvas','pointerdown',{pointerType:'touch',clientX:10,clientY:10});touch.step(10);
    assert.equal(touch.effects.lasers[0].dx,1);assert.equal(touch.effects.lasers[0].dy,0);
});

test('secret crater leads to two enemies and grants one extra life before returning',async()=>{
    const levelData={FINAL:50,plataformas:()=>[{a:-8,b:65,y:0}],crateres:()=>[8],craterSecreto:()=>8,gorilas:()=>[]};
    const game=await startGame({levelData,startWeapon:'espada'});game.step(1);
    game.key('KeyD');game.step(72);game.key('KeyD',false);game.key('ArrowDown');game.key('ArrowDown',false);game.step(1);
    assert.ok(game.avatar.player.position.x < -100,'down enters the secret room');
    game.key('ArrowUp');game.key('ArrowUp',false);game.step(1);
    assert.ok(game.avatar.player.position.x < -100,'exit stays locked until reward');
    game.key('KeyD');game.step(86);game.key('KeyD',false);game.key('KeyK');game.key('KeyK',false);game.step(40);
    assert.equal(game.effects.explosions.length,1);
    game.key('KeyD');game.step(48);game.key('KeyD',false);game.key('KeyK');game.key('KeyK',false);game.step(40);
    assert.equal(game.effects.explosions.length,2);
    game.key('KeyA');game.step(51);game.key('KeyA',false);game.step(1);
    assert.equal(game.el('health').textContent,'♥ ♥ ♥ ♥ ','reward adds a life above the starting maximum');
    game.key('KeyA');game.step(88);game.key('KeyA',false);game.key('ArrowUp');game.key('ArrowUp',false);game.step(1);
    assert.ok(game.avatar.player.position.x>7&&game.avatar.player.position.x<9,'exit restores the previous level position');
    game.key('ArrowDown');game.key('ArrowDown',false);game.step(1);
    assert.ok(game.avatar.player.position.x>0,'reward cannot be claimed twice');
});

test('reaching the ship plays the shot and opening sequence before the next-level result',async()=>{
    const levelData={FINAL:14,plataformas:()=>[{a:-8,b:30,y:0}],crateres:()=>[],gorilas:()=>[]};
    const game=await startGame({levelData});game.step(1);game.key('KeyD');game.step(145);game.key('KeyD',false);
    assert.equal(game.el('result').hidden,true,'result waits for the entrance sequence');
    game.step(65);assert.ok(game.avatar.plays.includes('DispararV2'),'Freddy shoots the door');assert.equal(game.sound.shots,1);
    game.step(60);assert.ok(game.ship.open.some(x=>x>.9),'the ship doors open');
    game.step(200);assert.equal(game.el('resultTitle').textContent,'¡MISIÓN CUMPLIDA!');
    assert.match(game.el('resultText').textContent,/edificio alienígena/i);
});


test('gorilla rocks damage the player when they collide',async()=>{
    const levelData={FINAL:50,plataformas:()=>[{a:-8,b:65,y:0}],crateres:()=>[],gorilas:()=>[8]};
    const game=await startGame({levelData});game.step(2);
    assert.equal(game.el('health').textContent,'♥ ♥ ♡ ','a thrown rock costs one life');
    game.step(10);assert.equal(game.el('health').textContent,'♥ ♥ ♡ ','the rock is removed after impact');
});
