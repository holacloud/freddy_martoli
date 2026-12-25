"""Mallas 2D deformables para las extremidades del rig de recortes de Freddy.

Cada miembro usa la ilustración original, una rejilla con pesos suaves y dos
huesos. Los pivotes existentes siguen controlando los huesos y los anclajes,
por lo que las armas y las botas permanecen alineadas con los demás clips.
"""
import bpy


def make_limb(side, limb, pivot_name, bend_name, rect, pivot_px, scale, joint_px, old_names):
    pivot=bpy.data.objects[pivot_name]
    bend=bpy.data.objects[bend_name]
    reference=bpy.data.objects[old_names[0]]
    for name in old_names:
        bpy.data.objects[name]['deform_replaced']=True
    x1,y1,x2,y2=rect
    px,py=pivot_px
    n_x,n_y=12,40
    vertices=[];uvs=[];faces=[]
    for row in range(n_y+1):
        y=y1+(y2-y1)*row/n_y
        for col in range(n_x+1):
            x=x1+(x2-x1)*col/n_x
            vertices.append(((x-px)*scale,(py-y)*scale,0))
            uvs.append((x/1024,1-y/1536))
    for row in range(n_y):
        for col in range(n_x):
            i=row*(n_x+1)+col
            faces.append((i,i+1,i+n_x+2,i+n_x+1))
    mesh=bpy.data.meshes.new(f'Malla {limb} {side}')
    mesh.from_pydata(vertices,[],faces);mesh.update()
    uv=mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for li in polygon.loop_indices:
            uv.data[li].uv=uvs[mesh.loops[li].vertex_index]
    obj=bpy.data.objects.new(f'Piel {limb} {side}',mesh)
    bpy.context.collection.objects.link(obj);obj.parent=pivot
    obj.data.materials.append(reference.data.materials[0])
    upper=obj.vertex_groups.new(name='Superior');lower=obj.vertex_groups.new(name='Inferior')
    # Transition at the joint prevents the hard cutout seam while leaving the
    # rest of the suit rigid enough to keep its details and silhouette.
    blend=48 if limb=='pierna' else 42
    for row in range(n_y+1):
        y=y1+(y2-y1)*row/n_y
        t=max(0,min(1,(y-(joint_px-blend))/(2*blend)))
        t=t*t*(3-2*t)
        indices=list(range(row*(n_x+1),(row+1)*(n_x+1)))
        upper.add(indices,1-t,'REPLACE');lower.add(indices,t,'REPLACE')
    arm=bpy.data.armatures.new(f'Huesos {limb} {side}')
    rig=bpy.data.objects.new(f'Rig {limb} {side}',arm)
    bpy.context.collection.objects.link(rig);rig.parent=pivot
    bpy.context.view_layer.objects.active=rig;rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    joint=(joint_px-py)*scale
    end=(y2-py)*scale
    b0=arm.edit_bones.new('Superior');b0.head=(0,0,0);b0.tail=(0,-joint,0)
    b1=arm.edit_bones.new('Inferior');b1.head=b0.tail;b1.tail=(0,-end,0);b1.parent=b0;b1.use_connect=True
    bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)
    pb=rig.pose.bones['Inferior'];pb.rotation_mode='XYZ'
    driver=pb.driver_add('rotation_euler',2).driver
    var=driver.variables.new();var.name='flexion';var.type='SINGLE_PROP'
    var.targets[0].id_type='OBJECT';var.targets[0].id=bend;var.targets[0].data_path='rotation_euler[2]'
    driver.expression='flexion'
    modifier=obj.modifiers.new('Deformación por huesos','ARMATURE');modifier.object=rig
    return obj,rig


def make_torso():
    """A subtly flexible spine carries the neck and shoulders with the suit."""
    torso=bpy.data.objects['Torso'];original=bpy.data.objects['Torso y mochila']
    original['deform_replaced']=True
    x1,y1,x2,y2=348,75,710,735;px,py=530,690;scale=.00127
    nx,ny=16,32;vertices=[];uvs=[];faces=[]
    for row in range(ny+1):
        y=y1+(y2-y1)*row/ny
        for col in range(nx+1):
            x=x1+(x2-x1)*col/nx
            vertices.append(((x-px)*scale,(py-y)*scale,0));uvs.append((x/1024,1-y/1536))
    for row in range(ny):
        for col in range(nx):
            i=row*(nx+1)+col;faces.append((i,i+1,i+nx+2,i+nx+1))
    mesh=bpy.data.meshes.new('Malla torso');mesh.from_pydata(vertices,[],faces);mesh.update()
    uv=mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for li in polygon.loop_indices:uv.data[li].uv=uvs[mesh.loops[li].vertex_index]
    obj=bpy.data.objects.new('Piel torso',mesh);bpy.context.collection.objects.link(obj);obj.parent=torso
    obj.data.materials.append(original.data.materials[0])
    lower=obj.vertex_groups.new(name='Inferior');upper=obj.vertex_groups.new(name='Superior')
    pivot=.28
    for row in range(ny+1):
        y=(py-(y1+(y2-y1)*row/ny))*scale
        t=max(0,min(1,(y-(pivot-.10))/.20));t=t*t*(3-2*t)
        indices=list(range(row*(nx+1),(row+1)*(nx+1)))
        lower.add(indices,1-t,'REPLACE');upper.add(indices,t,'REPLACE')
    arm=bpy.data.armatures.new('Huesos torso');rig=bpy.data.objects.new('Rig torso',arm)
    bpy.context.collection.objects.link(rig);rig.parent=torso
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    b0=arm.edit_bones.new('Inferior');b0.head=(0,0,0);b0.tail=(0,pivot,0)
    b1=arm.edit_bones.new('Superior');b1.head=b0.tail;b1.tail=(0,.78,0);b1.parent=b0;b1.use_connect=True
    bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)
    def drive(owner,path,index,expression):
        driver=owner.driver_add(path,index).driver;var=driver.variables.new();var.name='giro';var.type='SINGLE_PROP'
        var.targets[0].id_type='OBJECT';var.targets[0].id=torso;var.targets[0].data_path='rotation_euler[2]'
        driver.expression=expression
    bone=rig.pose.bones['Superior'];bone.rotation_mode='XYZ';drive(bone,'rotation_euler',2,'-0.15*giro')
    modifier=obj.modifiers.new('Deformación de columna','ARMATURE');modifier.object=rig
    # Keep the head and both shoulders on the deformed upper spine. The empty
    # applies the same rotation around the upper bone's rest pivot.
    upper_anchor=bpy.data.objects.new('Anclaje columna',None);bpy.context.collection.objects.link(upper_anchor);upper_anchor.parent=torso
    drive(upper_anchor,'rotation_euler',2,'-0.15*giro')
    drive(upper_anchor,'location',0,f'-{pivot}*sin(-0.15*giro)')
    drive(upper_anchor,'location',1,f'{pivot}*(1-cos(-0.15*giro))')
    for name in ('Cabeza','Brazo cerca','Brazo lejos'):bpy.data.objects[name].parent=upper_anchor


def build():
    make_torso()
    for side in ('cerca','lejos'):
        make_limb(side,'pierna',f'Muslo {side}',f'Rodilla {side}',(55,745,310,1345),(160,805),.00135,1090,
                  (f'Muslo {side}.001',f'Pantorrilla {side}'))
        make_limb(side,'brazo',f'Brazo {side}',f'Codo {side}',(780,80,990,765),(845,175),.00114,430,
                  (f'Brazo {side}.001',f'Antebrazo y guante {side}'))
