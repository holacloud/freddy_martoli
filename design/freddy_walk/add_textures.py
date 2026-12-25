"""Texturize the existing animated model without changing its objects or actions.
Run: blender -b freddy-animaciones.blend --python add_textures.py
"""
import bpy, os, math
import numpy as np
from mathutils import Vector

OUT=os.path.dirname(os.path.abspath(__file__))
TEX=os.path.join(OUT,'texturas')
os.makedirs(TEX,exist_ok=True)
N=512
u,v=np.meshgrid(np.arange(N,dtype=np.float32)/N,np.arange(N,dtype=np.float32)/N)
rng=np.random.default_rng(20261224)

def srgb(c):
 c=np.clip(c,0,1)
 return np.where(c<=.0031308,12.92*c,1.055*np.power(c,1/2.4)-.055)

def save_pixels(name,rgb,colorspace='sRGB'):
 rgba=np.ones((N,N,4),dtype=np.float32);rgba[:,:,:3]=np.clip(rgb,0,1)
 img=bpy.data.images.new(name,width=N,height=N,alpha=True)
 img.colorspace_settings.name=colorspace
 img.pixels.foreach_set(rgba.ravel())
 img.filepath_raw=os.path.join(TEX,name+'.png');img.file_format='PNG';img.save()
 # Pack into the source project; glTF embeds the same PNG data in the GLB.
 img.pack()
 return img

def texture(name,base,kind):
 random=rng.normal(0,1,(N,N)).astype(np.float32)
 if kind=='fabric':
  # Fine woven threads and a broad, low-contrast variation; frequencies tile exactly.
  weave=.027*np.sin(2*math.pi*(u*96))+.025*np.sin(2*math.pi*(v*104))
  weave+=.011*np.sin(2*math.pi*(u*48+v*52))+.008*random
  weave+=.023*np.sin(2*math.pi*(3*u+2*v))*np.sin(2*math.pi*(2*u-3*v))
 elif kind=='rubber':
  weave=.025*np.sin(2*math.pi*u*110)*np.sin(2*math.pi*v*110)+.015*random
 elif kind=='skin':
  weave=.012*random+.014*np.sin(2*math.pi*(3*u+2*v))*np.sin(2*math.pi*(2*u-3*v))
 elif kind=='hair':
  weave=.045*np.sin(2*math.pi*(u*42+v*2))+.017*np.sin(2*math.pi*(u*89-v*3))+.008*random
 elif kind=='metal':
  weave=.017*np.sin(2*math.pi*u*180)+.008*random+.015*np.sin(2*math.pi*v*3)
 else:
  weave=.015*random
 base=np.array(base,dtype=np.float32)
 linear=np.maximum(base[None,None,:]*(1+weave[:,:,None]),0)
 return save_pixels(name,srgb(linear))

specs=[
 ('Traje · naranja','tejido-naranja',(0.62,.092,.032),'fabric'),
 ('Pliegues del traje','tejido-oscuro',(.38,.045,.02),'fabric'),
 ('Paneles marfil','tejido-marfil',(.82,.71,.51),'fabric'),
 ('Goma oscura','goma-tecnica',(.045,.054,.072),'rubber'),
 ('Piel','piel',(.76,.44,.28),'skin'),
 ('Cabello rubio','cabello-dorado',(.92,.56,.14),'hair'),
 ('Mechones claros','cabello-claro',(1,.75,.27),'hair'),
 ('Metal mochila','metal-cepillado',(.34,.38,.4),'metal')]
for matname, filename, base, kind in specs:
 mat=bpy.data.materials.get(matname)
 if mat is None:raise RuntimeError('No se encuentra el material: '+matname)
 img=texture(filename,base,kind)
 nodes=mat.node_tree.nodes; bsdf=nodes.get('Principled BSDF')
 tex=nodes.new('ShaderNodeTexImage');tex.name='Textura '+filename;tex.label=filename;tex.image=img;tex.interpolation='Linear';tex.extension='REPEAT';tex.location=(-500,200)
 mat.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])

# A tangent-space normal map gives the cloth a restrained thread relief in Blender and glTF.
# The neutral normal is (0.5, 0.5, 1); very shallow perturbations avoid a plastic look.
nx=.035*np.sin(2*math.pi*u*96);ny=.035*np.sin(2*math.pi*v*104)
normal=np.stack((.5+nx,.5+ny,np.sqrt(np.clip(1-(2*nx)**2-(2*ny)**2,0,1))),axis=2)
img=save_pixels('tejido-normal',normal,'Non-Color')
mat=bpy.data.materials['Traje · naranja'];nodes=mat.node_tree.nodes
tex=nodes.new('ShaderNodeTexImage');tex.name='Relieve tejido';tex.image=img;tex.location=(-600,-80)
normal_node=nodes.new('ShaderNodeNormalMap');normal_node.name='Relieve de hilo';normal_node.inputs['Strength'].default_value=.32;normal_node.location=(-350,-80)
mat.node_tree.links.new(tex.outputs['Color'],normal_node.inputs['Color']);mat.node_tree.links.new(normal_node.outputs['Normal'],nodes['Principled BSDF'].inputs['Normal'])

# The custom sculpted face is the only mesh created without UVs; unwrap its surface
# cylindrically, with a seam on the back of the head, so the skin map reaches glTF.
face=bpy.data.objects['Rostro esculpido']
if not face.data.uv_layers:
 uv_layer=face.data.uv_layers.new(name='UVMap')
 for poly in face.data.polygons:
  coords=[]
  for i in poly.loop_indices:
   x,y,z=face.data.vertices[face.data.loops[i].vertex_index].co
   coords.append(((math.atan2(y,x)/(2*math.pi))%1.0, max(0,min(1,(z-.055)/.315))))
  if max(c[0] for c in coords)-min(c[0] for c in coords)>.5:
   coords=[(u+1 if u<.5 else u,v) for u,v in coords]
  for i,uvcoord in zip(poly.loop_indices,coords):uv_layer.data[i].uv=uvcoord

scene=bpy.context.scene
# Keep the animated tracks and only export Freddy, not studio lights or floor.
root=bpy.data.objects['Freddy'];scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
 p=ob
 while p and p != root:p=p.parent
 if p == root:ob.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'freddy-texturizado.glb'),export_format='GLB',use_selection=True,export_animations=True,export_apply=True,export_animation_mode='NLA_TRACKS',export_frame_range=False,export_anim_slide_to_zero=True,export_optimize_animation_keep_anim_object=True)
# Persist images with the editable source and leave animation ranges unchanged.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-texturizado.blend'))
scene.frame_set(7);scene.cycles.samples=32;scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(OUT,'freddy-texturizado-preview.png');bpy.ops.render.render(write_still=True)
# Detailed view for evaluating face, collar and suit surfaces. This camera change is not saved.
cam=scene.camera;cam.location=(2.0,-4.5,2.2);cam.rotation_euler=(Vector((0,0,1.72))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=1.35
scene.render.filepath=os.path.join(OUT,'freddy-texturizado-detalle.png');bpy.ops.render.render(write_still=True)
print('TEXTURAS_OK')
