/* Freddy Martoli — cliente Three.js, mundo lateral y física independientes del render. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
if (!window.THREE) { $('loading').textContent = 'No se ha podido cargar el motor 3D. Comprueba tu conexión y recarga.'; return; }
const sonido = new Sonido();
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x111020);
const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'});
renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const camera = new THREE.OrthographicCamera(-12,12,7,-7,.1,150);
const hemi = new THREE.HemisphereLight(0xb7dcea,0x70425c,1.05); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd0a6,1.1); sun.position.set(-5,15,12); sun.castShadow = true; sun.shadow.mapSize.set(1024,1024); Object.assign(sun.shadow.camera,{left:-20,right:20,top:15,bottom:-15,near:.5,far:60}); sun.shadow.bias=-.0005; scene.add(sun); scene.add(sun.target);
// Colisiones del plano de juego, independientes de las capas visuales.
const platforms=Nivel1Datos.plataformas(),levelEnd=Nivel1Datos.FINAL;
let levelVisual,efectos,equipo,objetos,salida,gorillaTexture;
const inventory=new Inventario();
const player = new THREE.Group();scene.add(player);
const avatar = new FreddySprite(player, THREE);
let alienAtlas;
let mouseTarget=null, touchDirection=0, moveDirection=0, stickPointer=null, mouseControls=false;
let secret=null,room=null;
const roomPlatforms=[{a:-109,b:-91,y:0}];
const coarsePointer=matchMedia('(any-pointer: coarse)');
const JET_CAPACITY=1.5, JET_RECHARGE=JET_CAPACITY/3, JET_ACCELERATION=11;
let equipTime=0,jetFuel=JET_CAPACITY,jetPulse=0,jetBoosting=false,pendingAttack=null,noticeTime=0;
let enemies=[], shots=[], rocks=[], craterSpawns=[], gorillaSpawns=[], cinematic=null, state='title', returnTo='playing', keys={}, health=3, energy=100, px=2,py=0,vy=0,facing=1,grounded=true,invulnerable=0,punchTime=0,shotCooldown=0,gameTime=0, hintTimer=0, lastHint='', deathRemaining=0, lavaRemaining=0, visualTime=0;
function reset(){
    sonido.detener();inventory.reset();objetos.reset();equipTime=0;jetFuel=JET_CAPACITY;jetPulse=0;jetBoosting=false;pendingAttack=null;noticeTime=0;
    if(room){for(const e of room.enemies)if(e.alive)e.destroy();for(const rock of room.rocks)quitarRoca(rock);room=null;levelVisual.setSecretRoom?.(false);resize();}
    $('pickupNotice').hidden=true;updateInventory();
    for(const e of enemies)if(e.alive)e.destroy();for(const shot of shots)efectos.quitarLaser(shot.mesh);
    for(const rock of rocks)quitarRoca(rock);if(cinematic?.laser)efectos.quitarLaser(cinematic.laser.mesh);efectos.clear();
    enemies=[];shots=[];rocks=[];cinematic=null;
    craterSpawns=Nivel1Datos.crateres(platforms).map(x=>({x,spawned:false}));
    gorillaSpawns=Nivel1Datos.gorilas(platforms).map(x=>({x,spawned:false}));
    const special=Nivel1Datos.craterSecreto?.(craterSpawns.map(s=>s.x),platforms);secret=special==null?null:{x:special,completed:false};
    if(secret&&!craterSpawns.some(s=>s.x===special))craterSpawns.push({x:special,spawned:false});
    levelVisual.setCraters(craterSpawns.map(s=>s.x),special);salida.abrir(0);
    health=3;energy=100;px=2;py=0;vy=0;facing=1;grounded=true;invulnerable=0;punchTime=0;shotCooldown=0;gameTime=0;keys={};lastHint='';deathRemaining=0;lavaRemaining=0;
    player.visible=true;player.scale.set(1,1,1);avatar.reset();
}

function setState(s){if(s!=='playing')sonido.detener();state=s;$('title').hidden=s!=='title';$('pause').hidden=s!=='paused';$('result').hidden=s!=='won'&&s!=='dead';$('hud').hidden=s!=='playing'&&s!=='lava';$('hint').hidden=s!=='playing';$('touch').hidden=s!=='playing'||!(coarsePointer.matches||mouseControls);$('inventory').hidden=s!=='playing';if(s!=='playing'){$('pickupNotice').hidden=true;pendingAttack=null;jetPulse=0;jetBoosting=false;}keys={};mouseTarget=null;touchDirection=0;moveDirection=0;stickPointer=null;$('moveKnob').style.transform='translate(-50%, -50%)';document.querySelectorAll('[data-key]').forEach(b=>b.resetPress?.());if(s==='won'||s==='dead'){$('resultTitle').textContent=s==='won'?'¡MISIÓN CUMPLIDA!':'MISIÓN INTERRUMPIDA';$('resultText').textContent=s==='won'?'Freddy ha entrado en la nave. Próxima misión: el interior del edificio alienígena.':'El planeta es peligroso, pero Freddy siempre puede intentarlo de nuevo.';}}
function start(){sonido.activar();reset();setState('playing');}
function pause(){if(state==='playing'||state==='title'){returnTo=state;setState('paused');}}
function resume(){sonido.activar();setState(returnTo);}
$('play').onclick=start;$('titleSettings').onclick=pause;$('pauseButton').onclick=pause;$('closePause').onclick=resume;$('resume').onclick=resume;$('restart').onclick=start;$('retry').onclick=start;$('toTitle').onclick=()=>setState('title');$('resultMenu').onclick=()=>setState('title');
$('soundVolume').value=Math.round(sonido.volume*100);$('soundVolumeValue').textContent=$('soundVolume').value+'%';$('soundMuted').checked=sonido.muted;
$('soundVolume').oninput=()=>{sonido.setVolume(Number($('soundVolume').value)/100);$('soundVolumeValue').textContent=$('soundVolume').value+'%';};
$('soundMuted').onchange=()=>sonido.setMuted($('soundMuted').checked);
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(t=>t.classList.toggle('active',t===b));document.querySelectorAll('.tab').forEach(t=>t.hidden=t.id!=='tab-'+b.dataset.tab)});
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.();};
let quality=localStorage.getItem('freddy-quality')||'normal';$('quality').value=quality;function applyQuality(){renderer.shadowMap.enabled=quality==='rtx'||quality==='ultra';sun.intensity=quality==='rtx'||quality==='ultra'?1.5:1.05;hemi.intensity=quality==='basic'?.95:1.05;resize();} $('quality').onchange=()=>{quality=$('quality').value;localStorage.setItem('freddy-quality',quality);applyQuality();};
function resize(){const w=window.innerWidth,h=window.innerHeight;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,quality==='ultra'?1.5:quality==='basic'?.65:1));renderer.setSize(w,h);const aspect=w/h;const halfH=room?Math.max(6.5,10/aspect):(aspect<1?8:6.5);camera.left=-halfH*aspect;camera.right=halfH*aspect;camera.top=halfH;camera.bottom=-halfH;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);applyQuality();
function updateInventory(){
    document.querySelectorAll('[data-slot]').forEach(button=>{
        const item=Inventario.ITEMS[Number(button.dataset.slot)],owned=inventory.tiene(item.id);
        button.classList.toggle('unavailable',!owned);button.setAttribute('aria-disabled',String(!owned));
        button.setAttribute('aria-pressed',String(inventory.selected===item.id));
        button.title=owned?item.nombre:`${item.nombre} · aún no encontrado`;
    });
}
function selectItem(index){
    if(state!=='playing'||!inventory.seleccionar(index))return;
    if(pendingAttack?.kind==='pistola')energy=Math.min(100,energy+18);
    pendingAttack=null;equipTime=.4;avatar.playOnce('Cambiar');updateInventory();
}
document.querySelectorAll('[data-slot]').forEach(button=>button.addEventListener('click',()=>selectItem(Number(button.dataset.slot))));
function action(code,down,repeat=false){
    if(code==='Escape'&&down&&!repeat){if(state==='playing'||state==='title')pause();else if(state==='paused')resume();return;}
    if(state!=='playing')return;
    const slot=/^(?:Digit|Numpad)([1-4])$/.exec(code);
    if(slot){if(down&&!repeat)selectItem(Number(slot[1])-1);return;}
    keys[code]=down;if(!down||repeat)return;
    if(['ArrowDown','KeyS'].includes(code)&&!room&&secret&&!secret.completed&&grounded&&py<.1&&Math.abs(px-secret.x)<1.15){entrarSala();return;}
    if(['ArrowUp','KeyW','Space'].includes(code)&&room&&room.reward&&grounded&&Math.abs(px+107.2)<1.3){salirSala();return;}
    if(['ArrowUp','KeyW','Space'].includes(code)){
        if(grounded){vy=10.4;grounded=false;}
        // A short tap (including the mouse wheel) produces a brief impulse.
        if(inventory.tiene('jetpack')&&jetFuel>0)jetPulse=.12;
    }
    if(!['Attack','Dagger','KeyJ','KeyZ','KeyK','KeyX'].includes(code)||equipTime>0||pendingAttack)return;
    // The knife is always available as a secondary attack without changing slots.
    const selected=(code==='Dagger'||code==='KeyJ')?'navaja':inventory.selected;
    if(selected==='pistola'&&shotCooldown<=0&&energy>=18){
        energy-=18;shotCooldown=.35;avatar.playAttack('pistola');pendingAttack={kind:'pistola',delay:.12,dx:facing,dy:0,dir:facing};
    }else if((selected==='navaja'||selected==='espada')&&punchTime<=0){
        punchTime=selected==='espada'?.62:.45;avatar.playAttack(selected);
        pendingAttack={kind:selected,delay:selected==='espada'?.19:.12,dir:facing};
    }
}
function resolveAttack(){
    const attack=pendingAttack;pendingAttack=null;if(!attack)return;
    if(attack.kind==='pistola'){
        sonido.disparo();const [handX,handY]=avatar.handAnchor();
        const dx=attack.dx,dy=0;
        const x=px+attack.dir*handX+dx*.62,y=py+handY;
        const mesh=efectos.crearLaser(x,y,dx,dy);shots.push({mesh,x,y,dx,dy,dir:attack.dir,life:1.7});
    }else{
        const reach=attack.kind==='espada'?2.15:1.4,amount=attack.kind==='espada'?2:1;
        for(const e of enemies){const forward=(e.x-px)*attack.dir;if(e.alive&&!e.emerging&&forward>-.2&&forward<reach+(e.kind==='gorila'?.6:0)&&Math.abs((e.y+(e.kind==='gorila'?1.3:.7))-(py+.9))<1.5)hit(e,amount);}
    }
}
window.addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code))mouseTarget=null;action(e.code,true,e.repeat);});
window.addEventListener('keyup',e=>action(e.code,false));
window.addEventListener('blur',()=>{keys={};mouseTarget=null;touchDirection=0;if(state==='playing')pause();});
$('showControls').onclick=()=>{mouseControls=!mouseControls;$('showControls').setAttribute('aria-pressed',String(mouseControls));$('touch').hidden=state!=='playing'||!(coarsePointer.matches||mouseControls);};
coarsePointer.addEventListener?.('change',()=>{$('touch').hidden=state!=='playing'||!(coarsePointer.matches||mouseControls);});
document.querySelectorAll('[data-key]').forEach(b=>{
    const active=new Set();
    b.resetPress=()=>{active.clear();b.classList.remove('pressed');};
    b.addEventListener('pointerdown',e=>{if(state!=='playing')return;e.preventDefault();b.setPointerCapture(e.pointerId);if(active.size===0)action(b.dataset.key,true);active.add(e.pointerId);b.classList.add('pressed');});
    const release=e=>{if(!active.delete(e.pointerId))return;if(active.size===0){action(b.dataset.key,false);b.classList.remove('pressed');}};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,release);
});
const stick=$('moveStick'),knob=$('moveKnob');
function updateStick(e){
    const rect=stick.getBoundingClientRect(),radius=rect.width*.35;
    const dx=Math.max(-radius,Math.min(radius,e.clientX-(rect.left+rect.width/2)));
    knob.style.transform=`translate(calc(-50% + ${dx}px), -50%)`;
    touchDirection=Math.abs(dx)<radius*.18?0:Math.sign(dx);
    if(touchDirection)mouseTarget=null;
}
stick.addEventListener('pointerdown',e=>{if(state!=='playing'||stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);updateStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;touchDirection=0;knob.style.transform='translate(-50%, -50%)';});
// Right click selects a destination, leaving the left button free to fire.
// Keyboard and joystick input immediately cancel that destination.
renderer.domElement.addEventListener('pointerdown',e=>{
    if(state!=='playing')return;
    if(e.pointerType==='touch'||e.pointerType==='pen'){
        if(inventory.selected==='pistola'){e.preventDefault();action('Attack',true);action('Attack',false);}
        return;
    }
    if(e.pointerType!=='mouse')return;
    e.preventDefault();
    if(e.button===2){const rect=renderer.domElement.getBoundingClientRect();mouseTarget=camera.position.x+camera.left+(e.clientX-rect.left)/rect.width*(camera.right-camera.left);mouseTarget=room?Math.max(-108.5,Math.min(-91.5,mouseTarget)):Math.max(-7,Math.min(levelEnd+3,mouseTarget));}
    else if(e.button===0){action('Attack',true);action('Attack',false);}
    else if(e.button===1){action('KeyJ',true);action('KeyJ',false);}
});
renderer.domElement.addEventListener('wheel',e=>{
    if(state!=='playing')return;
    e.preventDefault();
    if(e.deltaY<0){action('ArrowUp',true);action('ArrowUp',false);}
},{passive:false});
renderer.domElement.addEventListener('contextmenu',e=>{if(state==='playing')e.preventDefault();});
function hit(e,amount=1,dir=facing){
    if(e.emerging)return;e.hp-=amount;
    if(e.hp<=0){e.alive=false;if(e.kind==='gorila')e.destroy();else{efectos.explotarAlien(e);sonido.medusa();if(!room&&!inventory.tiene('pistola'))objetos.spawn('pistola',e.x,e.y);}}
    else if(e.kind!=='gorila')e.x+=dir*.55;
}
function segmentHit(x0,y0,x1,y1,e){
    let start=0,end=1;
    const radius=e.kind==='gorila'?1.35:.7,height=e.kind==='gorila'?2.9:1.5;
    for(const [p,d,min,max] of [[x0,x1-x0,e.x-radius,e.x+radius],[y0,y1-y0,e.y-.1,e.y+height]]){
        if(Math.abs(d)<1e-9){if(p<min||p>max)return null;continue;}
        let a=(min-p)/d,b=(max-p)/d;if(a>b)[a,b]=[b,a];start=Math.max(start,a);end=Math.min(end,b);if(start>end)return null;
    }
    return start;
}
function damage(){if(invulnerable>0||state!=='playing')return;health--;invulnerable=1.5;if(health<=0){setState('dying');sonido.muerte();deathRemaining=1;player.visible=true;avatar.playOnce('Derrota');}else avatar.playOnce('Dano');}
function caerEnLava(){
    // Lava costs a life even during the invulnerability after an enemy hit.
    health=Math.max(0,health-1);invulnerable=1.5;vy=0;lavaRemaining=1.05;
    efectos.llamarada(px,-2.05);player.visible=false;setState('lava');sonido.lava();
    $('health').textContent='♥ '.repeat(health)+'♡ '.repeat(Math.max(0,3-health));
}
function terminarCaidaEnLava(){
    if(health<=0){setState('dead');sonido.muerte();return;}
    const previous=platforms.filter(p=>p.y===0&&p.a<px).sort((a,b)=>a.a-b.a).at(-1);
    px=previous?Math.max(2,previous.a+2,Math.min(px-2,previous.b-2)):2;
    py=2;vy=0;grounded=false;player.position.set(px,py,0);player.visible=true;avatar.reset();setState('playing');
}
function entrarSala(){
    const previousEnemies=enemies,previousRocks=rocks;
    for(const e of previousEnemies)if(e.g)e.g.visible=false;
    for(const rock of previousRocks)rock.mesh.visible=false;
    for(const shot of shots)efectos.quitarLaser(shot.mesh);shots=[];
    room={returnX:px,enemies:previousEnemies,rocks:previousRocks,reward:false};
    enemies=[];rocks=[];pendingAttack=null;mouseTarget=null;vy=0;py=0;px=-107.2;grounded=true;facing=1;invulnerable=1;
    for(const x of [-98,-94])enemies.push(new AlienClase1(scene,THREE,alienAtlas,x));
    player.position.set(px,py,0);camera.position.x=-100;levelVisual.setSecretRoom?.(true,false);resize();
    $('pickupNotice').textContent='CÁMARA OCULTA · DERROTA A LAS DOS MEDUSAS';$('pickupNotice').hidden=false;noticeTime=4;lastHint='';
}
function salirSala(){
    if(!room||!room.reward)return;
    for(const e of enemies)if(e.alive)e.destroy();
    for(const shot of shots)efectos.quitarLaser(shot.mesh);shots=[];
    for(const rock of rocks)quitarRoca(rock);
    efectos.clear();
    const saved=room;enemies=saved.enemies;rocks=saved.rocks;room=null;
    for(const e of enemies)if(e.g)e.g.visible=true;
    for(const rock of rocks)rock.mesh.visible=true;
    px=saved.returnX;py=0;vy=0;grounded=true;invulnerable=1.5;mouseTarget=null;pendingAttack=null;
    player.position.set(px,py,0);camera.position.x=px;levelVisual.setSecretRoom?.(false);resize();lastHint='';
}
function spawnEncounters(){
    // Trigger near the visible edge so the emergence and depth jump can be seen.
    const activationX=Math.max(px+8,camera.position.x+camera.right-1);
    for(const spawn of craterSpawns){
        if(spawn.spawned||spawn.x>activationX)continue;
        spawn.spawned=true;const e=new AlienClase1(scene,THREE,alienAtlas,spawn.x);e.salirDelCrater?.(gameTime);enemies.push(e);
    }
    for(const spawn of gorillaSpawns){
        if(spawn.spawned||spawn.x>activationX)continue;
        spawn.spawned=true;const platform=platforms.find(p=>p.y===0&&spawn.x>=p.a&&spawn.x<=p.b);
        if(platform)enemies.push(new GorilaMecatronico(scene,THREE,gorillaTexture,spawn.x,platform,gameTime));
    }
}
function crearRoca(data){
    const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(.38,0),new THREE.MeshStandardMaterial({color:0x513129,roughness:1}));
    mesh.position.set(data.x,data.y,.4);mesh.renderOrder=2;scene.add(mesh);rocks.push({...data,mesh,life:4});
}
function quitarRoca(rock){scene.remove(rock.mesh);rock.mesh.geometry.dispose();rock.mesh.material.dispose();}
function updateRocks(dt){
    for(let i=rocks.length-1;i>=0;i--){
        const rock=rocks[i];rock.vy-=14*dt;rock.x+=rock.vx*dt;rock.y+=rock.vy*dt;rock.life-=dt;
        rock.mesh.position.set(rock.x,rock.y,.4);rock.mesh.rotation.z+=dt*4;
        if(Math.abs(rock.x-px)<.65&&Math.abs(rock.y-(py+.9))<1){damage();rock.life=0;}
        if(rock.y<-.3&&platforms.some(p=>p.y===0&&rock.x>=p.a&&rock.x<=p.b))rock.life=0;
        if(rock.y< -4)rock.life=0;
        if(rock.life<=0){quitarRoca(rock);rocks.splice(i,1);}
    }
}
function comenzarEntrada(){
    // The approach is guaranteed to work even if the player passed over the pistol.
    if(!inventory.tiene('pistola'))inventory.obtener('pistola');inventory.seleccionar(1);updateInventory();
    facing=1;player.rotation.y=1.05;player.visible=true;cinematic={time:0,startX:px,aimed:false,fired:false,laser:null};
    setState('cinematic');avatar.playOnce('Cambiar');
}
function actualizarEntrada(dt){
    cinematic.time+=dt;const t=cinematic.time;
    if(t>=.7&&!cinematic.aimed){cinematic.aimed=true;avatar.playOnce('DispararV2');}
    if(t>=.87&&!cinematic.fired){
        cinematic.fired=true;sonido.disparo();
        cinematic.laser={mesh:efectos.crearLaser(px+1.1,py+1.44,1,0),x:px+1.1};
    }
    if(cinematic.laser){
        cinematic.laser.x+=15*dt;efectos.moverLaser(cinematic.laser.mesh,cinematic.laser.x,py+1.44,dt);
        if(cinematic.laser.x>=levelEnd){efectos.quitarLaser(cinematic.laser.mesh);cinematic.laser=null;}
    }
    salida.abrir(Math.max(0,Math.min(1,(t-1.05)/.9)));
    const walking=t>=2.1,progress=Math.max(0,Math.min(1,(t-2.1)/2.3));
    px=cinematic.startX+progress*2.7;player.position.set(px,py,0);
    const scale=1-progress*.23;player.scale.set(scale,scale,1);
    avatar.update(dt,{grounded:true,vy:0,crouch:false,moving:walking,weapon:'pistola'});
    if(t>=4.7)setState('won');
}
function update(dt){gameTime+=dt;equipTime=Math.max(0,equipTime-dt);if(pendingAttack){pendingAttack.delay-=dt;if(pendingAttack.delay<=0)resolveAttack();}if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)$('pickupNotice').hidden=true;}invulnerable=Math.max(0,invulnerable-dt);punchTime=Math.max(0,punchTime-dt);shotCooldown=Math.max(0,shotCooldown-dt);energy=Math.min(100,energy+12*dt);const keyboardDir=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0);let dir=keyboardDir||touchDirection;const crouch=!!(keys.ArrowDown||keys.KeyS);let distance=(crouch?2.1:5)*dt;if(!dir&&mouseTarget!==null){const delta=mouseTarget-px;if(Math.abs(delta)<.08)mouseTarget=null;else{dir=Math.sign(delta);distance=Math.min(distance,Math.abs(delta));}}moveDirection=dir;if(dir)facing=dir;px=room?Math.max(-108.5,Math.min(-91.5,px+dir*distance)):Math.max(-7,Math.min(levelEnd+3,px+dir*distance));const wasGrounded=grounded;const prevY=py;
const jetHeld=!!(keys.ArrowUp||keys.KeyW||keys.Space);jetBoosting=false;
let jetBurn=0;if(inventory.tiene('jetpack')){
    if(!grounded&&(jetHeld||jetPulse>0)&&jetFuel>0){jetBurn=Math.min(dt,jetFuel);jetFuel=Math.max(0,jetFuel-jetBurn);jetBoosting=jetBurn>0;}
    else if(grounded)jetFuel=Math.min(JET_CAPACITY,jetFuel+JET_RECHARGE*dt);
}
jetPulse=Math.max(0,jetPulse-dt);vy-=24*dt;vy+=JET_ACCELERATION*jetBurn;py+=vy*dt;grounded=false;for(const p of (room?roomPlatforms:platforms)){if(px>p.a-.25&&px<p.b+.25&&vy<=0&&prevY>=p.y-.03&&py<=p.y){py=p.y;vy=0;grounded=true;}}if(!wasGrounded&&grounded&&!avatar.lock)avatar.playOnce('Aterrizar');if(py< -2){caerEnLava();return;}
for(const id of (room?[]:objetos.update(gameTime,px,py))){const item=id==='jetpack'?Inventario.JETPACK:Inventario.ITEMS.find(i=>i.id===id);$('pickupNotice').textContent=id==='jetpack'?'JETPACK OBTENIDO · MANTÉN SALTO PARA IMPULSARTE':item.nombre.toUpperCase()+' OBTENIDA · '+(coarsePointer.matches?'TOCA SU CASILLA':'PULSA '+(Inventario.ITEMS.indexOf(item)+1));$('pickupNotice').hidden=false;noticeTime=3;updateInventory();}
player.position.set(px,py,0);player.rotation.y=facing<0?-1.05:1.05;player.visible=state==='dying'||invulnerable<=0||Math.floor(invulnerable*12)%2===0;
if(!room)spawnEncounters();
for(const e of enemies){
    if(!e.alive)continue;
    const thrown=e.kind==='gorila'?e.update(gameTime,dt,px,py):e.update(gameTime);
    if(thrown)crearRoca(thrown);
    if(!e.emerging&&Math.abs(e.x-px)<(e.kind==='gorila'?1.4:.8)&&Math.abs((e.y+(e.kind==='gorila'?1.3:.7))-(py+(crouch?.7:1)))<(e.kind==='gorila'?1.6:(crouch?.8:1.1)))damage();
}
updateRocks(dt);
for(let i=shots.length-1;i>=0;i--){
    const s=shots[i],oldX=s.x,oldY=s.y;s.x+=s.dx*15*dt;s.y+=s.dy*15*dt;s.life-=dt;
    let target=null,nearest=Infinity;for(const e of enemies){if(!e.alive||e.emerging)continue;const t=segmentHit(oldX,oldY,s.x,s.y,e);if(t!==null&&t<nearest){nearest=t;target=e;}}
    if(target){s.x=oldX+(s.x-oldX)*nearest;s.y=oldY+(s.y-oldY)*nearest;hit(target,1,s.dir);s.life=0;}
    efectos.moverLaser(s.mesh,s.x,s.y,dt);if(s.life<=0){efectos.quitarLaser(s.mesh);shots.splice(i,1);}
}
if(room){
    const cleared=enemies.every(e=>!e.alive);
    levelVisual.setSecretRoom?.(true,cleared,room.reward);
    if(cleared&&!room.reward&&Math.abs(px+100)<.8&&Math.abs(py)<1.5){room.reward=true;secret.completed=true;health++;$('pickupNotice').textContent='¡VIDA EXTRA! · VUELVE A LA ENTRADA Y PULSA SALTO';$('pickupNotice').hidden=false;noticeTime=5;levelVisual.setSecretRoom?.(true,true,true);}
}
if(!room&&state==='playing'&&px>=levelEnd-2&&grounded)comenzarEntrada();$('health').textContent='♥ '.repeat(health)+'♡ '.repeat(Math.max(0,3-health));$('energy').style.width=energy+'%';const hasJetpack=inventory.tiene('jetpack'),jetPercent=hasJetpack?Math.round(jetFuel/JET_CAPACITY*100):0;$('jetEnergy').style.width=jetPercent+'%';$('jetGauge').setAttribute('aria-valuenow',String(jetPercent));$('jetMeter').classList.toggle('unavailable',!hasJetpack);$('jetMeter').title=hasJetpack?'Energía del jetpack':'Encuentra el jetpack';$('progress').style.width=Math.max(0,Math.min(100,(room?room.returnX:px)/(levelEnd-2)*100))+'%';
const hint=room?(room.reward?'VUELVE A LA ENTRADA Y PULSA SALTO':enemies.some(e=>e.alive)?'DERROTA A LAS MEDUSAS':'RECOGE LA VIDA EXTRA'):secret&&!secret.completed&&Math.abs(px-secret.x)<2?'CRÁTER EXTRAÑO · PULSA ABAJO PARA ENTRAR':px<8?(coarsePointer.matches?'DESLIZA EL JOYSTICK  ·  MOVERSE':'A / D, ← / → O CLIC DERECHO  ·  MOVERSE'):px<18?(coarsePointer.matches?'PULSA ATACAR PARA USAR TU ARMA':'CLIC IZQUIERDO PARA USAR TU ARMA'):px<25?'SALTA SOBRE LA LAVA':px<34?(coarsePointer.matches?'SELECCIONA UN OBJETO Y PULSA ATACAR':'ESPACIO, ↑, W O RUEDA ARRIBA  ·  SALTAR'):px<45?'EL LÁSER SE RECARGA CON EL TIEMPO':px<55?'¡CUIDADO CON LAS MEDUSAS ALIENÍGENAS!':px<65?'USA LAS PLATAFORMAS PARA EVITAR EL PELIGRO':px>levelEnd-35?'LA NAVE ESTÁ CERCA':'AVANZA HASTA LA NAVE';if(hint!==lastHint){lastHint=hint;hintTimer=4;}hintTimer-=dt;$('hint').textContent=hint;$('hint').style.opacity=hintTimer>0?'1':'0';}
let last=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.04);last=now;if(state!=='paused'){visualTime+=dt;efectos.update(dt);}if(state==='playing'){update(dt);avatar.update(dt,{grounded,vy,crouch:!!(keys.ArrowDown||keys.KeyS),moving:moveDirection!==0,weapon:inventory.selected});}else if(state==='lava'){lavaRemaining-=dt;if(lavaRemaining<=0)terminarCaidaEnLava();}else if(state==='dying'){avatar.update(dt,{grounded:true,vy:0,crouch:false,moving:false,weapon:inventory.selected});deathRemaining-=dt;if(deathRemaining<=0)setState('dead');}else if(state==='cinematic'){actualizarEntrada(dt);}else if(state==='title'){avatar.update(dt,{grounded:true,vy:0,crouch:false,moving:false,weapon:inventory.selected});}avatar.orient(facing,player.rotation.y);
equipo.update(inventory,facing,player.rotation.y,jetBoosting,null,state==='paused'?0:dt);
renderer.domElement.style.cursor='';const targetX=room?-100:state==='title'?8:px;camera.position.x+=(targetX-camera.position.x)*Math.min(1,dt*3);camera.position.y=7;camera.position.z=20;camera.lookAt(camera.position.x,2.5,0);sun.position.x=camera.position.x-5;sun.target.position.x=camera.position.x;levelVisual.update(camera.position.x,visualTime);renderer.render(scene,camera);}Promise.all([
    avatar.load(Array.from({length:FREDDY_LAYERS_V2.atlasCount},(_,i)=>`/sprites/freddy-capas-v2-${i}.png`)),
    AlienClase1.load(THREE,'/sprites/alien-clase-1.png'),
    Nivel1Visual.load(THREE),
    Efectos.load(THREE),
    EquipoVisual.load(THREE),
    GorilaMecatronico.load(THREE,'/sprites/gorila-mecatronico.png'),
    SalidaNave.load(THREE)
]).then(([,atlas,textures,fire,equipmentTextures,gorillaAtlas,shipTexture]) => {
    efectos=new Efectos(scene,THREE,fire);alienAtlas=atlas;gorillaTexture=gorillaAtlas;salida=new SalidaNave(scene,THREE,shipTexture,levelEnd);equipo=new EquipoVisual(player,THREE,equipmentTextures,avatar);objetos=new ObjetosNivel(scene,THREE,equipmentTextures,inventory);levelVisual=new Nivel1Visual(scene,camera,THREE,textures,platforms);levelVisual.addBackgroundEnemies(atlas,AlienClase1);reset();setState('title');$('loading').hidden=true;requestAnimationFrame(frame);
}).catch(error => {
    console.error('No se pudo cargar el nivel:',error);
    $('loading').textContent='No se han podido cargar los recursos del nivel. Comprueba tu conexión y recarga.';
});
})();
