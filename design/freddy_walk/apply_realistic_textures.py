"""Apply realistic image textures to the previously textured, animated Freddy.
Run from the project directory with:
 blender -b design/freddy_walk/freddy-texturizado.blend --python design/freddy_walk/apply_realistic_textures.py
"""
import bpy, os
from mathutils import Vector

OUT=os.path.dirname(os.path.abspath(__file__))
TEX=os.path.join(OUT,'texturas-realistas')
assets={
 'Traje · naranja':('Textura tejido-naranja','traje-naranja.png',.82),
 'Goma oscura':('Textura goma-tecnica','goma-grafito.png',.8),
 'Piel':('Textura piel','piel.png',.56),
 'Cabello rubio':('Textura cabello-dorado','cabello-rubio.png',.62),
 'Mechones claros':('Textura cabello-claro','cabello-rubio.png',.62),
}
images={}
for matname,(node_name,filename,roughness) in assets.items():
 mat=bpy.data.materials[matname];node=mat.node_tree.nodes[node_name]
 if filename not in images:
  img=bpy.data.images.load(os.path.join(TEX,filename),check_existing=False);img.colorspace_settings.name='sRGB';img.pack();images[filename]=img
 node.image=images[filename]
 mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=roughness

scene=bpy.context.scene;root=bpy.data.objects['Freddy'];scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
 p=ob
 while p and p != root:p=p.parent
 if p == root:ob.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'freddy-texturas-realistas.glb'),export_format='GLB',use_selection=True,export_animations=True,export_apply=True,export_animation_mode='NLA_TRACKS',export_frame_range=False,export_anim_slide_to_zero=True,export_optimize_animation_keep_anim_object=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-texturas-realistas.blend'))
scene.frame_set(7);scene.cycles.samples=32;scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(OUT,'freddy-texturas-realistas-cuerpo.png');bpy.ops.render.render(write_still=True)
cam=scene.camera;cam.location=(2.0,-4.5,2.2);cam.rotation_euler=(Vector((0,0,1.72))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=1.35
scene.render.filepath=os.path.join(OUT,'freddy-texturas-realistas-detalle.png');bpy.ops.render.render(write_still=True)
print('TEXTURAS_REALISTAS_OK')
