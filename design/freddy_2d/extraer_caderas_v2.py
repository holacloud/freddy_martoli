"""Recover pelvis alignment from the editable layer animation timeline."""
import bpy,json,os
path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'capas_v2.json')
with open(path) as f:data=json.load(f)
scene=bpy.context.scene
hip=bpy.data.objects['Cadera']
data['hips']={}
for clip in data['clips']:
 marker=scene.timeline_markers.get(clip['name'])
 if not marker:raise RuntimeError('Falta el marcador '+clip['name'])
 values=[]
 for i in range(clip['frames']):
  scene.frame_set(marker.frame+i);bpy.context.view_layer.update();p=hip.matrix_world.translation
  values.append([round(p.x,4),round(p.y,4)])
 data['hips'][clip['name']]=values
with open(path,'w') as f:json.dump(data,f,separators=(',',':'))
print('CADERAS_CAPAS_OK',flush=True)
