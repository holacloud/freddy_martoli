"""Validate the editable full-body rig and foot contact in Blender."""
import bpy,sys,os,json,math
from mathutils import Vector
scene=bpy.context.scene
rigs=[bpy.data.objects.get(f'Rig {limb} {side}') for limb in ('pierna','brazo') for side in ('cerca','lejos')]
meshes=[bpy.data.objects.get(f'Piel {limb} {side}') for limb in ('pierna','brazo') for side in ('cerca','lejos')]
rigs.append(bpy.data.objects.get('Rig torso'));meshes.append(bpy.data.objects.get('Piel torso'))
assert all(rigs) and all(meshes)
for rig,mesh in zip(rigs,meshes):
 assert len(rig.data.bones)==2
 assert any(m.type=='ARMATURE' and m.object==rig for m in mesh.modifiers)
 assert rig.animation_data and rig.animation_data.drivers
spine=bpy.data.objects.get('Anclaje columna');assert spine
for name in ('Cabeza','Brazo cerca','Brazo lejos'):assert bpy.data.objects[name].parent==spine
scene.frame_set(scene.timeline_markers['Pistola1'].frame+8);bpy.context.view_layer.update()
elbow=bpy.data.objects['Codo cerca'].rotation_euler.z
pose=bpy.data.objects['Rig brazo cerca'].pose.bones['Inferior'].rotation_euler.z
assert abs(elbow)>.2 and abs(elbow-pose)<.001,('codo',elbow,pose)
def evaluated_vertices(name,frame):
 scene.frame_set(frame);bpy.context.view_layer.update()
 obj=bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=obj.to_mesh()
 result=[vertex.co.copy() for vertex in mesh.vertices];obj.to_mesh_clear();return result
shot=scene.timeline_markers['Pistola1'].frame
for name in ('Piel brazo cerca','Piel torso'):
 rest=evaluated_vertices(name,shot);action=evaluated_vertices(name,shot+8)
 assert max((a-b).length for a,b in zip(rest,action))>.001,(name,'malla sin deformar')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'capas_v2.json')) as f:data=json.load(f)
for clip in data['clips']:
 if clip['layer']!='upper':continue
 name=clip['name'];count=clip['frames'];start=scene.timeline_markers[name].frame
 assert len(data['anchors'][name])==count and len(data['hips'][name])==count
 for i in {0,count//2,count-1}:
  scene.frame_set(start+i);bpy.context.view_layer.update();hand=bpy.data.objects['Codo cerca']
  pos=hand.matrix_world @ Vector((0,-.30,0));direction=(hand.matrix_world.to_3x3() @ Vector((0,-1,0))).normalized()
  actual=(pos.x,pos.y,math.atan2(direction.y,direction.x));expected=data['anchors'][name][i]
  assert all(abs(a-b)<.002 for a,b in zip(actual,expected)),(name,i,actual,expected)
start=scene.timeline_markers['PiernasCaminar'].frame
for i in range(24):
 scene.frame_set(start+i);bpy.context.view_layer.update()
 for side,offset in [('cerca',0),('lejos',.5)]:
  if (i/24+offset)%1 < .55:
   foot=bpy.data.objects['Pie '+side]
   sole=min((foot.matrix_world @ Vector(((x-160)*.00135,(1318-1510)*.00135,0))).y for x in (95,247))
   assert abs(sole)<.003,(i,side,sole)
print('RIG_OK: 5 mallas, 10 huesos, columna, brazos y apoyo de pies en 24 fotogramas',flush=True)
if bpy.app.background:
 sys.stdout.flush();sys.stderr.flush();os._exit(0)
