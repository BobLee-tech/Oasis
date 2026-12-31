"""八棵树的贴片：R 朝右多少、G 朝上多少、B 深浅与杂色、A 盖住多少。网页里按太阳方向现打光。"""
import bpy, math, random, os
import numpy as np
from mathutils import Vector as V, noise
OUT = os.environ.get('OUT', '/private/tmp/claude-501/s/295622414574/scratchpad/out/'); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'BLENDER_EEVEE'; S.render.film_transparent = True; S.render.resolution_x = 2048; S.render.resolution_y = 1024; S.view_settings.view_transform = 'Raw'; S.eevee.taa_render_samples = 32
m = bpy.data.materials.new('t'); m.use_nodes = True; N = m.node_tree.nodes; N.clear(); a = N.new('ShaderNodeVertexColor'); a.layer_name = 'c'; e = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(a.outputs[0], e.inputs[0]); m.node_tree.links.new(e.outputs[0], o.inputs[0])
vs = []; fs = []; cs = []
def leaf(p, n, s, b):
    t = V((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))); d = (n * .55 + V((random.gauss(0, .5), -1, random.gauss(0, .5)))).normalized(); x = d.cross(t).normalized(); y = d.cross(x); k = len(vs); w = s * .52
    vs.extend([p - y * s, p + x * w, p + y * s, p - x * w]); fs.append((k, k + 1, k + 2, k + 3)); cs.extend([(n.x * .5 + .5, n.z * .5 + .5, b, 1)] * 4)
def limb(a, b, ra, rb):
    k = len(vs); d = (b - a).normalized(); x = d.cross(V((0, 1, 0))).normalized(); y = d.cross(x); M = 8
    for p, r in ((a, ra), (b, rb)):
        for i in range(M): q = x * math.cos(i / M * 6.283) + y * math.sin(i / M * 6.283); vs.append(p + q * r); cs.append((q.x * .5 + .5, .25, 0, 1))
    for i in range(M): fs.append((k + i, k + (i + 1) % M, k + M + (i + 1) % M, k + M + i))
for t in range(8):
    random.seed(20 + t); cx = (t % 4 - 1.5) * 1.0; cz = (.25 if t < 4 else -.25) * 2 - .5; B = V((cx, 0, cz)); tall = t in (3, 6); blobs = []
    if tall:
        for i in range(9): h = .20 + i * .078; r = (.17 - .014 * i) * (1 + .15 * random.random()); blobs.append((B + V((random.uniform(-.03, .03), random.uniform(-.05, .05), h)), r, .85))
    else:
        n = random.randint(8, 12)
        for i in range(n): u = random.uniform(-1, 1); h = random.random(); blobs.append((B + V((u * .235 * (1 - h * .45), random.uniform(-.16, .16), .40 + h * .36 + random.uniform(-.03, .03))), random.uniform(.095, .155), .78))
    top = B + V((random.uniform(-.03, .03), 0, .46)); limb(B, top, .021, .012)
    for c, r, f in blobs: limb(B + (top - B) * random.uniform(.55, .95), c, .008, .004)
    mid = sum((b[0] for b in blobs), V()) / len(blobs)
    for c, r, f in blobs:
        for i in range(int(2600 * (r / .13) ** 2)):
            d = V((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); q = r * (1 + .22 * noise.noise((c + d * r) * 22)) * random.uniform(.80, 1.05); p = c + V((d.x * q, d.y * q, d.z * q * f)); n = (d * .75 + (p - mid).normalized() * .45 + V((random.gauss(0, .13), 0, random.gauss(0, .13)))).normalized(); deep = min(1, max(0, .5 + (p - mid).dot(V((0, -1, .7))) * 1.7)); leaf(p, n, random.uniform(.0055, .0105), .22 + .60 * deep + random.uniform(-.13, .18))
me = bpy.data.meshes.new('t'); me.from_pydata([tuple(v) for v in vs], [], fs); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array(cs, np.float32).ravel()); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('t', me))
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); c.data.type = 'ORTHO'; c.data.ortho_scale = 4; c.location = (0, -5, 0); c.rotation_euler = (math.pi / 2, 0, 0); S.camera = c; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = OUT + 'trees.png'; bpy.ops.render.render(write_still=True); print('TREES', len(fs))
