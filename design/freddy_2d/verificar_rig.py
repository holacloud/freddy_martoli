"""Validate the editable walking rig and foot contact in Blender."""
import bpy,sys,os
from mathutils import Vector
scene=bpy.context.scene
rigs=[bpy.data.objects.get(f'Rig {limb} {side}') for limb in ('pierna','brazo') for side in ('cerca','lejos')]
meshes=[bpy.data.objects.get(f'Piel {limb} {side}') for limb in ('pierna','brazo') for side in ('cerca','lejos')]
assert all(rigs) and all(meshes)
for rig,mesh in zip(rigs,meshes):
 assert len(rig.data.bones)==2
 assert any(m.type=='ARMATURE' and m.object==rig for m in mesh.modifiers)
 assert rig.animation_data and rig.animation_data.drivers
start=scene.timeline_markers['PiernasCaminar'].frame
for i in range(24):
 scene.frame_set(start+i);bpy.context.view_layer.update()
 for side,offset in [('cerca',0),('lejos',.5)]:
  if (i/24+offset)%1 < .55:
   foot=bpy.data.objects['Pie '+side]
   sole=min((foot.matrix_world @ Vector(((x-160)*.00135,(1318-1510)*.00135,0))).y for x in (95,247))
   assert abs(sole)<.003,(i,side,sole)
print('RIG_OK: 4 mallas, 8 huesos, controladores y apoyo de pies en 24 fotogramas',flush=True)
if bpy.app.background:
 sys.stdout.flush();sys.stderr.flush();os._exit(0)
