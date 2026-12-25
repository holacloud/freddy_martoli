const test = require('node:test');
const assert = require('node:assert/strict');
const AlienClase1 = require('../../pkg/web/static/js/alienClase1.js');
class Texture {
    constructor(image={}) {
        this.image=image;
        this.repeat={set:(x,y)=>{this.rx=x;this.ry=y;}};
        this.offset={set:(x,y)=>{this.x=x;this.y=y;}};
    }
    clone(){return new Texture(this.image);}
    dispose(){this.disposed=true;}
}
class Mesh {
    constructor(geometry,material){this.geometry=geometry;this.material=material;this.scale={};this.position={set(){}};}
}
class Group {
    constructor(){this.position={set:(x,y,z)=>{this.xyz=[x,y,z];}};}
    add(mesh){this.mesh=mesh;}
}
const three={DoubleSide:'both',LinearFilter:'linear',sRGBEncoding:'srgb',
    TextureLoader:class {load(url,ok){ok(new Texture());}},
    MeshBasicMaterial:class {constructor(opts){Object.assign(this,opts);}dispose(){this.disposed=true;}},
    PlaneGeometry:class {dispose(){this.disposed=true;}},Mesh,Group};
function makeScene(){return {added:[],removed:[],add(o){this.added.push(o);},remove(o){this.removed.push(o);}};}

test('patrols on the ground, looks in its direction and animates each instance independently',async()=>{
    const atlas=await AlienClase1.load(three,'/sprites/alien-clase-1.png');
    const scene=makeScene(), a=new AlienClase1(scene,three,atlas,0),b=new AlienClase1(scene,three,atlas,2);
    assert.notEqual(a.texture,b.texture);assert.equal(a.texture.image,b.texture.image);
    assert.equal(a.texture.rx,1/4);assert.equal(a.texture.ry,1/3);
    a.update(.25);assert.equal(a.sprite.scale.x,1);assert.equal(a.y,0);assert.equal(a.g.xyz[1],0);
    assert.equal(a.texture.x,3/4);assert.equal(a.texture.y,1-1/3);
    const bFrame=b.texture.x;a.update(1);assert.equal(b.texture.x,bFrame);
    a.update(Math.PI/.8);assert.equal(a.sprite.scale.x,-1);
    assert.ok(a.x<=a.origin+1.1 && a.x>=a.origin-1.1);
    a.destroy();assert.deepEqual(scene.removed,[a.g]);assert.ok(a.texture.disposed && a.sprite.material.disposed && a.sprite.geometry.disposed);
});

test('emerges from its crater before becoming an active ground patrol',async()=>{
    const atlas=await AlienClase1.load(three,'/sprites/alien-clase-1.png');
    const a=new AlienClase1(makeScene(),three,atlas,10);a.salirDelCrater(5);a.update(5);
    assert.equal(a.emerging,true);assert.ok(a.g.xyz[1]<0);assert.ok(a.sprite.scale.y<1);
    a.update(6.2);assert.equal(a.emerging,false);assert.equal(a.g.xyz[1],0);assert.equal(a.sprite.scale.y,1);
});
