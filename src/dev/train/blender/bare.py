"""blender -b out/desk.blend --python bare.py -- x：把她搭在桌上的右手和小臂拿掉，另存 bare.blend。桌面和接光那张纸各再烘一遍（bake.py -- table / desk），手挪开时网页换成这一份"""
import sys, os, bpy, bmesh
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import scene
dg = bpy.context.evaluated_depsgraph_get()
for o in [x for x in bpy.data.objects if x.name.startswith('Body')]:
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m  # 骨头摆好的样子固定下来再切
    b = bmesh.new(); b.from_mesh(o.data); W = o.matrix_world; cut = [f for f in b.faces if (lambda c: c.x > -.60 and c.y < .24 and .735 < c.z < .885)(W @ f.calc_center_median())]
    print('BARE', o.name, len(cut), len(b.faces))
    if cut: bmesh.ops.delete(b, geom=cut, context='FACES'); b.to_mesh(o.data)
    b.free()
bpy.ops.wm.save_as_mainfile(filepath=scene.OUT + 'bare.blend')
