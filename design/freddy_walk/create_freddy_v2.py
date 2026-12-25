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

def face_mesh(parent):
    # Tapered jaw, cheekbones and forehead, rather than a single sphere.
    rings=[(.055,.025,.048,.005),(.08,.069,.077,0),(.13,.105,.094,0),(.19,.132,.11,.005),(.255,.143,.115,.008),(.31,.135,.105,.012),(.35,.105,.082,.015),(.37,.025,.03,.015)]
    verts=[]; seg=32
    for z,rx,ry,cy in rings:
        for i in range(seg):
            a=2*pi*i/seg; verts.append((rx*cos(a),cy+ry*sin(a),z))
    faces=[]
    for r in range(len(rings)-1):
        for i in range(seg):faces.append((r*seg+i,r*seg+(i+1)%seg,(r+1)*seg+(i+1)%seg,(r+1)*seg+i))
    faces.extend([tuple(reversed(range(seg))),tuple((len(rings)-1)*seg+i for i in range(seg))])
    mesh=bpy.data.meshes.new('Rostro esculpido');mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new('Rostro esculpido',mesh);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(skin)
    for poly in mesh.polygons:poly.use_smooth=True
    mod=ob.modifiers.new('Suavizado facial','SUBSURF');mod.levels=2;mod.render_levels=2
    return ob

def tapered_lock(name, points, radii, mat, parent, radius):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=18;cu.bevel_depth=radius;cu.bevel_resolution=4
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for p,co,r in zip(sp.bezier_points,points,radii):p.co=co;p.radius=r;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(mat);return ob

root=empty('Freddy', (0,0,-.14)); torso=empty('Torso', (0,0,1.14),root)
# Trunk of the fitted space suit, pelvis, belt and graphic suit panels.
cube('Pecho', (0,0,.35),(.55,.35,.64),suit,torso,.14)
uv('Cadera',(0,0,.035),(.27,.175,.2),suit,torso)
cube('Cinturón',(0,0,.08),(.52,.38,.085),dark,torso,.025)
cube('Hebilla',(0,-.205,.08),(.14,.035,.075),metal,torso,.012)
for side in [-1,1]:
    tube('Línea del traje',[(side*.22,-.13,.55),(side*.19,-.18,.35),(side*.17,-.16,.14)],.015,cream,torso)
    cube('Tirante mochila',(side*.23,-.16,.4),(.073,.05,.38),dark,torso,.018)
    cube('Hebilla tirante',(side*.23,-.193,.42),(.08,.025,.065),metal,torso,.008)
# Layered, close-fitting collar: the neck sits inside it, without a thick exposed column.
cylinder('Base cuello traje',(0,0,.64),.165,.075,red,torso)
cylinder('Cuello acolchado',(0,0,.685),.148,.06,dark,torso)
cylinder('Ribete cuello',(0,0,.713),.15,.016,yellow,torso)
# Central zipper and chest seams.
tube('Cremallera',[(0,-.185,.13),(0,-.19,.37),(0,-.15,.62)],.008,metal,torso)
cube('Cierre',(0,-.198,.49),(.025,.018,.052),cream,torso,.006)
for side in [-1,1]:
    tube('Panel claro del torso',[(side*.11,-.177,.10),(side*.12,-.185,.32),(side*.21,-.162,.45)],.018,cream,torso)
    tube('Costura pecho',[(side*.08,-.174,.59),(side*.16,-.16,.54),(side*.20,-.145,.50)],.006,red,torso)
    cube('Placa del pecho',(side*.12,-.184,.54),(.08,.025,.035),red,torso,.006)

# Backpack faces +Y, head faces -Y.
cube('Mochila energía',(0,.27,.39),(.47,.28,.59),dark,torso,.085)
cube('Placa mochila',(0,.43,.4),(.35,.07,.45),metal,torso,.045)
cube('Núcleo luminoso',(0,.475,.41),(.13,.035,.26),cyan,torso,.025)
for z in [.33,.40,.47]:cube('Franja núcleo',(0,.499,z),(.11,.012,.014),white,torso,.004)
for side in [-1,1]:
    for z in [.34,.39,.44,.49]:cube('Rejilla mochila',(side*.13,.478,z),(.045,.018,.012),dark,torso,.003)
for side in [-1,1]:
    cube('Placa lateral mochila',(side*.18,.42,.34),(.075,.055,.17),cream,torso,.02)
tube('Tubo respiración',[(-.10,-.16,.68),(-.28,-.11,.7),(-.37,.02,.76),(-.31,.27,.78),(-.14,.36,.68)],.035,dark,torso)
cylinder('Conector tubo',(-.10,-.18,.68),.055,.035,cyan,torso,(radians(90),0,0))
# Sculpted head and swept locks; all details remain parented to the same head pivot.
head=empty('Cabeza',(0,0,.68),torso)
uv('Cuello anatómico',(0,.0,.07),(.071,.07,.058),skin,head)
face_mesh(head)
# The nose is narrower, with a bridge and a softly shaped tip.
uv('Puente nasal',(0,-.108,.215),(.016,.018,.048),skin,head)
uv('Punta nariz',(0,-.128,.19),(.022,.02,.018),skin,head)
for side in [-1,1]:
    uv('Oreja',(side*.132,.006,.205),(.021,.028,.045),skin,head)
    uv('Interior oreja',(side*.146,-.013,.206),(.008,.012,.026),red,head)
    uv('Ojo',(side*.055,-.103,.245),(.031,.009,.014),white,head)
    uv('Iris',(side*.055,-.111,.245),(.010,.006,.011),iris,head)
    uv('Pupila',(side*.055,-.116,.245),(.0045,.004,.006),black,head)
    uv('Brillo ojo',(side*.058,-.12,.249),(.0027,.002,.003),white,head)
    o=uv('Ceja',(side*.055,-.103,.275),(.038,.006,.006),hair,head);o.rotation_euler[1]=side*.12
    tube('Párpado',[(side*.025,-.103,.254),(side*.055,-.108,.26),(side*.085,-.099,.253)],.0035,red,head)
tube('Boca', [(-.035,-.092,.125),(0,-.101,.12),(.035,-.092,.125)],.0045,red,head)
uv('Cabello base',(0,.02,.331),(.14,.11,.09),hair,head)
# Distinct broad locks with pointed tips sweep diagonally across the forehead.
for idx, x in enumerate([-.12,-.072,-.024,.024,.072]):
    zshift=[-.015,.002,.012,.008,-.006][idx]
    pts=[(x-.015,.075,.37+zshift),(x-.025,.005,.408+zshift),(x+.015,-.075,.39+zshift),(x+.065,-.114,.316+zshift)]
    tapered_lock('Flequillo %02d'%idx,pts,[.15,1.0,.88,.015],hairlight if idx in (0,3) else hair,head,.032)
    tapered_lock('Línea de pelo %02d'%idx,[(x-.025,.0,.435+zshift),(x+.015,-.072,.42+zshift),(x+.06,-.113,.334+zshift)],[.15,.45,.01],hairlight,head,.004)

for side in [-1,1]:
    tapered_lock('Patilla',[(side*.105,-.04,.355),(side*.14,-.035,.31),(side*.14,-.015,.255)],[.7,1,.04],hair,head,.025)
    for k in range(3):
        tapered_lock('Mechón lateral',[(side*(.04+k*.035),.08,.38),(side*(.09+k*.02),.085,.35),(side*(.12+k*.008),.07,.28)],[.3,.8,.03],hairlight if k==1 else hair,head,.018)
# Limb pivots, geometry on local coordinates. Distinct articulated upper/lower segments.
animated=[]
for side,label in [(-1,'L'),(1,'R')]:
    shoulder=empty('Brazo.'+label,(side*.34,0,.53),torso);animated.append(shoulder)
    uv('Hombrera.'+label,(0,0,-.045),(.125,.14,.095),dark,shoulder)
    tube('Ribete hombrera.'+label,[(side*.07,-.1,-.04),(side*.10,-.04,.015),(side*.08,.05,.01)],.008,metal,shoulder)
    uv('Bíceps.'+label,(0,0,-.19),(.115,.12,.21),suit,shoulder)
    cylinder('Franja hombro.'+label,(0,0,-.16),.117,.045,yellow,shoulder)
    elbow=empty('Antebrazo.'+label,(0,0,-.34),shoulder);animated.append(elbow)
    uv('Codo.'+label,(0,0,-.02),(.105,.11,.09),dark,elbow)
    uv('Antebrazo traje.'+label,(0,0,-.16),(.105,.11,.18),suit,elbow)
    cylinder('Puño del traje.'+label,(0,0,-.28),.11,.075,metal,elbow)
    uv('Guante.'+label,(0,0,-.36),(.095,.075,.115),dark,elbow)
    uv('Pulgar.'+label,(-side*.08,-.025,-.35),(.035,.045,.07),dark,elbow)
    cube('Dorso guante.'+label,(0,-.075,-.345),(.12,.025,.065),yellow,elbow,.012)
    for j in range(3):tube('Costura guante.'+label,[(j*.038-.038,-.078,-.375),(j*.038-.038,-.08,-.415)],.004,metal,elbow)
    hip=empty('Muslo.'+label,(side*.165,0,1.15),root);animated.append(hip)
    uv('Muslo traje.'+label,(0,0,-.23),(.12,.125,.27),suit,hip)
    tube('Costura muslo.'+label,[(side*.095,-.07,-.04),(side*.11,-.07,-.23),(side*.08,-.06,-.40)],.012,cream,hip)
    cube('Bolsillo.'+label,(side*.11,-.02,-.20),(.065,.16,.16),cream,hip,.018)
    cube('Solapa bolsillo.'+label,(side*.145,-.03,-.15),(.02,.13,.04),metal,hip,.007)
    knee=empty('Pierna.'+label,(0,0,-.46),hip);animated.append(knee)
    uv('Rodillera.'+label,(0,-.095,-.015),(.11,.055,.10),dark,knee)
    for z in [-.05,-.015,.02]:cube('Acanalado rodilla.'+label,(0,-.147,z),(.15,.012,.009),metal,knee,.003)
    uv('Pantorrilla traje.'+label,(0,0,-.20),(.115,.12,.22),suit,knee)
    cylinder('Aro bota.'+label,(0,0,-.36),.12,.11,metal,knee)
    cube('Bota.'+label,(0,-.075,-.44),(.22,.38,.18),dark,knee,.05)
    cube('Puntera.'+label,(0,-.245,-.43),(.205,.07,.12),cream,knee,.025)
    cube('Suela.'+label,(0,-.075,-.53),(.23,.39,.045),black,knee,.012)
    for z in [-.39,-.43,-.47]:cube('Banda bota.'+label,(0,-.267,z),(.12,.015,.014),yellow,knee,.004)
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
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'freddy-caminar-v2.glb'),export_format='GLB',use_selection=True,export_animations=True,export_apply=True,export_animation_mode='NLA_TRACKS',export_frame_range=True)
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
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.render.resolution_x=720;scene.render.resolution_y=900;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=os.path.join(OUT,'freddy-caminar-v2-preview.png')
scene.frame_set(7)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'freddy-caminar-v2.blend'))
bpy.ops.render.render(write_still=True)
print('FREDDY_EXPORT_OK')
