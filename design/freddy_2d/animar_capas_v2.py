"""Render independent legs and upper-body animation layers from Freddy's existing rig.

Run with -- --all-deform to rebuild every clip using the full-body rig.
Use -- --preview-all-deform to inspect a small selection in /tmp first.
"""
import bpy, math, os, json, sys
from math import sin, cos, pi, radians
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__))
preview_walk='--preview-walk' in sys.argv
preview_all='--preview-all-deform' in sys.argv
all_deform='--all-deform' in sys.argv or preview_all
deform_walk='--walk-deform' in sys.argv or preview_walk or all_deform
OUT=os.path.join('/tmp','freddy-all-deform-preview' if preview_all else 'freddy-walk-deform-preview') if (preview_walk or preview_all) else os.path.join(HERE,'fotogramas_capas_v2')
os.makedirs(OUT,exist_ok=True)
scene=bpy.context.scene
scene.cycles.samples=2
names=['Freddy 2D','Cadera','Torso','Cabeza','Muslo cerca','Muslo lejos','Rodilla cerca','Rodilla lejos','Pie cerca','Pie lejos','Brazo cerca','Brazo lejos','Codo cerca','Codo lejos']
objs={name:bpy.data.objects[name] for name in names}
root,pelvis,torso,head=(objs[n] for n in names[:4])
base=['Reposo','Caminar','Saltar','Caer','Aterrizar','Agacharse','Punetazo','Disparar','Dano','Derrota']
original={}
for j,name in enumerate(base):
 original[name]=[]
 for i in range(12):
  scene.frame_set(j*12+i+1)
  original[name].append({n:(tuple(o.location),tuple(o.rotation_euler)) for n,o in objs.items()})
for o in objs.values():
 if o.animation_data:o.animation_data_clear()
if deform_walk:
 sys.path.insert(0,HERE)
 import rig_mallas
 rig_mallas.build()
meshes=[o for o in bpy.data.objects if o.type=='MESH']
def is_lower(o):
 p=o.parent
 while p:
  if p.name.startswith(('Muslo ','Rodilla ','Pie ')):return True
  p=p.parent
 return False
lower=[o for o in meshes if is_lower(o)];upper=[o for o in meshes if not is_lower(o)]
def visibility(layer):
 for o in lower:o.hide_render=layer!='lower' or bool(o.get('deform_replaced',False))
 for o in upper:o.hide_render=layer!='upper' or bool(o.get('deform_replaced',False))
def smooth(x):
 x=max(0,min(1,x));return x*x*(3-2*x)
def pulse(x,a,b,c):
 return smooth((x-a)/(b-a))*(1-smooth((x-b)/(c-b))) if a<x<c else 0
def zero():
 root.location=(0,0,0);pelvis.location=(0,1,0);torso.location=(0,0,0)
 for o in objs.values():o.rotation_euler=(0,0,0)
def rot(name,angle):objs[name].rotation_euler.z=radians(angle)
def ground_feet():
 bpy.context.view_layer.update()
 points=[((x-160)*.00135,(1318-y)*.00135,0) for x,y in [(95,1510),(247,1510)]]
 floor=min((objs['Pie '+side].matrix_world @ Vector(p)).y for side in ('cerca','lejos') for p in points)
 root.location.y-=floor
def walk(p):
 if deform_walk:
  return walk_deformable(p)
 zero();t=p*2*pi
 for side,phase in [('cerca',t),('lejos',t+pi)]:
  stride=sin(phase);lifting=max(0,-stride)
  hip=25*stride;knee=-33*(lifting**1.45)
  rot('Muslo '+side,hip);rot('Rodilla '+side,knee)
  rot('Pie '+side,-.78*(hip+knee)+6*sin(phase-.65))
 pelvis.location.y+=.012*(1-cos(2*t))
 rot('Torso',2*sin(t-.25));rot('Cabeza',-1.6*sin(t-.65))
 ground_feet()
def walk_deformable(p):
 """Two-bone IK with a planted stance and an eased, lifted recovery.

 The stance coordinates are in the character's local space. The gameplay
 speed is independent, so they do not impose root motion on the level.
 """
 zero();t=p*2*pi
 pelvis.location.y=.945+.008*(1-cos(4*pi*p))
 root.location.y=-.06825
 upper_len=(1090-805)*.00135;lower_len=(1318-1090)*.00135
 for side,offset in [('cerca',0),('lejos',.5)]:
  phase=(p+offset)%1
  if phase<.55:
   x=.265-.53*phase/.55;lift=0;foot_angle=0
  else:
   swing=(phase-.55)/.45
   x=-.265+.53*smooth(swing);lift=.14*sin(pi*swing)
   foot_angle=7*sin(pi*swing)*sin(pi*(swing-.1))
  hip_y=pelvis.location.y+.02
  ankle_y=1.02-upper_len-lower_len+lift
  dx=x;dy=ankle_y-hip_y
  distance=max(.001,min(upper_len+lower_len-.0001,math.hypot(dx,dy)))
  cos_knee=max(-1,min(1,(distance*distance-upper_len**2-lower_len**2)/(2*upper_len*lower_len)))
  knee=-math.acos(cos_knee)
  hip=math.atan2(dx,-dy)-math.atan2(lower_len*sin(knee),upper_len+lower_len*cos(knee))
  rot('Muslo '+side,math.degrees(hip));rot('Rodilla '+side,math.degrees(knee))
  rot('Pie '+side,foot_angle-math.degrees(hip+knee))
 rot('Torso',2.2*sin(t-.45));rot('Cabeza',-1.6*sin(t-1.0))
def alert(weapon,p,moving):
 if moving:walk(p)
 else:
  zero();t=p*2*pi;pelvis.location.y+=.006*sin(t);rot('Torso',1.1*sin(t));rot('Cabeza',-1.6*sin(t-.3));ground_feet()
 t=p*2*pi
 # Relaxed carry with an easy counter-swing; attack poses raise the weapon.
 if weapon=='Pistola':near,elbow,far,far_elbow=24,-18,8,-12
 elif weapon=='Espada':near,elbow,far,far_elbow=34,-15,8,-12
 else:near,elbow,far,far_elbow=18,-12,8,-12
 sway=(9.0 if moving else 1.4)*sin(t-.25)
 rot('Brazo cerca',near+sway);rot('Codo cerca',elbow+(4 if moving else 2)*sin(t-.9))
 rot('Brazo lejos',far-(7 if moving else 1.2)*sin(t-.4));rot('Codo lejos',far_elbow+(4 if moving else 2)*sin(t-1.0))
def attack(weapon,variant,p):
 alert(weapon,0,False)
 if weapon=='Pistola':
  aim=smooth(p/.2)*(1-smooth((p-.75)/.25));kick=pulse(p,.25,.40,.77);settle=sin(pi*p)
  # Raise the elbow as the forearm folds: the muzzle keeps its direction,
  # while the arm reads as a flexible limb instead of a straight lever.
  rot('Brazo cerca',24+78*aim+(12 if variant==1 else 17)*kick)
  rot('Codo cerca',-18-12*aim-(10 if variant==1 else 15)*kick)
  rot('Brazo lejos',8+14*aim-7*kick);rot('Codo lejos',-12-8*aim+4*kick);rot('Torso',(-5 if variant==1 else -8)*kick)
  rot('Cabeza',3*kick);pelvis.location.x=-.03*kick;pelvis.location.y+=.003*settle
 elif weapon=='Navaja':
  wind=pulse(p,.00,.16,.34);strike=pulse(p,.17,.40,.83)
  if variant==1:
   rot('Brazo cerca',18-15*wind+100*strike);rot('Codo cerca',-12-45*wind-5*strike);rot('Torso',7*wind-5*strike)
  else:
   rot('Brazo cerca',18+70*wind+45*strike);rot('Codo cerca',-12-25*wind+15*strike);rot('Torso',-5*wind+7*strike)
  rot('Brazo lejos',8-12*wind+9*strike);rot('Codo lejos',-12-12*wind+8*strike)
  rot('Cabeza',-3*wind+2*strike)
 else:
  wind=pulse(p,.00,.18,.38);strike=pulse(p,.18,.42,.90)
  if variant==1:
   rot('Brazo cerca',34+115*wind+15*strike);rot('Codo cerca',-15-20*wind+10*strike);rot('Torso',-7*wind+10*strike)
  else:
   rot('Brazo cerca',34+20*wind+120*strike);rot('Codo cerca',-15-25*wind+10*strike);rot('Torso',7*wind-10*strike)
  rot('Brazo lejos',8-15*wind+12*strike);rot('Codo lejos',-12-10*wind+8*strike)
  rot('Cabeza',3*wind-4*strike)
 ground_feet()
def base_pose(name,i):
 for n,(location,rotation) in original[name][i].items():
  objs[n].location=location;objs[n].rotation_euler=rotation
def change_pose(i,n):
 zero();draw=sin(pi*i/(n-1));rot('Brazo cerca',-20*draw);rot('Codo cerca',-50*draw);rot('Brazo lejos',10*draw);rot('Codo lejos',-12*draw);rot('Torso',3*draw);rot('Cabeza',-3*draw);ground_feet()
def hand():
 bpy.context.view_layer.update();elbow=objs['Codo cerca'];p=elbow.matrix_world @ Vector((0,-.30,0))
 d=(elbow.matrix_world.to_3x3() @ Vector((0,-1,0))).normalized()
 return [round(p.x,4),round(p.y,4),round(math.atan2(d.y,d.x),4)]
# (name, count, duration, looping, render layer, generator)
clips=[('PiernasReposo',1,1,True,'lower',lambda i,n: (zero(),ground_feet())),
       ('PiernasCaminar',24,1,True,'lower',lambda i,n:walk(i/n))]
for name,duration,loop in [('Saltar',.667,False),('Caer',.833,True),('Aterrizar',.5,False),('Agacharse',.667,False),('Derrota',1,False)]:
 clips.append(('Piernas'+name,12,duration,loop,'lower',lambda i,n,name=name:base_pose(name,i)))
for weapon in ['Navaja','Pistola','Espada']:
 clips.append(('Alerta'+weapon,12,1.3,True,'upper',lambda i,n,weapon=weapon:alert(weapon,i/n,False)))
 clips.append(('Caminar'+weapon,24,1,True,'upper',lambda i,n,weapon=weapon:alert(weapon,i/n,True)))
 for variant in (1,2):
  duration={'Navaja':.45,'Pistola':.35,'Espada':.62}[weapon]
  clips.append((weapon+str(variant),16,duration,False,'upper',lambda i,n,weapon=weapon,variant=variant:attack(weapon,variant,i/(n-1))))
if deform_walk:
 for name,duration,loop in [('Saltar',.667,False),('Caer',.833,True),('Agacharse',.667,False)]:
  clips.append((name,12,duration,loop,'upper',lambda i,n,name=name:base_pose(name,i)))
clips.append(('Cambiar',12,.4,False,'upper',change_pose))
for name,duration in [('Dano',.667),('Derrota',1)]:
 clips.append((name,12,duration,False,'upper',lambda i,n,name=name:base_pose(name,i)))
preview='--preview' in sys.argv or preview_walk or preview_all
partial='--weapons' in sys.argv or (deform_walk and not all_deform)
selected={'PiernasCaminar':[0,6,12,18], 'AlertaNavaja':[0], 'AlertaPistola':[0], 'AlertaEspada':[0], 'CaminarPistola':[0,6,12,18], 'Pistola1':[0,6,10], 'Navaja2':[0,6,10], 'Espada1':[0,6,10], 'Espada2':[0,6,10]}
if preview_walk:selected={name:list(range(0,24,3)) for name in ('PiernasCaminar','CaminarNavaja','CaminarPistola','CaminarEspada')}
if preview_all:selected={
 'PiernasReposo':[0], 'PiernasSaltar':[0,6,11], 'PiernasAgacharse':[0,6,11], 'PiernasDerrota':[0,6,11],
 'AlertaNavaja':[0,6], 'AlertaPistola':[0,6], 'AlertaEspada':[0,6],
 'Pistola1':[0,4,8,12,15], 'Navaja1':[0,4,8,12,15], 'Espada1':[0,4,8,12,15],
 'Saltar':[0,6,11], 'Caer':[0,6,11], 'Agacharse':[0,6,11],
 'Cambiar':[0,4,8,11], 'Dano':[0,6,11], 'Derrota':[0,6,11]}
if partial:
 with open(os.path.join(HERE,'capas_v2.json')) as f:previous=json.load(f)
 manifest=previous['clips'];anchors=previous['anchors'];hips=previous['hips']
else:manifest=[];anchors={};hips={}
for name,count,duration,loop,layer,make in clips:
 if preview and name not in selected:continue
 if deform_walk and not all_deform and name not in ('PiernasCaminar','CaminarNavaja','CaminarPistola','CaminarEspada'):continue
 if partial and not deform_walk and not any(weapon in name for weapon in ('Navaja','Pistola','Espada')):continue
 visibility(layer);anchors[name]=[];hips[name]=[]
 for i in (selected[name] if preview else range(count)):
  make(i,count)
  bpy.context.view_layer.update();hip=pelvis.matrix_world.translation;hips[name].append([round(hip.x,4),round(hip.y,4)])
  if deform_walk and name=='PiernasCaminar':
   for side,offset in [('cerca',0),('lejos',.5)]:
    if (i/count+offset)%1 < .55:
     sole=min((objs['Pie '+side].matrix_world @ Vector(((x-160)*.00135,(1318-1510)*.00135,0))).y for x in (95,247))
     if abs(sole)>.003:raise ValueError(f'El pie de apoyo se separa del suelo: {side}, {i}, {sole:.4f}')
  if layer=='upper':anchors[name].append(hand())
  scene.render.filepath=os.path.join(OUT,f'{name}-{i:02}.png')
  bpy.ops.render.render(write_still=True)
 print('CLIP_TERMINADO',name,flush=True)
 if not partial:manifest.append({'name':name,'frames':count,'duration':duration,'loop':loop,'layer':layer})
if not preview:
 with open(os.path.join(HERE,'capas_v2.json'),'w') as f:json.dump({'clips':manifest,'anchors':anchors,'hips':hips},f,separators=(',',':'))
 # Store the sampled poses as editable keyframes in a separate Blender file.
 for marker in list(scene.timeline_markers):scene.timeline_markers.remove(marker)
 frame=1
 for name,count,duration,loop,layer,make in clips:
  scene.timeline_markers.new(name,frame=frame)
  for i in range(count):
   scene.frame_set(frame);make(i,count)
   for ob in objs.values():
    ob.keyframe_insert('rotation_euler',frame=frame)
    if ob in (root,pelvis,torso):ob.keyframe_insert('location',frame=frame)
   frame+=1
 for ob in meshes:ob.hide_render=bool(ob.get('deform_replaced',False))
 scene.frame_start=1;scene.frame_end=frame-1;scene.frame_set(1)
 bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,'freddy-2d-deformable.blend' if deform_walk else 'freddy-2d-capas-v2.blend'))
print('ANIMACIONES_CAPAS_OK',flush=True)
if deform_walk and bpy.app.background:
 sys.stdout.flush();sys.stderr.flush();os._exit(0)
