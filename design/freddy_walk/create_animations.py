"""Add reusable, separate animation clips to the detailed Freddy model."""
import bpy, os, math
from mathutils import Vector

OUT = os.path.dirname(os.path.abspath(__file__))
scene = bpy.context.scene
names = ['Freddy','Torso','Cabeza','Brazo.L','Brazo.R','Antebrazo.L','Antebrazo.R','Muslo.L','Muslo.R','Pierna.L','Pierna.R']
actors = {n:bpy.data.objects[n] for n in names}
root = actors['Freddy']
# Preserve every original object, material and existing walk track.
for ob in actors.values():
    if ob.animation_data:
        for track in ob.animation_data.nla_tracks: track.mute=True

# Angles are degrees around local X, with a second value around Y when needed.
# Poses are animation keyframes; the model's existing object hierarchy is unchanged.
def pose(**kw): return kw
N = pose()
clips = [
 ('Reposo',24,True,[
  (1,N),(7,pose(torso=(0,0,1.5),head=(0,0,-1), brazoL=(-2,0,-2),brazoR=(2,0,2))),
  (13,pose(torso=(0,0,0),head=(0,0,0))),
  (19,pose(torso=(0,0,-1.5),head=(0,0,1),brazoL=(2,0,-2),brazoR=(-2,0,2))),(25,N)]),
 ('Saltar',16,False,[
  (1,N),(4,pose(rootz=-.14,torso=(8,0,0),musloL=(-18,0,0),musloR=(-18,0,0),piernaL=(38,0,0),piernaR=(38,0,0),brazoL=(15,0,-5),brazoR=(15,0,5))),
  (9,pose(rootz=.06,torso=(-7,0,0),brazoL=(-70,0,-12),brazoR=(-70,0,12),anteL=(-10,0,0),anteR=(-10,0,0),musloL=(15,0,0),musloR=(-15,0,0),piernaL=(8,0,0),piernaR=(25,0,0))),
  (17,pose(rootz=.14,torso=(-5,0,0),brazoL=(-45,0,-10),brazoR=(-45,0,10),musloL=(20,0,0),musloR=(-15,0,0),piernaL=(8,0,0),piernaR=(30,0,0)))]),
 ('Caer',20,True,[
  (1,pose(rootz=.1,torso=(8,0,0),brazoL=(-30,0,-28),brazoR=(-30,0,28),musloL=(-12,0,0),musloR=(14,0,0),piernaL=(25,0,0),piernaR=(8,0,0))),
  (11,pose(rootz=.08,torso=(11,0,0),brazoL=(-25,0,-32),brazoR=(-25,0,32),musloL=(-8,0,0),musloR=(18,0,0),piernaL=(30,0,0),piernaR=(10,0,0))),
  (21,pose(rootz=.1,torso=(8,0,0),brazoL=(-30,0,-28),brazoR=(-30,0,28),musloL=(-12,0,0),musloR=(14,0,0),piernaL=(25,0,0),piernaR=(8,0,0)))]),
 ('Aterrizar',12,False,[
  (1,pose(rootz=.08,torso=(8,0,0),brazoL=(-25,0,-25),brazoR=(-25,0,25),musloL=(-12,0,0),musloR=(14,0,0),piernaL=(25,0,0),piernaR=(8,0,0))),
  (5,pose(rootz=-.18,torso=(18,0,0),brazoL=(20,0,-8),brazoR=(20,0,8),musloL=(-30,0,0),musloR=(-30,0,0),piernaL=(60,0,0),piernaR=(60,0,0))),
  (13,N)]),
 ('Agacharse',16,False,[
  (1,N),(9,pose(rootz=-.23,torso=(17,0,0),head=(-12,0,0),brazoL=(-15,0,-8),brazoR=(-15,0,8),anteL=(-30,0,0),anteR=(-30,0,0),musloL=(-40,0,0),musloR=(-40,0,0),piernaL=(80,0,0),piernaR=(80,0,0))),
  (17,pose(rootz=-.23,torso=(17,0,0),head=(-12,0,0),brazoL=(-15,0,-8),brazoR=(-15,0,8),anteL=(-30,0,0),anteR=(-30,0,0),musloL=(-40,0,0),musloR=(-40,0,0),piernaL=(80,0,0),piernaR=(80,0,0)))]),
 ('Punetazo',16,False,[
  (1,N),(5,pose(torso=(0,-8,0),brazoR=(30,0,15),anteR=(-85,0,0),brazoL=(-20,0,-10),anteL=(-40,0,0))),
  (9,pose(torso=(8,12,0),head=(-3,-5,0),brazoR=(-90,0,8),anteR=(-5,0,0),brazoL=(-25,0,-8),anteL=(-45,0,0))),
  (13,pose(torso=(3,4,0),brazoR=(-60,0,8),anteR=(-40,0,0))),(17,N)]),
 ('Disparar',14,False,[
  (1,pose(brazoR=(-70,0,6),anteR=(-12,0,0),head=(0,0,-3))),
  (4,pose(torso=(-3,0,0),brazoR=(-84,0,6),anteR=(-5,0,0),head=(2,0,-3))),
  (7,pose(torso=(2,0,0),brazoR=(-72,0,6),anteR=(-18,0,0),head=(-2,0,-3))),
  (15,pose(brazoR=(-70,0,6),anteR=(-12,0,0),head=(0,0,-3)))]),
 ('Dano',16,False,[
  (1,N),(5,pose(torso=(-20,0,0),head=(18,0,0),brazoL=(25,0,-24),brazoR=(25,0,24),anteL=(-45,0,0),anteR=(-45,0,0),musloL=(8,0,0))),
  (10,pose(torso=(7,0,0),head=(-6,0,0),brazoL=(-15,0,-8),brazoR=(-15,0,8))),(17,N)]),
 ('Derrota',24,False,[
  (1,N),(8,pose(torso=(-25,0,0),head=(20,0,0),brazoL=(-20,0,-20),brazoR=(-20,0,20),musloL=(-15,0,0),piernaL=(35,0,0))),
  (17,pose(rooty=.65,rootrot=(78,0,0),torso=(5,0,0),head=(-8,0,0),brazoL=(-60,0,-30),brazoR=(-60,0,30),anteL=(-25,0,0),anteR=(-25,0,0),musloL=(-12,0,0),musloR=(12,0,0),piernaL=(18,0,0))),
  (25,pose(rooty=.85,rootrot=(88,0,0),torso=(0,0,0),head=(-5,0,0),brazoL=(-55,0,-38),brazoR=(-55,0,38),anteL=(-18,0,0),anteR=(-18,0,0),musloL=(-10,0,0),musloR=(10,0,0),piernaL=(15,0,0)))])
]
short={'torso':'Torso','head':'Cabeza','brazoL':'Brazo.L','brazoR':'Brazo.R','anteL':'Antebrazo.L','anteR':'Antebrazo.R','musloL':'Muslo.L','musloR':'Muslo.R','piernaL':'Pierna.L','piernaR':'Pierna.R'}
rest_locs={'Freddy':(0,0,-.0754),'Torso':(0,0,1.14)}
boots=[o for o in scene.objects if o.name.startswith(('Bota.','Puntera.','Suela.'))]
body=[]
for ob in scene.objects:
 p=ob
 while p and p != root:p=p.parent
 if p==root and ob.type=='MESH':body.append(ob)

def apply_pose(values, floor_contact=False, grounded_body=False):
 for name,ob in actors.items():
  ob.rotation_mode='XYZ';ob.rotation_euler=(0,0,0)
  if name in rest_locs:ob.location=rest_locs[name]
 for k,n in short.items():
  if k in values:actors[n].rotation_euler=tuple(math.radians(v) for v in values[k])
 if 'rootrot' in values:root.rotation_euler=tuple(math.radians(v) for v in values['rootrot'])
 root.location.z += values.get('rootz',0)
 root.location.y += values.get('rooty',0)
 bpy.context.view_layer.update()
 if floor_contact or grounded_body:
  objs=body if grounded_body else boots
  lowest=min((ob.matrix_world @ Vector(v)).z for ob in objs for v in ob.bound_box)
  root.location.z -= lowest
  bpy.context.view_layer.update()

def key_all(frame):
 for name,ob in actors.items():
  ob.keyframe_insert('rotation_euler',frame=frame,group=name)
  if name in rest_locs:ob.keyframe_insert('location',frame=frame,group=name)

ranges=[]; start=35
for clip,length,loop,poses in clips:
 # Name matching NLA tracks lets the glTF exporter combine these object actions into one clip.
 for ob in actors.values():
  if ob.animation_data:ob.animation_data.action=None
 for local,values in poses:
  frame=start+local-1
  scene.frame_set(frame)
  grounded=clip in ('Reposo','Punetazo','Disparar','Dano') or (clip=='Saltar' and local==1) or (clip=='Aterrizar' and local==13)
  apply_pose(values,floor_contact=grounded,grounded_body=(clip=='Derrota' and local>=17))
  key_all(frame)
 for name,ob in actors.items():
  act=ob.animation_data.action;act.name=f'{clip}_{name}'
  track=ob.animation_data.nla_tracks.new();track.name=clip
  track.strips.new(clip,start,act)
  ob.animation_data.action=None;track.mute=True
 ranges.append((clip,start,start+length,loop))
 start+=length+12
# Only one clip plays at a time because their strips occupy distinct frame ranges.
for ob in actors.values():
 for track in ob.animation_data.nla_tracks:
  track.mute=False
  for strip in track.strips: strip.extrapolation='NOTHING'
scene.frame_start=1;scene.frame_end=start-12
for marker in list(scene.timeline_markers):scene.timeline_markers.remove(marker)
scene.timeline_markers.new('Caminar',frame=1)
for clip,first,last,loop in ranges:scene.timeline_markers.new(clip,frame=first)
scene.frame_set(1)
# Exclude lights, camera and the preview floor from the GLB.
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
 p=ob
 while p and p!=root:p=p.parent
 if p==root:ob.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'freddy-animaciones.glb'),export_format='GLB',use_selection=True,export_animations=True,export_apply=True,export_animation_mode='NLA_TRACKS',export_frame_range=False,export_anim_slide_to_zero=True,export_optimize_animation_keep_anim_object=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-animaciones.blend'))
with open(os.path.join(OUT,'animaciones.txt'),'w') as f:
 f.write('Freddy Martoli — clips de animación\n\nEn Blender usa los marcadores de la línea de tiempo para localizar cada clip.\nCaminar: fotogramas 1–25 (bucle de 1 segundo).\n')
 for clip,first,last,loop in ranges:f.write(f'{clip}: fotogramas {first}–{last} ({"bucle" if loop else "una vez"}).\n')
 f.write('\nSaltar y Caer son poses en el sitio: la física del juego debe controlar la altura y el desplazamiento. Disparar anima el brazo; todavía no incluye una pistola modelada.\n')
print('ANIMACIONES_OK',ranges)
