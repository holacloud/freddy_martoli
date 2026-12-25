"""Animate the illustrated puppet in Blender and render twelve frames per clip."""
import bpy, math, os
from math import sin, cos, pi, radians
from mathutils import Vector
OUT=os.path.dirname(os.path.abspath(__file__))
scene=bpy.context.scene
objs={n:bpy.data.objects[n] for n in ['Freddy 2D','Cadera','Torso','Cabeza','Muslo cerca','Muslo lejos','Rodilla cerca','Rodilla lejos','Pie cerca','Pie lejos','Brazo cerca','Brazo lejos','Codo cerca','Codo lejos']}
root,pelvis,torso,head=(objs[n] for n in ['Freddy 2D','Cadera','Torso','Cabeza'])
clips=['Reposo','Caminar','Saltar','Caer','Aterrizar','Agacharse','Punetazo','Disparar','Dano','Derrota']
FRAMES=12
scene.render.fps=12
for marker in list(scene.timeline_markers):scene.timeline_markers.remove(marker)

def smooth(x):
 x=max(0,min(1,x));return x*x*(3-2*x)

def zero():
 root.location=(0,0,0);pelvis.location=(0,1,0);torso.location=(0,0,0)
 for o in objs.values():o.rotation_euler=(0,0,0)

def ground_feet():
 # Sole points are measured in the original illustration's ankle coordinates.
 # Lifting the whole puppet keeps the front and back legs attached to the pelvis.
 bpy.context.view_layer.update()
 points=[((x-160)*.00135,(1318-y)*.00135,0) for x,y in [(95,1510),(247,1510)]]
 floor=min((objs['Pie '+side].matrix_world @ Vector(p)).y for side in ('cerca','lejos') for p in points)
 root.location.y-=floor

def pose(name,p):
 zero();t=p*2*pi
 def rot(name,angle):objs[name].rotation_euler.z=radians(angle)
 if name=='Reposo':
  pelvis.location.y+=.006*sin(t);rot('Torso',.8*sin(t));rot('Cabeza',-1.6*sin(t-.3));rot('Brazo cerca',1.8*sin(t-.45));rot('Codo cerca',2*sin(t-.7))
 elif name=='Caminar':
  for side,phase in [('cerca',t),('lejos',t+pi)]:
   step=sin(phase);swing=max(0,-step)
   hip=22*step;knee=-27*(swing**1.5)
   rot('Muslo '+side,hip);rot('Rodilla '+side,knee)
   rot('Pie '+side,-.75*(hip+knee)+5*sin(phase-.6))
   rot('Brazo '+side,-18*sin(phase-.22));rot('Codo '+side,8+5*sin(phase-.75))
  # The pelvis, torso and head move as one articulated hierarchy.
  pelvis.location.y+=.012*(1-cos(2*t));rot('Torso',2.2*sin(t-.25));rot('Cabeza',-1.8*sin(t-.65))
 elif name=='Saltar':
  compression=smooth(p/.22)*(1-smooth((p-.22)/.30))
  extension=smooth((p-.20)/.38)
  rot('Muslo cerca',32*compression+20*extension);rot('Muslo lejos',28*compression-16*extension)
  rot('Rodilla cerca',-50*compression);rot('Rodilla lejos',-45*compression-25*extension)
  rot('Pie cerca',-8*extension);rot('Pie lejos',12*extension)
  rot('Brazo cerca',-12*compression+62*extension);rot('Brazo lejos',-8*compression+50*extension)
  rot('Codo cerca',-12*extension);rot('Torso',-9*compression+5*extension);rot('Cabeza',5*compression-3*extension)
  root.location.y=-.12*compression+.035*extension
 elif name=='Caer':
  root.location.y=.008*sin(t);rot('Brazo cerca',68+4*sin(t));rot('Brazo lejos',53+3*sin(t-.3));rot('Codo cerca',-12+3*sin(t-.4));rot('Muslo cerca',18+2*sin(t));rot('Muslo lejos',-20);rot('Rodilla lejos',-24);rot('Pie cerca',-10);rot('Pie lejos',12);rot('Torso',-5);rot('Cabeza',3*sin(t-.5))
 elif name=='Aterrizar':
  k=smooth(p/.28)*(1-smooth((p-.28)/.55));rot('Muslo cerca',37*k);rot('Muslo lejos',32*k);rot('Rodilla cerca',-58*k);rot('Rodilla lejos',-53*k);rot('Pie cerca',15*k);rot('Pie lejos',16*k);rot('Torso',-12*k);rot('Cabeza',8*k);rot('Brazo cerca',20*k);rot('Codo cerca',-10*k)
 elif name=='Agacharse':
  k=smooth(p/.75);rot('Muslo cerca',47*k);rot('Muslo lejos',43*k);rot('Rodilla cerca',-75*k);rot('Rodilla lejos',-69*k);rot('Pie cerca',23*k);rot('Pie lejos',21*k);rot('Torso',-15*k);rot('Cabeza',8*k);rot('Brazo cerca',16*k);rot('Codo cerca',-9*k)
 elif name=='Punetazo':
  anticipate=smooth(p/.16)*(1-smooth((p-.16)/.18));strike=smooth((p-.14)/.18)*(1-smooth((p-.55)/.4))
  rot('Brazo cerca',-20*anticipate+96*strike);rot('Codo cerca',-40*anticipate-8*strike);rot('Brazo lejos',35*strike);rot('Codo lejos',-28*strike);rot('Torso',10*anticipate-8*strike);rot('Cabeza',-5*anticipate+4*strike)
 elif name=='Disparar':
  aim=smooth(p/.2);recoil=smooth((p-.28)/.08)*(1-smooth((p-.36)/.3))
  rot('Brazo cerca',84*aim+8*recoil);rot('Codo cerca',-10*aim-7*recoil);rot('Torso',5*recoil);rot('Cabeza',-2*aim-3*recoil)
 elif name=='Dano':
  k=smooth(p/.17)*(1-smooth((p-.17)/.7));rot('Torso',15*k);rot('Cabeza',11*k);rot('Brazo cerca',23*k);rot('Codo cerca',-15*k);pelvis.location.x=-.055*k
 elif name=='Derrota':
  k=smooth(p/.75);root.location.y=-.2*k;root.location.x=.34*k;rot('Torso',65*k);rot('Cabeza',-15*k);rot('Muslo cerca',50*k);rot('Rodilla cerca',-80*k);rot('Muslo lejos',30*k);rot('Rodilla lejos',-55*k);rot('Pie cerca',25*k);rot('Pie lejos',15*k);rot('Brazo cerca',70*k);rot('Codo cerca',-15*k)
 if name in ('Reposo','Caminar','Aterrizar','Agacharse','Punetazo','Disparar','Dano'):
  ground_feet()

os.makedirs(os.path.join(OUT,'fotogramas'),exist_ok=True)
for idx,name in enumerate(clips):
 scene.timeline_markers.new(name,frame=idx*FRAMES+1)
 for i in range(FRAMES):
  frame=idx*FRAMES+i+1;scene.frame_set(frame);pose(name,i/FRAMES if name in ('Reposo','Caminar','Caer') else i/(FRAMES-1))
  for ob in objs.values():
   ob.keyframe_insert('rotation_euler',frame=frame)
   if ob in (root,pelvis,torso):ob.keyframe_insert('location',frame=frame)
scene.frame_start=1;scene.frame_end=len(clips)*FRAMES;scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-2d-animado.blend'))
for idx,name in enumerate(clips):
 for i in range(FRAMES):
  scene.frame_set(idx*FRAMES+i+1);scene.render.filepath=os.path.join(OUT,'fotogramas',f'{name.lower()}-{i:02}.png');bpy.ops.render.render(write_still=True)
 print('CLIP_TERMINADO',name,flush=True)
print('ANIMACION_2D_OK')
