import bpy, math, os
from mathutils import Vector
from math import radians, sin, cos, pi

OUT = os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for block in bpy.data.materials: bpy.data.materials.remove(block)
scene = bpy.context.scene
scene.frame_start, scene.frame_end, scene.render.fps = 1, 25, 24

def material(name, color, metallic=0, rough=.55, emission=None):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Metallic'].default_value=metallic; p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=(*emission,1); p.inputs['Emission Strength'].default_value=1.6
    return m
suit=material('Traje · naranja',(.62,.092,.032)); red=material('Pliegues del traje',(.38,.045,.02)); dark=material('Goma oscura',(.045,.054,.072)); cream=material('Paneles marfil',(.82,.71,.51)); yellow=material('Detalles dorados',(.95,.49,.055)); metal=material('Metal mochila',(.34,.38,.4),.65,.3); cyan=material('Núcleo de energía',(.08,.75,.9),.15,.22,(.02,.68,1)); skin=material('Piel',(.76,.44,.28)); hair=material('Cabello rubio',(.92,.56,.14)); hairlight=material('Mechones claros',(1,.75,.27)); white=material('Ojos',(.93,.92,.82)); iris=material('Iris',(.09,.24,.31)); black=material('Detalle oscuro',(.022,.02,.025))

def parent_obj(obj,parent):
    obj.parent=parent
    return obj

def empty(name, loc, parent=None):
    obj=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(obj); obj.location=loc
    if parent: parent_obj(obj,parent)
    return obj

def uv(name, loc, scale, mat, parent, segments=24, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=(0,0,0)); o=bpy.context.object; o.name=name; o.parent=parent; o.location=loc; o.scale=scale; o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o

def cube(name,loc,scale,mat,parent,bevel=.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,0)); o=bpy.context.object; o.name=name; o.parent=parent; o.location=loc; o.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Bordes suaves','BEVEL');mod.width=bevel;mod.segments=3
        o.modifiers.new('Normales','WEIGHTED_NORMAL')
    o.data.materials.append(mat);return o

def cylinder(name,loc,radius,depth,mat,parent,rotation=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=radius,depth=depth,location=(0,0,0));o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.rotation_euler=rotation;o.data.materials.append(mat)
    mod=o.modifiers.new('Bordes','BEVEL');mod.width=.015;mod.segments=2;o.modifiers.new('Normales','WEIGHTED_NORMAL');return o

def tube(name, points, radius, mat, parent):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=16;cu.bevel_depth=radius;cu.bevel_resolution=4
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for p,co in zip(sp.bezier_points,points):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(mat);return ob

root=empty('Freddy', (0,0,-.14)); torso=empty('Torso', (0,0,1.14),root)
# Trunk of the fitted space suit, pelvis, belt and graphic suit panels.
uv('Pecho', (0,0,.32),(.33,.19,.43),suit,torso)
uv('Cadera',(0,0,.035),(.27,.175,.2),suit,torso)
cube('Cinturón',(0,0,.08),(.52,.38,.085),dark,torso,.025)
cube('Hebilla',(0,-.205,.08),(.14,.035,.075),metal,torso,.012)
for side in [-1,1]:
    tube('Línea del traje',[(side*.22,-.13,.55),(side*.19,-.18,.35),(side*.17,-.16,.14)],.015,cream,torso)
    cube('Tirante mochila',(side*.23,-.16,.4),(.073,.05,.38),dark,torso,.018)
    cube('Hebilla tirante',(side*.23,-.193,.42),(.08,.025,.065),metal,torso,.008)
cylinder('Cuello traje',(0,0,.67),.19,.12,dark,torso)
cylinder('Aro cuello',(0,0,.72),.185,.045,yellow,torso)
# Backpack faces +Y, head faces -Y.
cube('Mochila energía',(0,.27,.39),(.47,.28,.59),dark,torso,.085)
cube('Placa mochila',(0,.43,.4),(.35,.07,.45),metal,torso,.045)
cube('Núcleo luminoso',(0,.475,.41),(.13,.035,.26),cyan,torso,.025)
for z in [.33,.40,.47]:cube('Franja núcleo',(0,.499,z),(.11,.012,.014),white,torso,.004)
for side in [-1,1]:
    cube('Placa lateral mochila',(side*.18,.42,.34),(.075,.055,.17),cream,torso,.02)
tube('Tubo respiración',[(-.10,-.16,.68),(-.28,-.11,.7),(-.37,.02,.76),(-.31,.27,.78),(-.14,.36,.68)],.035,dark,torso)
cylinder('Conector tubo',(-.10,-.18,.68),.055,.035,cyan,torso,(radians(90),0,0))
# Head and individually modeled hair locks.
head=empty('Cabeza',(0,0,.76),torso)
uv('Cuello',(0,0,.055),(.11,.10,.12),skin,head)
uv('Rostro',(0,-.012,.22),(.15,.125,.195),skin,head,32,16)
uv('Nariz',(0,-.144,.21),(.027,.035,.042),skin,head)
for side in [-1,1]:
    uv('Oreja',(side*.145,0,.20),(.035,.035,.06),skin,head)
    uv('Ojo',(side*.063,-.123,.245),(.038,.016,.024),white,head)
    uv('Iris',(side*.063,-.138,.245),(.014,.009,.015),iris,head)
    uv('Pupila',(side*.063,-.145,.245),(.006,.005,.009),black,head)
    o=uv('Ceja',(side*.063,-.124,.289),(.043,.008,.009),hair,head);o.rotation_euler[1]=side*.12
uv('Sonrisa',(0,-.133,.135),(.048,.008,.007),red,head)
uv('Cabello base',(0,.015,.35),(.158,.13,.115),hair,head)
for x,y,z,sx,sy,sz,ry in [(-.09,-.08,.365,.09,.065,.09,-.5),(-.035,-.105,.38,.095,.07,.095,-.35),(.05,-.10,.38,.095,.075,.09,.3),(.11,-.065,.36,.06,.06,.085,.4),(-.12,.025,.3,.045,.075,.13,-.25),(.12,.03,.3,.045,.075,.12,.25),(-.03,.06,.43,.11,.08,.07,-.2)]:
    o=uv('Mechón rubio',(x,y,z),(sx,sy,sz),hairlight if x<0 else hair,head);o.rotation_euler[1]=ry
# Limb pivots, geometry on local coordinates. Distinct articulated upper/lower segments.
animated=[]
for side,label in [(-1,'L'),(1,'R')]:
    shoulder=empty('Brazo.'+label,(side*.34,0,.53),torso);animated.append(shoulder)
    uv('Hombrera.'+label,(0,0,-.045),(.135,.16,.135),dark,shoulder)
    uv('Bíceps.'+label,(0,0,-.19),(.115,.12,.21),suit,shoulder)
    cylinder('Franja hombro.'+label,(0,0,-.16),.117,.045,yellow,shoulder)
    elbow=empty('Antebrazo.'+label,(0,0,-.34),shoulder);animated.append(elbow)
    uv('Codo.'+label,(0,0,-.02),(.105,.11,.09),dark,elbow)
    uv('Antebrazo traje.'+label,(0,0,-.16),(.105,.11,.18),suit,elbow)
    cylinder('Puño del traje.'+label,(0,0,-.28),.11,.075,metal,elbow)
    uv('Guante.'+label,(0,0,-.36),(.095,.075,.115),dark,elbow)
    uv('Pulgar.'+label,(-side*.08,-.025,-.35),(.035,.045,.07),dark,elbow)
    cube('Dorso guante.'+label,(0,-.075,-.345),(.12,.025,.065),yellow,elbow,.012)
    hip=empty('Muslo.'+label,(side*.165,0,1.15),root);animated.append(hip)
    uv('Muslo traje.'+label,(0,0,-.23),(.145,.145,.27),suit,hip)
    cube('Bolsillo.'+label,(side*.125,-.02,-.20),(.08,.19,.17),cream,hip,.025)
    knee=empty('Pierna.'+label,(0,0,-.46),hip);animated.append(knee)
    uv('Rodillera.'+label,(0,-.07,-.015),(.13,.13,.11),dark,knee)
    uv('Pantorrilla traje.'+label,(0,0,-.20),(.115,.12,.22),suit,knee)
    cylinder('Aro bota.'+label,(0,0,-.36),.12,.11,metal,knee)
    cube('Bota.'+label,(0,-.075,-.44),(.22,.38,.18),dark,knee,.05)
    cube('Puntera.'+label,(0,-.245,-.43),(.205,.07,.12),cream,knee,.025)
    cube('Suela.'+label,(0,-.075,-.53),(.23,.39,.045),black,knee,.012)
# Frame 1 and 25 match, giving an exact 24-frame in-place loop.
frames=[1,7,13,19,25]
for i,frame in enumerate(frames):
    t=2*pi*(frame-1)/24
    torso.location.z=1.14+.025*(1-cos(2*t));torso.rotation_euler[1]=radians(2)*sin(t);torso.keyframe_insert('location',frame=frame);torso.keyframe_insert('rotation_euler',frame=frame)
    for side,label in [(-1,'L'),(1,'R')]:
        hip=bpy.data.objects['Muslo.'+label]; knee=bpy.data.objects['Pierna.'+label]; shoulder=bpy.data.objects['Brazo.'+label]; elbow=bpy.data.objects['Antebrazo.'+label]
        phase=t if side==-1 else t+pi
        hip.rotation_euler.x=radians(27)*cos(phase)
        knee.rotation_euler.x=max(0,sin(phase))*radians(28)
        shoulder.rotation_euler.x=-radians(24)*cos(phase);shoulder.rotation_euler.y=side*radians(5)
        elbow.rotation_euler.x=-radians(12)-max(0,-cos(phase))*radians(8)
        for ob in [hip,knee,shoulder,elbow]:ob.keyframe_insert('rotation_euler',frame=frame)
    head.rotation_euler[1]=-radians(2)*sin(t);head.keyframe_insert('rotation_euler',frame=frame)
# Keep at least one boot in contact with the ground through the cycle.
boots = [o for o in bpy.context.scene.objects if o.name.startswith(('Bota.', 'Puntera.', 'Suela.'))]
for frame in range(1, 26):
    scene.frame_set(frame)
    root.location.z = -.14
    bpy.context.view_layer.update()
    lowest = min((o.matrix_world @ Vector(corner)).z for o in boots for corner in o.bound_box)
    root.location.z -= lowest
    root.keyframe_insert('location', frame=frame)
# Group every animated object's action into the same NLA track for a single glTF clip.
for ob in [root,torso,head]+animated:
    act=ob.animation_data.action
    act.name='Caminar_'+ob.name
    for fc in getattr(act,'fcurves',[]):
        for key in fc.keyframe_points:key.interpolation='BEZIER'
    track=ob.animation_data.nla_tracks.new();track.name='Caminar';strip=track.strips.new('Caminar',1,act);ob.animation_data.action=None
scene.frame_set(1)
# Export only the character hierarchy.
bpy.ops.object.select_all(action='DESELECT')
for ob in bpy.context.scene.objects:
    p=ob
    while p and p != root:p=p.parent
    if p == root:ob.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'freddy-caminar.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_frame_range=True)
# The game clip includes the matching frame 25; the Blender timeline loops frames 1–24.
scene.frame_end = 24
# Studio render for reviewing the model, not part of the game export.
bpy.ops.object.select_all(action='DESELECT')
floor_mat=material('Suelo estudio',(.32,.33,.37))
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,.0));bpy.context.object.name='Suelo de estudio';bpy.context.object.data.materials.append(floor_mat)
world=scene.world or bpy.data.worlds.new('Estudio');scene.world=world;world.color=(.24,.24,.24)
world.use_nodes=True;world.node_tree.nodes['Background'].inputs['Color'].default_value=(.23,.23,.26,1);world.node_tree.nodes['Background'].inputs['Strength'].default_value=.8
for name,loc,power,size in [('Principal',(4,-6,7),700,5),('Relleno',(-4,-3,4),450,4),('Contorno',(1,4,5),550,3)]:
    bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.name=name;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1.2))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(3.0,-6.0,2.7));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.25))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.0;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.render.resolution_x=720;scene.render.resolution_y=900;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=os.path.join(OUT,'freddy-caminar-preview.png')
scene.frame_set(7)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-caminar.blend'))
bpy.ops.render.render(write_still=True)
print('FREDDY_EXPORT_OK')
