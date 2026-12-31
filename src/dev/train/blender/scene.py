"""blender -b --python scene.py -- preview | bake <atlas> <light> | export"""
import sys, os, math, bpy
import numpy as np
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE.replace('train-lab', 'train')]
import girl, hair, props as K, desk as D_, incense
A = sys.argv[sys.argv.index('--') + 1:]; OUT = os.environ.get('OUT', '/private/tmp/claude-501/s/295622414574/scratchpad/out/'); os.makedirs(OUT, exist_ok=True)
S = bpy.context.scene
def light(kind):
    """四盏灯各烘一遍，网页里按天气与时辰配色配量：sky 天光 / high 高日 / low 斜阳 / lamp 台灯"""
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0
    def add(t, loc, d, e, **k):
        l = bpy.data.lights.new(t, t); l.energy = e; [setattr(l, a, b) for a, b in k.items()]; o = bpy.data.objects.new(t, l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = V(d).to_track_quat('-Z', 'Y').to_euler(); return o
    if kind in ('sky', 'all'): add('AREA', (-.03, 1.02, 1.42), (0, -1, -.16), 34, shape='RECTANGLE', size=2.0, size_y=1.05)
    if kind in ('high', 'all'): add('SUN', (0, 3, 3), (-.42, -1, -.74), 4.2, angle=.012)
    if kind == 'low': add('SUN', (0, 3, 2), (-.62, -1, -.37), 4.6, angle=.016)
    if kind in ('lamp',): add('POINT', (*D_.LAMP, K.TOP + .175), (0, 0, -1), 3.4, shadow_soft_size=.022); add('AREA', (0, -.5, 2.40), (0, 0, -1), 5, shape='RECTANGLE', size=1.8, size_y=1.0)
def cam(p, t, f, r):
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); c.location = p; c.rotation_euler = (V(t) - V(p)).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(f); c.data.clip_start = .01; S.camera = c; S.render.resolution_x, S.render.resolution_y = r
def gpu(n):
    S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in p.devices]; S.cycles.device = 'GPU'; S.cycles.samples = n; S.cycles.max_bounces = 7; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False
def make():
    bpy.ops.wm.read_factory_settings(use_empty=True); global S; S = bpy.context.scene
    K.room(); D_.table(); D_.cloth(); K.turntable(*D_.GRAM); K.cup(D_.CUP, D_.CUP_TURN); sh = K.lamp(D_.LAMP); D_.flowers(); K.crate(*D_.CRATE[:2]); D_.turn_crate(); incense.place()
    g = girl.build(); girl.highneck(g[0]); lk = girl.flat('awan_lock', (.52, .76, .93)); M = girl.headm(g[0]); body = next(o for o in bpy.data.objects if o.name.startswith('Body'))
    _, e = hair.braid(g[1], body, girl.flat('awan_braid', (.52, .76, .93)), M); girl.bow(e, girl.flat('awan_ribbon', (.10, .15, .23))); girl.pin(g[0], hair.build(girl.SK, lk, M)); girl.collar(g[0], girl.flat('awan_collar', (.62, .635, .645))); return g, sh
if __name__ == '__main__':
    g, shade = make(); W = g[1]
    if A[0] == 'preview':
        gpu(96); S.cycles.use_denoising = True; light(A[1]); S.world.node_tree.nodes['Background'].inputs[1].default_value = .9 if A[1] != 'lamp' else .02
        # 灯罩透光
        n = bpy.data.materials['shade'].node_tree.nodes['Principled BSDF']; n.inputs['Emission Color'].default_value = (1, .62, .28, 1); n.inputs['Emission Strength'].default_value = 2.5 if A[1] == 'lamp' else .3
        for m in bpy.data.materials:
            if m.get('metal'): m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1
        S.view_settings.view_transform = 'AgX'
        for name, p, t, f, r in [('wide', (.14, -.52, 1.215), (-.262, .42, .966), 37.5, (1080, 645)), ('music', (.27, -.20, 1.26), (.27, .62, .93), 41, (1080, 645)), ('desk', (-.02, -.42, 1.35), (-.02, .24, .78), 42, (1100, 810))]:
            if len(A) > 2 and A[2] != name: continue
            cam(p, t, f, r); S.render.filepath = f'{OUT}{name}_{A[1]}.png'; bpy.ops.render.render(write_still=True)

    ATL = ('room', 'near', 'table', 'props', 'incense'); L4 = ('sky', 'high', 'low', 'lamp'); BL = OUT + 'baked.blend'
    if A[0] == 'prep':
        # 应用修改器、按图集并件、展 UV；她只当遮挡物，不发光
        grey = girl.flat('occ', (.55, .48, .43)); D = bpy.context.evaluated_depsgraph_get(); gobs = [o for o in bpy.data.objects if o.name.startswith(('Body', 'Face', 'lock', 'pinA', 'pinB', 'pinC', 'pinD', 'collar', 'braid', 'tail'))]
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('atlas')]:
            m = bpy.data.meshes.new_from_object(o.evaluated_get(D)); mw = o.matrix_world.copy(); o.modifiers.clear(); o.data = m; o.parent = None; o.matrix_world = mw
        if len(A) > 1 and A[1] == 'girl': [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type == 'MESH' and o.get('atlas')]  # 只改了她：不碰车厢
        for a in ATL if len(A) < 2 else ():
            obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('atlas') == a]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); o = bpy.context.object; o.name = a; [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers) if u.name != 'lm']; o.data.uv_layers.get('lm') or o.data.uv_layers.new(name='lm'); keep = [i for i, m in enumerate(o.data.materials) if m.name == 'curtain']
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT')
            for i in keep: o.active_material_index = i; bpy.ops.object.material_slot_select()
            bpy.ops.mesh.select_all(action='INVERT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0016, area_weight=.2, scale_to_bounds=False); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0016); bpy.ops.object.mode_set(mode='OBJECT'); print('ATLAS', a, len(o.data.polygons))
        if len(A) < 2: bpy.ops.wm.save_as_mainfile(filepath=BL)
        if os.environ.get('ONLYCAB'): bpy.ops.object.select_all(action='DESELECT'); [bpy.data.objects[a].select_set(True) for a in ATL]; bpy.ops.export_scene.gltf(filepath=OUT + 'cabin.glb', use_selection=True, export_format='GLB', export_animations=False, export_materials='EXPORT', export_image_format='NONE', export_extras=True); sys.exit(0)
        # 她单独导出：骨架、表情都留着
        bpy.ops.object.select_all(action='DESELECT'); g[0].select_set(True); [o.select_set(True) for o in gobs]
        for o in gobs:
            if o.type == 'CURVE': bpy.context.view_layer.objects.active = o
        cur = [o for o in gobs if o.type == 'CURVE']
        if cur: bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in cur]; bpy.context.view_layer.objects.active = cur[0]; bpy.ops.object.convert(target='MESH')
        for key, bone in (('braid', 'J_Bip_C_Head'), ('tail', 'J_Bip_C_Head'), ('lock', 'J_Bip_C_Head'), ('pin', 'J_Bip_C_Head'), ('collar', 'J_Bip_C_Neck')):
            q = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith(key)]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in q]; bpy.context.view_layer.objects.active = q[0]; bpy.ops.object.join(); q[0].name = 'x_' + key
        # 遮蔽烘进顶点色：发里、领下、袖弯的暗处
        S.world = S.world or bpy.data.worlds.new('w'); gpu(128); S.world.light_settings.distance = .11
        for o in [o for o in bpy.data.objects if o.name.startswith(('Body', 'Face'))]:
            ca = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = ca; o.data.color_attributes.render_color_index = 0; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); v = [c.color[0] for c in ca.data]; print('AO', o.name, min(v), sum(v) / len(v), max(v))
        hair.shade([bpy.data.objects[n] for n in ('x_lock', 'x_braid', 'x_collar', 'x_pin')], [o for o in bpy.data.objects if o.name.startswith(('Body', 'Face', 'x_lock', 'x_braid', 'x_collar', 'x_pin'))])
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in bpy.data.objects if o == g[0] or o.name.startswith(('Body', 'Face', 'x_'))]
        bpy.ops.export_scene.gltf(filepath=OUT + 'awan.glb', use_selection=True, export_format='GLB', export_animations=False, export_morph_normal=False, export_apply=False, export_current_frame=True, export_rest_position_armature=False, export_image_format='WEBP', export_image_quality=92, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
        if len(A) > 1: sys.exit(0)
        bpy.ops.object.select_all(action='DESELECT'); [bpy.data.objects[a].select_set(True) for a in ATL]; bpy.ops.export_scene.gltf(filepath=OUT + 'cabin.glb', use_selection=True, export_format='GLB', export_animations=False, export_materials='EXPORT', export_image_format='NONE', export_extras=True)
