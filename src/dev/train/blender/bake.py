"""blender -b out/baked.blend --python bake.py -- <atlas> <尺寸> <采样> <通道...>（color 或 sky high low lamp）"""
import sys, os, bpy
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE.replace('train-lab', 'train')]
import scene, girl
A = sys.argv[sys.argv.index('--') + 1:]; a, n, spp = A[0], int(A[1]), int(A[2]); OUT = scene.OUT; S = scene.S = bpy.context.scene; scene.gpu(spp); o = bpy.data.objects[a]; occ = girl.flat('occ2', (.55, .48, .43))
for m in bpy.data.objects:
    if m.type in ('MESH', 'CURVE') and m.name not in ('room', 'near', 'table', 'props', 'incense', 'desk'):
        for k in range(len(m.data.materials)): m.data.materials[k] = occ
# 灯罩：薄纱透光，点光能穿过去一部分
sh = bpy.data.materials['shade'].node_tree; b = sh.nodes['Principled BSDF']; tr = sh.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (.95, .80, .58, 1); mx = sh.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .5; out = next(x for x in sh.nodes if x.type == 'OUTPUT_MATERIAL'); sh.links.new(b.outputs[0], mx.inputs[1]); sh.links.new(tr.outputs[0], mx.inputs[2]); 
if 'color' not in A: sh.links.new(mx.outputs[0], out.inputs[0])
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def target(im):
    for m in o.data.materials: t = m.node_tree; x = t.nodes.get('BK') or t.nodes.new('ShaderNodeTexImage'); x.name = 'BK'; x.image = im; t.nodes.active = x
def denoise(im, path):
    sc = bpy.data.scenes.new('dn'); cd = bpy.data.cameras.new('q'); co = bpy.data.objects.new('q', cd); sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x = sc.render.resolution_y = n; sc.render.engine = 'BLENDER_EEVEE'; ng = bpy.data.node_groups.new('dn', 'CompositorNodeTree'); sc.compositing_node_group = ng; ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    i = ng.nodes.new('CompositorNodeImage'); i.image = im; d = ng.nodes.new('CompositorNodeDenoise'); g = ng.nodes.new('NodeGroupOutput'); ng.links.new(i.outputs[0], d.inputs[0]); ng.links.new(d.outputs[0], g.inputs[0]); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.filepath = path; bpy.ops.render.render(write_still=True, scene=sc.name); r = bpy.data.images.load(path); v = np.empty(n * n * 4, np.float32); r.pixels.foreach_get(v); return v.reshape(n, n, 4)
def save(px, path):
    im = bpy.data.images.new('s', n, n); im.colorspace_settings.name = 'Non-Color'; q = np.ones((n, n, 4), np.float32); q[..., :3] = px; im.pixels.foreach_set(q.ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
for c in A[3:]:
    im = bpy.data.images.new('bk', n, n, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; target(im)
    if c == 'color':
        scene.light('sky'); S.cycles.samples = 24; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=12); v = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(v); v = v.reshape(n, n, 4)[..., :3]; v = np.clip(v, 0, 1); save(np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055), f'{OUT}{a}_color.png'); continue
    scene.light(c); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=12); im.filepath_raw = f'{OUT}raw_{a}_{c}.exr'; im.file_format = 'OPEN_EXR'; im.save()
    try: v = denoise(im, f'{OUT}dn_{a}_{c}.exr')
    except Exception as e: print('DENOISE FAIL', e); v = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(v); v = v.reshape(n, n, 4)
    l = v[..., 0] * .3 + v[..., 1] * .59 + v[..., 2] * .11; print('RANGE', a, c, np.percentile(l, [50, 90, 99, 99.9])); save(np.sqrt(np.clip(l / 4.0, 0, 1))[..., None].repeat(3, 2), f'{OUT}{a}_{c}.png')
