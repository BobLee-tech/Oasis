"""blender -b out/baked.blend --python catch.py：桌面上方悬一张看不见的白纸，只为接光。烘出来的四张图给会动的纸和书用"""
import sys, os, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import scene, girl
from props import TOP
x0, x1, y0, y1, z = -.50, .60, -.16, .795, TOP + .0075; m = bpy.data.meshes.new('desk'); m.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)]); u = m.uv_layers.new(name='lm')
for i, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): u.data[i].uv = q
o = bpy.data.objects.new('desk', m); bpy.context.scene.collection.objects.link(o); m.materials.append(girl.flat('deskwhite', (.62, .60, .56)))
o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_shadow = False
bpy.ops.wm.save_as_mainfile(filepath=scene.OUT + 'desk.blend')
