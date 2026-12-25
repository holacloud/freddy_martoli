/* Trazado compartido por la física, el paisaje y los encuentros del nivel 1. */
(function(global){
'use strict';
// At the walking speed of 5 world units/s, the route and entry sequence
// take about three minutes before adding combat and mistakes.
const FINAL=870;
function plataformas(){
    const result=[{a:-8,b:19,y:0},{a:23,b:39,y:0},{a:43,b:60,y:0},{a:64,b:83,y:0},{a:87,b:112,y:0},
        {a:30,b:34,y:2.5},{a:52,b:56,y:2.5},{a:74,b:78,y:2.5}];
    let x=112,i=0;
    while(x<FINAL+14){
        const length=[37,43,33,40,36][i%5],end=Math.min(FINAL+14,x+length);
        result.push({a:x,b:end,y:0});
        if(end-x>24){const start=x+12+(i%3)*3;result.push({a:start,b:start+4+(i%2),y:2.5});}
        if(end>=FINAL+14)break;
        x=end+[3.7,4,3.8,4.1][i%4];i++;
    }
    return result;
}
function pozos(platforms){
    const ground=platforms.filter(p=>p.y===0).sort((a,b)=>a.a-b.a),gaps=[];
    for(let i=1;i<ground.length;i++)if(ground[i].a>ground[i-1].b+.01)gaps.push([ground[i-1].b,ground[i].a]);
    return gaps;
}
function crateres(platforms,random=Math.random){
    const ground=platforms.filter(p=>p.y===0),out=[];
    // Keep an early encounter, then vary both positions and which craters are active.
    for(let base=14;base<FINAL-18;base+=30){
        if(base>14&&random()<.17)continue;
        const wanted=base+(random()-.5)*5;
        const p=ground.find(p=>wanted>p.a+2&&wanted<p.b-2);
        if(p&&(!out.length||wanted-out[out.length-1]>9))out.push(wanted);
    }
    return out;
}
function craterSecreto(positions,platforms,random=Math.random){
    const candidates=positions.filter(x=>x>FINAL/2&&x<FINAL-35);
    if(candidates.length)return candidates[Math.min(candidates.length-1,Math.floor(random()*candidates.length))];
    const ground=platforms.filter(p=>p.y===0&&p.a>FINAL/2&&p.b<FINAL-20&&p.b-p.a>8);
    const p=ground[Math.min(ground.length-1,Math.floor(random()*ground.length))];
    return p?(p.a+p.b)/2:null;
}
function gorilas(platforms,random=Math.random){
    const ground=platforms.filter(p=>p.y===0),out=[];
    for(let base=112;base<FINAL-35;base+=170){
        const wanted=base+(random()-.5)*12;
        const p=ground.find(p=>wanted>p.a+5&&wanted<p.b-5);
        if(p)out.push(wanted);
        else {const next=ground.find(p=>p.a>wanted&&p.b-p.a>12);if(next)out.push(next.a+6);}
    }
    return out;
}
global.Nivel1Datos={FINAL,plataformas,pozos,crateres,craterSecreto,gorilas};
if(typeof module!=='undefined')module.exports=global.Nivel1Datos;
})(typeof window!=='undefined'?window:globalThis);
