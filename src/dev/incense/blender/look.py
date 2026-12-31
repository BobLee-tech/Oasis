"""先摆进真场景里比样子：blender -b --python look.py -- <名字> <光>"""
import sys, os, math, bpy
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import incense as I
R = os.path.abspath(HERE + '/../../../..'); OUT = os.environ['OUT']; A = sys.argv[sys.argv.index('--') + 1:]
def cabin(color=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=R + '/docs/train/cabin21/cabin.glb')
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        p = o; a = 'props'
        while p:
            if p.name.split('.')[0] in ('room', 'near', 'table', 'props'): a = p.name.split('.')[0]; break
            p = p.parent
        o['from'] = a
        for m in o.data.materials:
            n = m.name.split('.')[0]; m.use_nodes = True; N = m.node_tree.nodes; N.clear(); L = m.node_tree.links; b = N.new('ShaderNodeBsdfPrincipled'); u = N.new('ShaderNodeOutputMaterial'); L.new(b.outputs[0], u.inputs[0])
            f = f'{R}/docs/train/cabin21/{a}_color.webp'; t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f, check_existing=True); m['a'] = a
            # glb 的 UV 上下是反的，导入时已翻过；贴图按 flipY=false 用，正好对上
            L.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .3 if n in ('brass', 'gilt', 'silver', 'porcelain', 'celadon', 'tablewood') else .8; b.inputs['Metallic'].default_value = 1 if color and n in ('brass', 'gilt', 'silver') else 0
            if n == 'shade': d = N.new('ShaderNodeBsdfTranslucent'); d.inputs[0].default_value = (.95, .80, .58, 1); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = .5; L.new(b.outputs[0], x.inputs[1]); L.new(d.outputs[0], x.inputs[2]); L.new(x.outputs[0], u.inputs[0])
def light(kind):
    """与 train/blender/scene.py 的四盏灯一字不差"""
    S = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0
    def add(t, loc, d, e, **k):
        l = bpy.data.lights.new(t, t); l.energy = e; [setattr(l, a, b) for a, b in k.items()]; o = bpy.data.objects.new(t, l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = V(d).to_track_quat('-Z', 'Y').to_euler()
    if kind in ('sky', 'all'): add('AREA', (-.03, 1.02, 1.42), (0, -1, -.16), 34, shape='RECTANGLE', size=2.0, size_y=1.05)
    if kind in ('high', 'all'): add('SUN', (0, 3, 3), (-.42, -1, -.74), 4.2, angle=.012)
    if kind == 'low': add('SUN', (0, 3, 2), (-.62, -1, -.37), 4.6, angle=.016)
    if kind == 'lamp': add('POINT', (-.372, .692, .74 + .175), (0, 0, -1), 3.4, shadow_soft_size=.022); add('AREA', (0, -.5, 2.40), (0, 0, -1), 5, shape='RECTANGLE', size=1.8, size_y=1.0)
def gpu(n):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in p.devices]; S.cycles.device = 'GPU'; S.cycles.samples = n; S.cycles.max_bounces = 7; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False
def cam(p, t, f, r):
    S = bpy.context.scene; c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); c.location = p; c.rotation_euler = (V(t) - V(p)).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(f); c.data.clip_start = .01; S.camera = c; S.render.resolution_x, S.render.resolution_y = r
VASE_BY = (.094, .018)
CAMS = dict(chip=((-.09, .44, .86), (-.158, .620, .760), 22, (1100, 800)), tall=((-.02, -.98, 1.21), (-.47, .42, 1.045), 48.9, (590, 1280)), home=((.14, -.55, 1.235), (-.230, .42, .930), 40, (1512, 860)), near=((-.06, .30, .93), (-.160, .640, .775), 24, (1100, 800)))
if __name__ == '__main__':
    cabin(); M = I.mats(); w = A[0]
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:  # 花瓶和花挪一步
        ids = {i for i, m in enumerate(o.data.materials) if m.name.split('.')[0] in ('celadon', 'stem', 'petal', 'yolk', 'bluef', 'leaf')}; vs = {v for p in o.data.polygons if p.material_index in ids for v in p.vertices}; d = o.matrix_world.inverted().to_3x3() @ V((*VASE_BY, 0))
        for v in vs: o.data.vertices[v].co += d
    I.place(True)
    gpu(64); S = bpy.context.scene; S.cycles.use_denoising = True; light(A[1]); S.world.node_tree.nodes['Background'].inputs[1].default_value = .5 if A[1] != 'lamp' else .02; S.view_settings.view_transform = 'AgX'
    for n in A[2].split(','):
        cam(*CAMS[n]); S.render.filepath = f'{OUT}/{A[0]}_{A[1]}_{n}.png'; bpy.ops.render.render(write_still=True)
