"""Rig a single-eyed jellyfish cutout, then render the twelve-frame patrol cycle."""
import bpy, math, os
from math import sin, cos, pi

OUT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=4
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_x=256;scene.render.resolution_y=256;scene.render.resolution_percentage=100
scene.render.fps=12;scene.view_settings.view_transform='Standard'
image=bpy.data.images.load(os.path.join(OUT,'medusa-piezas.png'));image.pack()
w,h=image.size
mat=bpy.data.materials.new('Ilustración medusa');mat.use_nodes=True
nodes=mat.node_tree.nodes;nodes.clear();links=mat.node_tree.links
out=nodes.new('ShaderNodeOutputMaterial');mix=nodes.new('ShaderNodeMixShader');trans=nodes.new('ShaderNodeBsdfTransparent');em=nodes.new('ShaderNodeEmission');tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.interpolation='Linear';tex.extension='CLIP'
links.new(tex.outputs['Color'],em.inputs['Color']);links.new(tex.outputs['Alpha'],mix.inputs[0]);links.new(trans.outputs[0],mix.inputs[1]);links.new(em.outputs[0],mix.inputs[2]);links.new(mix.outputs[0],out.inputs['Surface'])

def pivot(name,xyz,parent=None):
 ob=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.location=xyz;return ob

def piece(name,rect,px,scale,parent,depth,segments=1):
 x1,y1,x2,y2=rect;cx,cy=px
 verts=[]
 for i in range(segments+1):
  y=y1+(y2-y1)*i/segments
  verts.extend([((x1-cx)*scale,(cy-y)*scale,depth),((x2-cx)*scale,(cy-y)*scale,depth)])
 faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(segments)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();uv=mesh.uv_layers.new(name='UVMap')
 for polygon in mesh.polygons:
  for li in polygon.loop_indices:
   v=mesh.vertices[mesh.loops[li].vertex_index].co
   uv.data[li].uv=((v.x/scale+cx)/w,1-(cy-v.y/scale)/h)
 ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(mat)
 if segments>1:
  ob.shape_key_add(name='Reposo')
  for sign,namekey in [(-1,'Izquierda'),(1,'Derecha')]:
   key=ob.shape_key_add(name=namekey)
   for i in range(segments+1):
    t=i/segments; shift=sign*.095*sin(t*pi*.8)*t
    for col in (0,1):key.data[2*i+col].co.x+=shift
 return ob

root=pivot('Medusa clase 1',(0,0,0));body=pivot('Cuerpo y ojo',(0,1.04,0),root)
piece('Cabeza de un ojo',(270,35,805,540),(530,500),.0025,body,0)
tentacles=[]
for i,(rect,px,x,angle) in enumerate([
 ((145,645,355,1270),(240,670),-.36,-4),
 ((440,645,665,1350),(555,670),-.02,1),
 ((750,640,1005,1250),(850,665),.34,6),
]):
 joint=pivot('Tentáculo %d'%(i+1),(x,1.06,-.03-i*.005),root)
 ob=piece('Piel tentáculo %d'%(i+1),rect,px,.00135,joint,0,segments=24)
 tentacles.append((joint,ob,angle))

bpy.ops.object.camera_add(location=(0,1.1,10));camera=bpy.context.object;camera.data.type='ORTHO';camera.data.ortho_scale=2.65;scene.camera=camera
scene.frame_start=1;scene.frame_end=12
for i in range(12):
 frame=i+1;t=2*pi*i/12
 body.location.y=1.04+.045*sin(t)
 body.rotation_euler.z=math.radians(2.4*sin(t-.25))
 body.scale=(1+.025*sin(t),1-.025*sin(t),1)
 body.keyframe_insert('location',frame=frame);body.keyframe_insert('rotation_euler',frame=frame);body.keyframe_insert('scale',frame=frame)
 for j,(joint,ob,base) in enumerate(tentacles):
  phase=t-j*.8
  joint.location.y=1.06+.045*sin(t);joint.rotation_euler.z=math.radians(base+7*sin(phase))
  joint.keyframe_insert('location',frame=frame);joint.keyframe_insert('rotation_euler',frame=frame)
  sway=sin(phase-.6)
  for name,value in [('Izquierda',max(0,-sway)),('Derecha',max(0,sway))]:
   key=ob.data.shape_keys.key_blocks[name];key.value=value;key.keyframe_insert('value',frame=frame)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'medusa-clase-1.blend'))
os.makedirs(os.path.join(OUT,'fotogramas'),exist_ok=True)
for i in range(12):
 scene.frame_set(i+1);scene.render.filepath=os.path.join(OUT,'fotogramas',f'patrullar-{i:02}.png');bpy.ops.render.render(write_still=True)
print('MEDUSA_CLASE_1_OK',flush=True)
