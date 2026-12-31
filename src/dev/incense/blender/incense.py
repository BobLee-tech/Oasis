"""沉香的器物，全部用代码捏。单位米；+Y 窗外（网页里是 -Z），桌面 z = .74。原点就是炉心的落点 AT。"""
import sys, os, math, random, bpy
from mathutils import Vector as V, noise
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '../../train/blender')]
from props import TOP, TAU, mat, mesh, lathe, tube, prof, smooth_path, face_up, mod_bevel
AT = (-.176, .660); A = 'incense'; LIFT = .0014  # 坐在桌布上，布有一点厚
CHIP = None  # 旁边那一小块沉香木收掉了（12-28，远看像碎渣）；要放回来写 (x, y, 斜度)
def fbm(p, o=5):
    s = 0; a = .5
    for _ in range(o): s += a * noise.noise(p); p = p * 2.03; a *= .5
    return s
def mats():
    """铜是栗壳色的老皮：棱上磨得亮一点、凹处沉一点；灰是细的；沉香木是浅木底子里一缕缕深褐的油线"""
    M = dict(bronze=mat('ibronze', (.150, .082, .044), .38, 1), ash=mat('iash', (.62, .595, .565), .95), stick=mat('istick', (.235, .135, .070), .9), aloes=mat('ialoes', (.46, .30, .165), .62))
    def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
    if M['bronze'].get('done'): return M
    N, L, b = nodes(M['bronze']); M['bronze']['done'] = 1; tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 95; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .62; L.new(tc.outputs['Object'], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .30; e[0].color = (.060, .034, .022, 1); e[1].position = .72; e[1].color = (.150, .088, .050, 1); L.new(n.outputs[0], r.inputs[0])
    g = N.new('ShaderNodeNewGeometry'); p = N.new('ShaderNodeValToRGB'); q = p.color_ramp.elements; q[0].position = .44; q[0].color = (.55, .55, .55, 1); q[1].position = .60; q[1].color = (1.7, 1.55, 1.35, 1); L.new(g.outputs['Pointiness'], p.inputs[0]); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(r.outputs[0], x.inputs[6]); L.new(p.outputs[0], x.inputs[7]); L.new(x.outputs[2], b.inputs['Base Color'])
    N, L, b = nodes(M['ash']); tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 620; n.inputs['Detail'].default_value = 5; L.new(tc.outputs['Object'], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .30; e[0].color = (.54, .515, .485, 1); e[1].position = .66; e[1].color = (.70, .675, .645, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    if not CHIP: return M
    N, L, b = nodes(M['aloes']); u = N.new('ShaderNodeTexCoord'); tn = N.new('ShaderNodeMapping'); tn.vector_type = 'TEXTURE'; tn.inputs['Location'].default_value = (CHIP[0], CHIP[1], TOP); tn.inputs['Rotation'].default_value = (0, .10, CHIP[2]); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (75, 620, 620); L.new(u.outputs['Object'], tn.inputs[0]); L.new(tn.outputs[0], mp.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .66; n.inputs['Distortion'].default_value = .5; L.new(mp.outputs[0], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .40; e[0].color = (.055, .026, .013, 1); e[1].position = .60; e[1].color = (.47, .30, .165, 1); k = r.color_ramp.elements.new(.50); k.color = (.17, .088, .042, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    return M
def burner(M, at=None, s=1.0):
    """筒身微鼓的小炉：口沿外撇一线，肩下一道弦纹，三只矮足"""
    x, y = at or AT; Z = TOP + LIFT + .0052 * s; k = lambda r, z, *c: (r * s, Z + z * s, *c)
    lathe('bronze', prof([k(0, .0016), k(.0180, .0012), k(.0262, .0046), k(.0304, .0120), k(.0310, .0190), k(.0288, .0262), k(.0268, .0296), k(.0272, .0318), k(.0296, .0338), k(.0301, .0346), k(.0297, .0353), k(.0282, .0350), k(.0262, .0326), k(.0258, .0300), k(.0262, .0250), k(.0240, .0200), k(0, .0190)], 7), M['bronze'], (x, y, 0), 112, A)
    for r, z in ((.0299, .0236), (.0294, .0250)): lathe('bronze', [((r + math.cos(a) * .00042) * s, Z + (z + math.sin(a) * .00042) * s) for a in (i / 10 * TAU for i in range(11))], M['bronze'], (x, y, 0), 112, A)
    for i in range(3):
        a = i / 3 * TAU - math.pi / 2 + .22; c = V((x + math.cos(a) * .0205 * s, y + math.sin(a) * .0205 * s, 0)); o = V((math.cos(a), math.sin(a), 0))
        tube('bronze', [c + o * dx * s + V((0, 0, TOP + LIFT + z * s)) for dx, z in ((-.0010, .0092), (.0008, .0070), (.0016, .0046), (.0016, .0022), (.0018, .0006), (.0018, 0))], [r * s for r in (.0068, .0062, .0050, .0039, .0036, .0033)], M['bronze'], A, 22)
    return Z
def ash(M, at, Z, s=1.0):
    """压过的香灰：中间拱起，一道道灰押的纹从中心散开，表面有细颗粒"""
    x, y = at; R = .0262 * s; N, K = 160, 44; vs = [(x, y, Z + .0322 * s)]; fs = []
    for j in range(1, K + 1):
        u = j / K; r = R * u
        for i in range(N):
            a = i / N * TAU; ridge = (.5 + .5 * math.cos(a * 32)) ** .7 * .00042 * min(1, max(0, (u - .20) / .12)) * min(1, max(0, (.90 - u) / .06)); g = noise.noise(V((math.cos(a) * r, math.sin(a) * r, 0)) * 900) * .00006
            vs.append((x + math.cos(a) * r, y + math.sin(a) * r, Z + (.0272 + .0050 * (1 - u ** 2.2)) * s + ridge * s + g))
    fs += [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)]
    for j in range(K - 1):
        for i in range(N): p = 1 + j * N + i; q = 1 + j * N + (i + 1) % N; fs.append((p, p + N, q + N, q))
    face_up(mesh('ash', vs, fs, M['ash'], True, A)); return Z + .0322 * s
def stick(M, a, b, r=.00085): return tube('stick', [V(a).lerp(V(b), i / 24) for i in range(25)], r, M['stick'], A, 12)
def chip(M):
    """一小块沉香：顺着木纹劈开的，两头朽得参差，面上有刀走过的浅槽"""
    x0, y0, rot = CHIP; L, W, H = .0140, .0062, .0044; ca, sa = math.cos(rot), math.sin(rot); N, K = 90, 56; vs = []
    for i in range(N + 1):
        u = (i / N - .5) * 2; end = max(0, 1 - abs(u) ** 7) ** .5; w = W * (.72 + .34 * fbm(V((u * 1.3, 3.1, 0))) + .22 * (1 - u) * .5) * (.25 + .75 * end); h = H * (.80 + .5 * fbm(V((u * 1.7, 9.4, 2)))) * (.30 + .70 * end)
        for j in range(K):
            a = j / K * TAU; c, s_ = math.cos(a), math.sin(a); q = (abs(c) ** 5 + abs(s_) ** 5) ** -.2  # 方里带圆
            y, z = c * q * w, s_ * q * h; g = fbm(V((u * 1.1, y * 420, z * 420)), 4) * .0011 + fbm(V((u * 7, y * 900, z * 900)), 3) * .00035; f = 1 + g / max(1e-4, math.hypot(y, z)); jag = noise.noise(V((y * 700, z * 700, 5 if u > 0 else 8))) * .0017 * (abs(u) ** 6)
            y *= f; z *= f; X = u * L + math.copysign(jag, u) + z * .12; vs.append((x0 + X * ca - y * sa, y0 + X * sa + y * ca, z))
    lo = min(v[2] for v in vs); vs = [(a, b, c - lo + TOP + LIFT - .0002) for a, b, c in vs]
    fs = [(i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j) for i in range(N) for j in range(K)] + [tuple(range(K)), tuple(range(N * K, N * K + K))]
    return mesh('aloes', vs, fs, M['aloes'], True, A)
def place(sticks=False):
    """炉、灰、一小块沉香木。香本身会越烧越短，留给网页去画（sticks 只在看样子时开）"""
    M = mats(); Z = burner(M); h = ash(M, AT, Z); CHIP and chip(M)
    if sticks: stick(M, (*AT, h - .004), (AT[0] + .001, AT[1], h + .058))
    print('INCENSE ash top', h)
