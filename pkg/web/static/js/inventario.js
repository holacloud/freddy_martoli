/* Inventario del nivel: las posiciones son fijas y la navaja siempre existe. */
(function(global){
'use strict';
const ITEMS=[
    {id:'navaja',nombre:'Navaja',icono:'/equipo/navaja.svg'},
    {id:'pistola',nombre:'Pistola láser',icono:'/equipo/pistola.svg'},
    {id:'espada',nombre:'Espada láser',icono:'/equipo/espada.svg'}
];
const JETPACK={id:'jetpack',nombre:'Jetpack',icono:'/equipo/jetpack.svg'};
class Inventario {
    constructor(){this.reset();}
    reset(){this.owned=new Set(['navaja']);this.selected='navaja';}
    tiene(id){return this.owned.has(id);}
    obtener(id){if(![...ITEMS,JETPACK].some(item=>item.id===id)||this.tiene(id))return false;this.owned.add(id);return true;}
    seleccionar(index){const item=ITEMS[index];if(!item||!this.tiene(item.id)||this.selected===item.id)return false;this.selected=item.id;return true;}
}
Inventario.ITEMS=ITEMS;
Inventario.JETPACK=JETPACK;
global.Inventario=Inventario;
if(typeof module!=='undefined')module.exports=Inventario;
})(typeof window!=='undefined'?window:globalThis);
