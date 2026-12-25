"""Freddy cutout puppet; animated and rendered in Blender from a 2D illustration."""
import bpy, os, math
from math import sin, cos, pi, radians
OUT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=4
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_x=256;scene.render.resolution_y=320;scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.render.film_transparent=True
image=bpy.data.images.load(os.path.join(OUT,'freddy-piezas.png'));image.pack()

def material(name,tint):
 m=bpy.data.materials.new(name);m.use_nodes=True
 nodes=m.node_tree.nodes;nodes.clear();links=m.node_tree.links
 out=nodes.new('ShaderNodeOutputMaterial');mix=nodes.new('ShaderNodeMixShader');trans=nodes.new('ShaderNodeBsdfTransparent');em=nodes.new('ShaderNodeEmission');tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.interpolation='Linear';tex.extension='CLIP'
 mult=nodes.new('ShaderNodeMixRGB');mult.blend_type='MULTIPLY';mult.inputs[0].default_value=1;mult.inputs[2].default_value=(*tint,1)
 links.new(tex.outputs['Color'],mult.inputs[1]);links.new(mult.outputs[0],em.inputs['Color']);links.new(tex.outputs['Alpha'],mix.inputs[0]);links.new(trans.outputs[0],mix.inputs[1]);links.new(em.outputs[0],mix.inputs[2]);links.new(mix.outputs[0],out.inputs['Surface'])
 return m
front=material('Ilustración', (1,1,1));back=material('Piezas posteriores',(.73,.73,.73))

def pivot(name,xyz,parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=xyz;return o

def plane(name,rect,pivot_px,scale,parent,depth,mat):
 x1,y1,x2,y2=rect;px,py=pivot_px
 verts=[((x1-px)*scale,(py-y2)*scale,depth),((x2-px)*scale,(py-y2)*scale,depth),((x2-px)*scale,(py-y1)*scale,depth),((x1-px)*scale,(py-y1)*scale,depth)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],[(0,1,2,3)]);mesh.update();uv=mesh.uv_layers.new(name='UVMap')
 for li,coord in zip(mesh.polygons[0].loop_indices,[(x1/1024,1-y2/1536),(x2/1024,1-y2/1536),(x2/1024,1-y1/1536),(x1/1024,1-y1/1536)]):uv.data[li].uv=coord
 ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(mat);return ob

root=pivot('Freddy 2D',(0,0,0));pelvis=pivot('Cadera',(0,1.00,0),root);torso=pivot('Torso',(0,0,0),pelvis)
plane('Torso y mochila',(348,75,710,735),(530,690),.00127,torso,0,front)
head=pivot('Cabeza',(.12,.77,.14),torso);plane('Cabeza y flequillo',(0,175,325,535),(200,510),.00125,head,0,front)
# The sheet provides one side, reused behind the body for the far limbs.
limbs={}
for side,depth,mat in [('lejos',-.10,back),('cerca',.10,front)]:
 hip=pivot('Muslo '+side,(.05,.02,-.10 if side=='lejos' else -.015),pelvis)
 plane('Muslo '+side,(55,745,310,1135),(160,805),.00135,hip,0,mat)
 knee=pivot('Rodilla '+side,(0,-(1090-805)*.00135,.005),hip)
 plane('Pantorrilla '+side,(55,1070,310,1345),(160,1090),.00135,knee,0,mat)
 foot=pivot('Pie '+side,(0,-(1318-1090)*.00135,.008),knee)
 plane('Bota '+side,(55,1300,310,1525),(160,1318),.00135,foot,0,mat)
 arm=pivot('Brazo '+side,(.04,.60,depth),torso)
 plane('Brazo '+side,(780,80,990,455),(845,175),.00114,arm,0,mat)
 elbow=pivot('Codo '+side,(0,-(430-175)*.00114,.005),arm)
 plane('Antebrazo y guante '+side,(780,410,990,765),(845,430),.00114,elbow,0,mat)
 limbs[side]=(hip,knee,arm,elbow)
# Camera and an unlit illustration maintain the 2D artwork's colours.
bpy.ops.object.camera_add(location=(0,1.15,10));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.95;scene.camera=cam
scene.frame_set(1)
# Save the rig before rendering the first review.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-2d.blend'))
scene.render.filepath=os.path.join(OUT,'prueba-reposo.png');bpy.ops.render.render(write_still=True)
print('RIG_2D_OK')
