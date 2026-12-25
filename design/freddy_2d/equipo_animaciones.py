"""Render additional weapon poses and export matching hand anchors from the 2D rig."""
import bpy, math, os, json
from mathutils import Vector
from math import sin, pi, radians
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(HERE,'fotogramas_equipo')
os.makedirs(OUT,exist_ok=True)
scene=bpy.context.scene
objs={n:bpy.data.objects[n] for n in ['Freddy 2D','Cadera','Torso','Cabeza','Brazo cerca','Brazo lejos','Codo cerca','Codo lejos','Muslo cerca','Muslo lejos','Rodilla cerca','Rodilla lejos','Pie cerca','Pie lejos']}
base=['Reposo','Caminar','Saltar','Caer','Aterrizar','Agacharse','Punetazo','Disparar','Dano','Derrota']
new=['Cambiar','DispararV2','Navaja','Espada']
anchors={}
def hand():
 bpy.context.view_layer.update()
 elbow=objs['Codo cerca'];p=elbow.matrix_world @ Vector((0,-.30,0))
 d=(elbow.matrix_world.to_3x3() @ Vector((0,-1,0))).normalized()
 return [round(p.x,4),round(p.y,4),round(math.atan2(d.y,d.x),4)]
for j,name in enumerate(base):
 anchors[name]=[]
 for i in range(12):
  scene.frame_set(j*12+i+1);anchors[name].append(hand())
def smooth(x):
 x=max(0,min(1,x));return x*x*(3-2*x)
def pose(name,p):
 scene.frame_set(1)
 def rot(key,a):objs[key].rotation_euler.z=radians(a)
 if name=='Cambiar':
  draw=sin(pi*p);rot('Brazo cerca',-20*draw);rot('Codo cerca',-50*draw);rot('Torso',3*draw);rot('Cabeza',-3*draw)
 elif name=='DispararV2':
  aim=smooth(p/.22);recoil=sin(pi*max(0,min(1,(p-.27)/.32))) if .27<p<.59 else 0
  recover=1-smooth((p-.76)/.24);aim*=recover
  rot('Brazo cerca',82*aim+5*recoil);rot('Codo cerca',-5*aim-7*recoil);rot('Brazo lejos',12*aim);rot('Torso',3*recoil);rot('Cabeza',-2*aim)
 elif name=='Navaja':
  wind=smooth(p/.22)*(1-smooth((p-.22)/.17));strike=smooth((p-.18)/.19)*(1-smooth((p-.57)/.43))
  rot('Brazo cerca',-32*wind+78*strike);rot('Codo cerca',-42*wind-18*strike);rot('Torso',6*wind-6*strike);rot('Cabeza',-3*wind+2*strike)
 elif name=='Espada':
  wind=smooth(p/.25)*(1-smooth((p-.25)/.17));strike=smooth((p-.22)/.22)*(1-smooth((p-.62)/.38))
  rot('Brazo cerca',-55*wind+112*strike);rot('Codo cerca',-35*wind-30*strike);rot('Torso',9*wind-10*strike);rot('Cabeza',-4*wind+5*strike)
# Bake poses into the rig first: Blender evaluates animation again during render.
for j,name in enumerate(new):
 for i in range(12):
  frame=121+j*12+i;pose(name,i/11)
  for ob in objs.values():
   ob.keyframe_insert('rotation_euler',frame=frame)
   if ob.name in ('Freddy 2D','Cadera','Torso'):ob.keyframe_insert('location',frame=frame)
scene.frame_end=120+len(new)*12
for j,name in enumerate(new):
 anchors[name]=[]
 for i in range(12):
  scene.frame_set(121+j*12+i);anchors[name].append(hand())
  scene.render.filepath=os.path.join(OUT,f'{name.lower()}-{i:02}.png');bpy.ops.render.render(write_still=True)
 print('POSES_COMPLETADAS',name,flush=True)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,'freddy-2d-equipo.blend'))
path=os.path.join(HERE,'anclajes_equipo.json')
with open(path,'w') as f:json.dump(anchors,f,separators=(',',':'))
print('ANIMACIONES_EQUIPO_OK',flush=True)
