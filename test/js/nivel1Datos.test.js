const test=require('node:test');
const assert=require('node:assert/strict');
const level=require('../../pkg/web/static/js/nivel1Datos.js');
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
test('route targets three minutes and all lava gaps fit a normal running jump',()=>{
    const platforms=level.plataformas(),gaps=level.pozos(platforms);
    const runSeconds=(level.FINAL-4)/5+4.7;
    assert.ok(runSeconds>170&&runSeconds<185,`uninterrupted run is ${runSeconds}s`);
    assert.ok(gaps.length>15);assert.ok(gaps.every(([a,b])=>b-a<=4.2));
    assert.ok(platforms.some(p=>p.y===0&&p.a<level.FINAL&&p.b>level.FINAL+2));
});
test('random encounters differ between runs and always spawn safely on solid ground',()=>{
    const platforms=level.plataformas();
    const a=level.crateres(platforms,rng(1)),b=level.crateres(platforms,rng(2));
    const gorillas=level.gorilas(platforms,rng(3));
    assert.notDeepEqual(a,b);assert.ok(a.length>10);assert.ok(gorillas.length>=4);
    for(const x of [...a,...b,...gorillas])assert.ok(platforms.some(p=>p.y===0&&x>p.a+1&&x<p.b-1),`safe ground at ${x}`);
});
