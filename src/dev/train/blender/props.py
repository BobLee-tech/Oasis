"""车厢与桌上的物件，全部用代码捏。单位米；+Y 窗外，桌面 z = .74。"""
import bpy, math, random
PI_ = math.pi
import bmesh
from mathutils import Vector as V
TOP = .74; TAU = 2 * math.pi
def mat(name, col=(.5, .5, .5), rough=.6, metal=0, kind=None, col2=None, scale=1.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; m['rough'] = rough; m['metal'] = metal
    if kind:
        tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); rp = N.new('ShaderNodeValToRGB'); c2 = col2 or tuple(c * .5 for c in col); rp.color_ramp.elements[0].color = (*c2, 1); rp.color_ramp.elements[1].color = (*col, 1); L.new(rp.outputs[0], b.inputs['Base Color'])
        if kind == 'wood':
            mp.inputs['Scale'].default_value = (1.6 * scale, 16 * scale, 16 * scale); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .62; n.inputs['Distortion'].default_value = 1.1; L.new(mp.outputs[0], n.inputs[0]); rp.color_ramp.elements[0].position = .33; rp.color_ramp.elements[1].position = .68; L.new(n.outputs[0], rp.inputs[0])
        if kind == 'cloth':
            n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 90 * scale; n.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], n.inputs[0]); rp.color_ramp.elements[0].position = .30; rp.color_ramp.elements[1].position = .70; L.new(n.outputs[0], rp.inputs[0])
        if kind == 'leaves':  # 书口：一张张纸的边
            n = N.new('ShaderNodeTexWave'); n.bands_direction = 'Z'; n.inputs['Scale'].default_value = 330; n.inputs['Distortion'].default_value = .9; n.inputs['Detail Scale'].default_value = 6; L.new(tc.outputs['Object'], n.inputs[0]); rp.color_ramp.elements[0].position = .02; rp.color_ramp.elements[1].position = .42; L.new(n.outputs[0], rp.inputs[0])
        if kind == 'paper':
            n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 26 * scale; n.inputs['Detail'].default_value = 8; L.new(tc.outputs['Object'], n.inputs[0]); rp.color_ramp.elements[0].position = .30; rp.color_ramp.elements[1].position = .62; L.new(n.outputs[0], rp.inputs[0])
    return m
def mesh(name, vs, fs, m, smooth=True, atlas='props'):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); o['atlas'] = atlas
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: [setattr(p, 'use_smooth', True) for p in me.polygons]
    return o
def face_up(o):
    """薄片的正面朝上：烘出来才不黑"""
    if sum(p.normal.z * p.area for p in o.data.polygons) < 0: o.data.flip_normals()
    return o
def mod_bevel(o, w, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); n.keep_sharp = True; return o
def box(name, a, b, m, bev=.004, atlas='props', seg=3, rot=0):
    c = [(x + y) / 2 for x, y in zip(a, b)]; h = [(y - x) / 2 for x, y in zip(a, b)]; vs = [(sx * h[0], sy * h[1], sz * h[2]) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]; o = mesh(name, vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False, atlas); o.location = c; o.rotation_euler[2] = rot; return mod_bevel(o, bev, seg) if bev else o
def lathe(name, prof, m, at=(0, 0, 0), N=64, atlas='props', wob=None):
    vs = []; fs = []; K = len(prof)
    for i in range(N):
        a = i / N * TAU
        for r, z in prof:
            q = r * (wob(a, z) if wob else 1); vs.append((math.cos(a) * q, math.sin(a) * q, z))
    for i in range(N):
        for j in range(K - 1): fs.append((i * K + j, ((i + 1) % N) * K + j, ((i + 1) % N) * K + j + 1, i * K + j + 1))
    o = mesh(name, vs, fs, m, True, atlas); o.location = at; return o
def tube(name, pts, rad, m, atlas='props', N=14):
    P = [V(p) for p in pts]; vs = []; fs = []; n = None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); n = (n - d * n.dot(d)).normalized() if n else d.orthogonal().normalized(); b = d.cross(n); r = rad[i] if hasattr(rad, '__len__') else rad
        vs += [p + (n * math.cos(a) + b * math.sin(a)) * r for a in (k / N * TAU for k in range(N))]
    for i in range(len(P) - 1):
        for k in range(N): fs.append((i * N + k, i * N + (k + 1) % N, (i + 1) * N + (k + 1) % N, (i + 1) * N + k))
    fs += [tuple(range(N)), tuple(range((len(P) - 1) * N, len(P) * N))]; return mesh(name, vs, fs, m, True, atlas)
def smooth_path(pts, n):
    P = [V(p) for p in pts]; out = []
    for i in range(n + 1):
        x = i / n * (len(P) - 1); k = min(int(x), len(P) - 2); f = x - k; p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]; out.append(.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return out

def prof(pts, n=9):
    """旋成体的轮廓：控制点之间走圆顺的曲线；写成三元组的点是棱，不抹圆"""
    out = []; run = []
    def flush():
        if len(run) > 1: q = smooth_path([(r, z, 0) for r, z in run], (len(run) - 1) * n); out.extend((max(0, v.x), v.y) for v in (q if not out else q[1:]))
        elif run and not out: out.append(run[0])
    for p in pts:
        run.append(p[:2])
        if len(p) > 2: flush(); run = [p[:2]]
    flush(); return out

WIN = (-.92, .86, .90, 1.80)  # x0 x1 z0 z1
def rrect(x0, x1, z0, z1, r, n=10):
    out = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        out += [(cx + math.cos(math.radians(a0 + 90 * i / n)) * r, cz + math.sin(math.radians(a0 + 90 * i / n)) * r) for i in range(n + 1)]
    return out
def frame(name, d0, d1, y0, y1, m, r=.09, bev=.004):
    """沿窗洞一圈的框：洞口往外 d0..d1，进深 y0..y1"""
    x0, x1, z0, z1 = WIN; A = rrect(x0 - d0, x1 + d0, z0 - d0, z1 + d0, r + d0); B = rrect(x0 - d1, x1 + d1, z0 - d1, z1 + d1, r + d1); n = len(A); vs = [(x, y0, z) for x, z in A] + [(x, y0, z) for x, z in B] + [(x, y1, z) for x, z in A] + [(x, y1, z) for x, z in B]; fs = []
    for i in range(n):
        j = (i + 1) % n; fs += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j), (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    return mod_bevel(mesh(name, vs, fs, m, False, 'near'), bev, 3)

AT = lambda s: "near" if s < 0 else "room"  # 看得见的那一边单独一张图，分得到更多像素
def room():
    wood = mat('wallwood', (.60, .385, .225), .42, 0, 'wood', (.43, .245, .130), .8); cream = mat('cream', (.86, .83, .76), .7, 0, 'paper', (.82, .78, .70)); brass = mat('brass', (.80, .55, .24), .26, 1); velvet = mat('velvet', (.360, .405, .425), .9, 0, 'cloth', (.285, .325, .345)); cur = mat('curtain', (.88, .85, .78), .85, 0, 'cloth', (.80, .76, .68), 1.5); floor = mat('floor', (.20, .10, .05), .5, 0, 'wood', (.09, .04, .02))
    x0, x1, z0, z1 = WIN; y = .80
    # 窗墙：洞口用四块拼＋圆角框盖住
    box('w_low', (-1.9, y, 0), (1.9, y + .10, z0 - .004), wood, 0, 'near'); box('w_top', (-1.9, y, z1 + .004), (1.9, y + .10, 2.45), cream, 0, 'room'); box('w_l', (-1.9, y, z0 - .004), (x0 - .004, y + .10, z1 + .004), cream, 0, 'room'); box('w_r', (x1 + .004, y, z0 - .004), (1.9, y + .10, z1 + .004), cream, 0, 'room')
    frame('f_wood', -.004, .085, y - .030, y + .02, wood, .10, .010); frame('f_in', -.030, .004, y - .012, y + .10, wood, .09, .004); frame('f_brass', -.036, -.018, y + .012, y + .030, brass, .085, .003)
    box('sill', (x0 - .10, y - .075, z0 - .085), (x1 + .10, y + .01, z0 - .055), wood, .010, 'near')
    for i in range(9): X = -1.72 + i * .43; box(f'panel{i}', (X - .185, y - .016, .12), (X + .185, y + .01, z0 - .13), wood, .012, 'near')
    box('rail', (-1.9, y - .024, z1 + .125), (1.9, y + .01, z1 + .150), wood, .006, 'room'); box('ceil', (-1.9, -2.2, 2.45), (1.9, .9, 2.5), cream, 0, 'room'); box('floor', (-1.9, -2.2, -.05), (1.9, .9, 0), floor, 0, 'room'); box('back', (-1.9, -2.3, 0), (1.9, -2.2, 2.5), wood, 0, 'room'); box('sideL', (-2, -2.3, 0), (-1.9, .9, 2.5), wood, 0, 'room'); box('sideR', (1.9, -2.3, 0), (2, .9, 2.5), wood, 0, 'room')
    # 座椅：右边坐着她，左边空着
    for s in (-1, 1):
        a, b = sorted((s * .60, s * 1.16)); box('seat', (a, -.36, .34), (b, .765, .560), velvet, .045, AT(s), 6); box('plinth', (a + .03, -.33, 0), (b - .03, .765, .35), wood, .004, 'room'); a, b = sorted((s * 1.10, s * 1.27)); box('backrest', (a + (.018 if s > 0 else 0), -.36, .40), (b - (.018 if s < 0 else 0), .765, 1.335), velvet, .012, AT(s), 4); a, b = sorted((s * 1.085, s * 1.285)); box('cap', (a, -.38, 1.325), (b, .775, 1.375), wood, .018, AT(s), 5)
        # 靠背：一整面绒，五道竖槽绷出来的软包，槽口有细褶；头枕巾顺着软包垂下来
        Y0, Y1, Z0, Z1, NC = -.352, .757, .545, 1.326, 5
        def puff(yy, zz):
            f = (yy - Y0) / (Y1 - Y0) * NC; c = f - math.floor(f); q = abs(2 * c - 1); e = min(1, max(0, (Z1 - zz) / .055)) ; e2 = min(1, max(0, (zz - Z0) / .06)); ed = min(1, (yy - Y0) / .03, (Y1 - yy) / .03); pk = math.sin(zz * 61 + math.floor(f) * 2.1) * math.sin(zz * 23 + 1.3 * math.floor(f))
            return (.034 * (1 - q ** 3.4) ** .62 * (e * (2 - e)) ** .5 * (e2 * (2 - e2)) ** .5 + .0022 * pk * q ** 5 * (1 - q)) * max(.02, ed * (2 - ed)) ** .5 + .006 * math.exp(-((zz - .82) / .16) ** 2)
        U, W_ = 200, 60; vs = []; fs = []
        for j in range(W_ + 1):
            for i in range(U + 1): yy = Y0 + (Y1 - Y0) * i / U; zz = Z0 + (Z1 - Z0) * j / W_; vs.append((s * (1.122 - puff(yy, zz)), yy, zz))
        for j in range(W_):
            for i in range(U): k = j * (U + 1) + i; fs.append((k, k + 1, k + U + 2, k + U + 1))
        o = mesh('chan', vs, fs, velvet, True, AT(s))
        if sum(p.normal.x * p.area for p in o.data.polygons) * s > 0: o.data.flip_normals()
        for k in range(1, NC): yy = Y0 + (Y1 - Y0) * k / NC; tube('pipe', [(s * 1.1175, yy, Z0 + (Z1 - Z0) * t / 24) for t in range(25)], .0032, velvet, AT(s), N=8)
        lace = mat('linen', (.90, .88, .83), .9, 0, 'cloth', (.84, .82, .76), 2); U, W_ = 150, 44; ya, yb = -.045, .455; vs = []; fs = []
        for j in range(W_ + 1):
            v = j / W_
            for i in range(U + 1):
                u = i / U; yy = ya + (yb - ya) * u; hem = .011 * abs(math.sin(u * math.pi * 14)) ** .75; zz = 1.329 - v * (.176 + hem + .004 * math.sin(u * 7 + 1)); lay = .0034 + .0075 * v ** 1.6 * (.5 + .5 * math.sin(u * 15 + 1.7 * v)) + .004 * v * (abs(2 * u - 1) ** 6); st = -.0006 if .80 < v < .815 or .845 < v < .86 else 0
                sm = sum(puff(yy + d, zz) for d in (-.03, -.015, 0, .015, .03)) / 5; vs.append((s * (1.122 - max(puff(yy, zz), sm) - lay - st), yy, zz))
        for j in range(W_):
            for i in range(U): k = j * (U + 1) + i; fs.append((k, k + 1, k + U + 2, k + U + 1))
        o = mesh('linen', vs, fs, lace, True, AT(s))
        if sum(p.normal.x * p.area for p in o.data.polygons) * s > 0: o.data.flip_normals()
    # 窗帘：两幅，向两边束起
    for s, X in ((-1, x0 - .02), (1, x1 + .03)):
        # 顶上捏成一褶一褶，往下褶子自己走，到束腰处收拢、再松开
        U, W_ = 260, 76; vs = []; uv = []; fs = []; NP = 8; rnd = random.Random(5 + s); wd = [rnd.uniform(-.6, .6) for _ in range(NP + 3)]; am = [rnd.uniform(.72, 1.15) for _ in range(NP + 3)]
        sm = lambda a, u: (lambda k, f: a[k] * (1 - f) + a[k + 1] * f)(int(u * NP), (lambda f: f * f * (3 - 2 * f))(u * NP - int(u * NP)))
        for j in range(W_ + 1):
            t = j / W_; z = 1.945 - t * 1.16; g = math.exp(-((t - .60) / (.17 if t < .60 else .13)) ** 2); hd = math.exp(-t / .05); w = .250 - .150 * g + .015 * t; off = -.018 - .058 * g
            for i in range(U + 1):
                u = i / U; ph = u * TAU * NP + sm(wd, u) * (.4 + 1.1 * t) + .25 * math.sin(t * 5 + u * 6); c = math.cos(ph); d = (.0235 * sm(am, u) * (1 - .30 * g) * (1 - .35 * hd)) * (1 + .10 * math.sin(t * 9 + u * 21) * (1 - g)); lean = .0055 * math.sin(2 * ph) * (1 - .6 * g)
                vs.append((X + s * (off + (u - .5) * w + lean), y - .120 - c * d + .005 * g * math.sin(u * 40 + t * 60) * math.exp(-((t - .60) / .05) ** 2), z - .006 * (1 - abs(2 * u - 1)) * g)); uv.append((u * .62 + (0 if s < 0 else .7), 1.16 * (1 - t)))
        for j in range(W_):
            for i in range(U): k = j * (U + 1) + i; fs.append((k, k + 1, k + U + 2, k + U + 1))
        o = mesh('curtain', vs, fs, cur, True, AT(s))
        if sum(p.normal.y * p.area for p in o.data.polygons) > 0: o.data.flip_normals()
        ul = o.data.uv_layers.new(name='lm')
        for l in o.data.loops: ul.data[l.index].uv = uv[l.vertex_index]
        zt = 1.945 - .60 * 1.16; cx = X - s * .075; vs = []; M = 72  # 绑带：一条布，整圈裹住束腰，松端垂在里侧
        for i in range(M):
            a = i / M * TAU
            for h, o in ((-.013, 0), (-.010, .0022), (.010, .0022), (.013, 0)): vs.append((cx + math.cos(a) * (.060 + o), y - .120 + math.sin(a) * (.032 + o), zt + h + .010 * math.sin(a) * -1 + .003 * math.cos(a * 2)))
        tie = mat('tiecloth', (.40, .45, .48), .8); mesh('tie', vs, [(i * 4 + k, (i + 1) % M * 4 + k, (i + 1) % M * 4 + k + 1, i * 4 + k + 1) for i in range(M) for k in range(3)], tie, True, AT(s))
        if 0: tube('tie', smooth_path([(X + s * (-.145), y - .108, zt + .010), (X + s * (-.10), y - .158, zt - .006), (X + s * (-.03), y - .158, zt - .004), (X + s * .02, y - .106, zt + .012)], 22), .0085, mat('tiecloth', (.40, .45, .48), .8), 'room')
    tube('crod', [(-1.35, y - .118, 1.965), (1.32, y - .118, 1.965)], .009, brass, 'room')
    # 行李网架的一角
    for k in range(4): tube('rack', [(-1.88, y - .10 - k * .075, 2.13), (1.88, y - .10 - k * .075, 2.13)], .0085, brass, 'room')

def table():
    wood = mat('tablewood', (.64, .41, .235), .24, 0, 'wood', (.45, .255, .130), 1.0); brass = mat('brass', (.80, .55, .24), .26, 1)
    x, y0, y1, r = .50, -.16, .795, .075; pts = [(-x, y1), (-x, y0 + r)] + [(-x + r - math.cos(a) * r, y0 + r - math.sin(a) * r) for a in (i / 12 * math.pi / 2 for i in range(1, 13))] + [(x - r + math.sin(a) * r, y0 + r - math.cos(a) * r) for a in (i / 12 * math.pi / 2 for i in range(0, 13))] + [(x, y1)]
    n = len(pts); vs = [(px, py, TOP) for px, py in pts] + [(px, py, TOP - .034) for px, py in pts]; o = mesh('tabletop', vs, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], wood, False, 'table'); mod_bevel(o, .006, 4)
    b = [V((px, py)) for px, py in pts[1:-1]]; tube('edge', [(p.x * 1.0025, p.y - (.0012 if p.y < 0 else 0), TOP - .017) for p in b], .0045, brass, 'table', 10); box('leg', (-.045, -.02, 0), (.045, .07, TOP - .03), wood, .01, 'room')

def turntable(cx=.345, cy=.590, rot=-.16):
    """小木匣唱机：匣、转盘、唱臂座、黄铜喇叭。唱片与唱臂会动，单独成件（mv_ 开头，不进烘焙图）"""
    wd = mat('boxwood', (.42, .205, .100), .30, 0, 'wood', (.25, .105, .048), 2.0); brass = mat('brass', (.80, .55, .24), .26, 1); blk = mat('ink', (.02, .02, .022), .35); felt = mat('felt', (.055, .13, .11), .95, 0, 'cloth', (.035, .09, .075), 2); obs = []; Z = TOP
    obs += [box('t_base', (-.158, -.148, Z), (.158, .148, Z + .014), wd, .005), box('t_box', (-.148, -.138, Z + .012), (.148, .138, Z + .082), wd, .008, seg=4), box('t_rim', (-.153, -.143, Z + .080), (.153, .143, Z + .090), wd, .004)]
    for sx in (-1, 1):
        for sy in (-1, 1): obs.append(lathe('foot', [(0, Z - .0), (.010, Z), (.012, Z + .004), (.009, Z + .006)], brass, (sx * .138, sy * .128, 0), 20))
    obs.append(lathe('t_plat', [(.0, Z + .099), (.118, Z + .099), (.121, Z + .097), (.121, Z + .092), (.115, Z + .090)], brass, (-.018, -.006, 0), 96)); obs.append(lathe('t_felt', [(0, Z + .1002), (.116, Z + .1002), (.1165, Z + .099)], felt, (-.018, -.006, 0), 64)); obs.append(lathe('t_pin', prof([(0, Z + .1086), (.0014, Z + .1082), (.0022, Z + .1068), (.0024, Z + .1000)], 5), brass, (-.018, -.006, 0), 32))
    for (a, b) in (((-.128, -.1400, Z + .020), (.128, -.1360, Z + .0265)), ((-.128, -.1400, Z + .0675), (.128, -.1360, Z + .074)), ((-.128, -.1400, Z + .0265), (-.1215, -.1360, Z + .0675)), ((.1215, -.1400, Z + .0265), (.128, -.1360, Z + .0675))): obs.append(box('t_mould', a, b, wd, 0))
    for sx in (-1, 1):
        for sy in (-1, 1): obs.append(lathe('t_col', prof([(.0095, Z + .014, 0), (.0095, Z + .019), (.0062, Z + .024), (.0074, Z + .046), (.0062, Z + .068), (.0095, Z + .074), (.0095, Z + .081, 0)], 5), wd, (sx * .1435, sy * .1335, 0), 24))
    # 臂座在右后角，喇叭从这里长出来
    A = V((.118, .105, 0)); obs.append(lathe('t_post', prof([(0, Z + .1140), (.0100, Z + .1140), (.0112, Z + .1130), (.0112, Z + .1118, 0), (.0094, Z + .1108, 0), (.0084, Z + .1060), (.0098, Z + .1000), (.0150, Z + .0955), (.0182, Z + .0935), (.0186, Z + .0918), (.0186, Z + .0895)], 6), brass, A, 64)); obs.append(box('t_plate', (.010, -.1405, Z + .035), (.050, -.1365, Z + .053), brass, .001)); obs.append(tube('crank', smooth_path([(.150, -.02, Z + .045), (.176, -.02, Z + .045), (.182, -.02, Z + .036), (.182, -.02, Z - .0 + .012)], 16), .0032, brass)); obs.append(lathe('knob', [(0, 0), (.007, .001), (.0085, .012), (.006, .022), (0, .023)], blk, (.182, -.02, Z + .004), 20))
    path = smooth_path([(A.x, A.y, Z + .1352), (A.x + .004, A.y + .020, Z + .185), (A.x + .002, A.y + .034, Z + .245), (A.x - .018, A.y + .024, Z + .300), (A.x - .056, A.y - .014, Z + .322), (A.x - .100, A.y - .058, Z + .338)], 110)
    for _ in range(260): path = [path[0]] + [(path[i - 1] + path[i] * 2 + path[i + 1]) / 4 for i in range(1, len(path) - 1)] + [path[-1]]
    vs = []; fs = []; N = 160; n = None; M = len(path)
    for i, p in enumerate(path):
        t = i / (M - 1); d = (path[min(i + 1, M - 1)] - path[max(i - 1, 0)]).normalized(); n = (n - d * n.dot(d)).normalized() if n else d.orthogonal().normalized(); b = d.cross(n); r = .0075 + .011 * t + .108 * max(0, (t - .30) / .70) ** 3.1; fl = max(0, (t - .55) / .45)
        for k in range(N): a = k / N * TAU; w4 = (math.cos(a * 4) ** 2 + .012) ** .5; q = r * (1 + fl * fl * (3 - 2 * fl) * .062 * (w4 - .55)); back = d * (.013 * fl ** 5 * w4); vs.append(p + (n * math.cos(a) + b * math.sin(a)) * q - back)
    for i in range(M - 1):
        for k in range(N): fs.append((i * N + k, i * N + (k + 1) % N, (i + 1) * N + (k + 1) % N, (i + 1) * N + k))
    h = mesh('horn', vs, fs, brass); s = h.modifiers.new('s', 'SOLIDIFY'); s.thickness = .0012; obs.append(h)
    rim = [vs[(M - 1) * N + k] for k in list(range(N)) + [0]]; obs.append(tube('hornrim', rim, .0024, brass, N=8))
    root = bpy.data.objects.new('turntable', None); bpy.context.scene.collection.objects.link(root)
    for o in obs: o.parent = root
    root.location = (cx, cy, 0); root.rotation_euler[2] = rot; return root

def book(cx=.060, cy=.330, rot=.10):
    """摊开的书：封皮、两叠书页；最上面两面纸和翻动的那页由网页画"""
    cl = mat('bookcloth', (.055, .115, .165), .8, 0, 'cloth', (.035, .08, .12), 2); pg = mat('pages', (.88, .83, .72), .85, 0, 'leaves', (.66, .58, .45)); root = bpy.data.objects.new('book', None); bpy.context.scene.collection.objects.link(root); W, H = .148, .212; obs = [box('b_cover', (-W - .006, -H / 2 - .005, TOP + .0004), (W + .006, H / 2 + .005, TOP + .0034), cl, .0012)]
    for s in (-1, 1):
        K = 30; vs = []; fs = []
        for i in range(K + 1):
            u = i / K; x = s * u * W; z = TOP + .0034 + .0150 * (1 - (1 - min(1, u / .16)) ** 2) ** .5 * (1 - .20 * u ** 1.6) + .0002
            for yy in (-H / 2, H / 2): vs += [(x, yy, z), (x, yy, TOP + .0034)]
        for i in range(K): a, b = i * 4, (i + 1) * 4; fs += [(a, a + 2, b + 2, b), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
        fs.append((K * 4, K * 4 + 2, K * 4 + 3, K * 4 + 1)); obs.append(mesh('b_pages', vs, fs, pg)); [setattr(p, 'use_smooth', False) for p in obs[-1].data.polygons]
    hb = mat('headband', (.62, .22, .18), .8); [obs.append(tube('b_head', [(-.007, yy, TOP + .0050), (-.003, yy, TOP + .0085), (.003, yy, TOP + .0085), (.007, yy, TOP + .0050)], .0012, hb, N=8)) for yy in (-H / 2 - .0006, H / 2 + .0006)]
    for o in obs: o.parent = root
    root.location = (cx, cy, 0); root.rotation_euler[2] = rot; return root

def letters(cx=-.205, cy=.212, rot=-.30):
    cols = [(.70, .60, .44), (.42, .55, .53), (.76, .68, .55)]; random.seed(4); root = bpy.data.objects.new('letters', None); bpy.context.scene.collection.objects.link(root); z = TOP + .0004
    for i, c in enumerate(cols): o = box(f'l_env{i}', (-.082, -.056, z), (.082, .056, z + .0030), mat(f'env{i}', c, .85, 0, 'paper', tuple(v * .90 for v in c)), .0010, rot=(random.random() - .5) * .22); o.parent = root; o.location.x += (random.random() - .5) * .010; z += .0032
    root['top'] = z; root.location = (cx, cy, 0); root.rotation_euler[2] = rot; return root

def cup(at=(-.225, .400), turn=0):
    """茶杯：有圈足、收腰、外撇的口；托碟中间有承杯的凹；茶匙有匙面、匙颈，搁在碟沿里"""
    por = mat('porcelain', (.88, .86, .81), .18); tea = mat('tea', (.36, .115, .022), .08); gl = mat('gilt', (.78, .52, .20), .25, 1); bl = mat('cobalt', (.12, .22, .46), .2); x, y = at; Z = TOP
    lathe('saucer', prof([(0, Z + .0062), (.021, Z + .0062), (.0235, Z + .0074), (.030, Z + .0074), (.050, Z + .0112), (.0660, Z + .0172), (.0672, Z + .0172), (.0668, Z + .0160), (.050, Z + .0092), (.034, Z + .0040), (.0318, Z + .0002, 0), (.0290, Z + .0002, 0), (.0280, Z + .0034), (0, Z + .0036)], 6), por, (x, y, 0), 96)
    lathe('cup', prof([(.0195, Z + .0068, 0), (.0215, Z + .0068, 0), (.0212, Z + .0110), (.0255, Z + .0150), (.0345, Z + .0270), (.0392, Z + .0440), (.0418, Z + .0600), (.0438, Z + .0668), (.0436, Z + .0676), (.0424, Z + .0668), (.0402, Z + .0590), (.0376, Z + .0440), (.0328, Z + .0285), (.0230, Z + .0175), (0, Z + .0150)], 7), por, (x, y, 0), 96)
    face_up(lathe('tea', prof([(0, Z + .0560), (.0370, Z + .0560), (.0394, Z + .0566)], 3), tea, (x, y, 0), 64))
    def ring(r, z, w, m): lathe('line', [(r, z - w), (r + .00035, z - w * .6), (r + .00035, z + w * .6), (r, z + w)], m, (x, y, 0), 96)
    lathe('cuprim', prof([(.0434, Z + .0662), (.0442, Z + .0672), (.0436, Z + .0681), (.0424, Z + .0672)], 4), gl, (x, y, 0), 96); ring(.0419, Z + .0600, .0007, bl); ring(.04255, Z + .0622, .0003, bl); face_up(lathe('sline', [(.0605, Z + .01520), (.0615, Z + .01575), (.0625, Z + .01600)], bl, (x, y, 0), 96)); lathe('srim', prof([(.0658, Z + .0174), (.0672, Z + .0179), (.0678, Z + .0169)], 4), gl, (x, y, 0), 96)
    a = .40 + turn; d = V((math.cos(a), math.sin(a), 0)); c = V((x, y, 0)); U = V((0, 0, 1)); hp = smooth_path([c + d * .0432 + U * (Z + .0600), c + d * .0500 + U * (Z + .0630), c + d * .0640 + U * (Z + .0600), c + d * .0665 + U * (Z + .0470), c + d * .0560 + U * (Z + .0330), c + d * .0440 + U * (Z + .0290), c + d * .0352 + U * (Z + .0277)], 40); tube('handle', hp, [.0026 + .0016 * abs(i / 40 * 2 - 1) ** 3 for i in range(41)], por)
    # 茶匙
    s = mat('silver', (.74, .72, .68), .2, 1); a = -.42 + turn; t = V((math.cos(a), math.sin(a), 0)); q = V((-t.y, t.x, 0)); o = V((x, y, 0)) - q * .0470 + t * .002; vs = []; fs = []; K = 34; M = 8
    for i in range(K + 1):
        u = i / K; X = -.044 + u * .090; bowl = max(0, 1 - ((X + .032) / .0145) ** 2); w = .0085 * bowl ** .5 if X < -.0176 else .0; w = max(w, (.0011 + .0021 * max(0, (X - .012) / .030) ** 1.4) * (max(0, 1 - (max(0, X - .0385) / .0076) ** 2)) ** .5 + .0002); h = Z + .0178 + .0035 * max(0, (X + .02) / .07) ** 1.2 + .0012 * (1 - bowl) + .0020 * max(0, (-X - .02) / .026)
        for k in range(M + 1): v = k / M * 2 - 1; vs.append(o + t * X + q * v * w + U * (h - .0030 * bowl * (1 - v * v)))
    for i in range(K):
        for k in range(M): j = i * (M + 1) + k; fs.append((j, j + 1, j + M + 2, j + M + 1))
    sp = mesh('spoon', vs, fs, s); so = sp.modifiers.new('s', 'SOLIDIFY'); so.thickness = .0009; so.offset = 0

def lamp(at=(-.215, .640)):
    """小台灯：叠级灯座、车出来的灯柱、细褶纱罩、一根拉绳"""
    br = mat('brass', (.80, .55, .24), .26, 1); x, y = at; Z = TOP
    lathe('lampbase', prof([(.0465, Z, 0), (.0480, Z + .0012), (.0480, Z + .0042, 0), (.0440, Z + .0052, 0), (.0430, Z + .0074), (.0300, Z + .0108), (.0160, Z + .0170), (.0090, Z + .0235), (.0085, Z + .0262, 0), (.0110, Z + .0272), (.0110, Z + .0290), (.0070, Z + .0302), (.0046, Z + .0350), (.0042, Z + .0560), (.0062, Z + .0630), (.0096, Z + .0720), (.0066, Z + .0815), (.0044, Z + .0880), (.0074, Z + .0900), (.0074, Z + .0916), (.0042, Z + .0935), (.0040, Z + .1500), (.0090, Z + .1540), (.0095, Z + .1720), (.0060, Z + .1760), (.0022, Z + .1800), (.0022, Z + .2340), (.0050, Z + .2370), (.0036, Z + .2420), (0, Z + .2445)], 6), br, (x, y, 0), 64)
    for k in range(3): a = k * TAU / 3 + .3; tube('spider', [(x, y, Z + .2300), (x + math.cos(a) * .0425, y + math.sin(a) * .0425, Z + .2285)], .0008, br, N=6)
    px, py = x + .020, y - .026; tube('chain', [(x + .008, y - .008, Z + .160), (px - .003, py + .004, Z + .158), (px, py, Z + .152), (px, py, Z + .112)], .00055, br, N=6); lathe('bead', prof([(0, Z + .114), (.0016, Z + .112), (.0036, Z + .105), (.0026, Z + .101), (0, Z + .0995)], 5), br, (px, py, 0), 20)
    sh = mat('shade', (.88, .74, .52), .9); o = lathe('shade', prof([(.0800, Z + .1400), (.0735, Z + .1620), (.0600, Z + .1960), (.0432, Z + .2280)], 5), sh, (x, y, 0), 432, wob=lambda a, z: 1 + .013 * abs(math.sin(a * 36)) ** .7); br2 = mat('braid', (.80, .66, .42), .8, 0, 'cloth', (.62, .48, .28), 3)
    lathe('shaderim', prof([(.0800, Z + .1386), (.0828, Z + .1392), (.0824, Z + .1428), (.0795, Z + .1432)], 3), br2, (x, y, 0), 128); lathe('shadetop', prof([(.0436, Z + .2262), (.0454, Z + .2270), (.0446, Z + .2296), (.0424, Z + .2298)], 3), br2, (x, y, 0), 96); return o

def vase(at=(-.345, .700)):
    """一小瓶野花：三枝白菊、几点小蓝花、两片叶"""
    g = mat('celadon', (.60, .66, .60), .22); st = mat('stem', (.10, .19, .07), .7); pe = mat('petal', (.88, .84, .76), .7); ye = mat('yolk', (.75, .44, .06), .8); bl = mat('bluef', (.24, .33, .62), .7); x, y = at; Z = TOP; random.seed(9)
    lathe('vase', prof([(0, Z + .0010), (.0170, Z + .0010, 0), (.0190, Z + .0002), (.0205, Z + .0020), (.0262, Z + .0170), (.0296, Z + .0340), (.0268, Z + .0510), (.0172, Z + .0680), (.0118, Z + .0800), (.0112, Z + .0890), (.0142, Z + .0980), (.0152, Z + .1000), (.0142, Z + .1006), (.0106, Z + .0940), (.0088, Z + .0860), (.0095, Z + .0600)], 7), g, (x, y, 0), 80, wob=lambda a, z: 1 + .006 * math.sin((z - Z) * 900))
    for k, (dx, dy, h, s) in enumerate([(-.040, -.012, .195, 1), (.030, -.022, .220, 1.08), (-.006, .020, .252, .92)]):
        t = V((x + dx, y + dy, Z + h)); p = smooth_path([(x, y, Z + .075), (x + dx * .25, y + dy * .25, Z + .10 + h * .22), t], 14); tube('stem', p, .0013, st, N=7); d = (t - p[-3]).normalized(); d = (d + V((.05, -.75, .05))).normalized(); n = d.orthogonal().normalized(); b = d.cross(n)
        for ring, (cnt, L, up) in enumerate([(15, .023, .10), (12, .019, .34)]):
            for i in range(cnt):
                a = i / cnt * TAU + ring * .2 + random.random() * .12; r = n * math.cos(a) + b * math.sin(a); q = d.cross(r); vs = []; K = 5
                for j in range(K + 1): u = j / K; w = .0034 * s * math.sin(math.pi * min(.94, .16 + u * .80)); c = t + r * (.004 + u * L) * s + d * (up * u * L - .30 * u * u * L * (.6 + random.random() * .25)) * s; vs += [c - q * w, c + d * .0008, c + q * w]
                mesh('petal', vs, [f for j in range(K) for f in ((j * 3, j * 3 + 1, j * 3 + 4, j * 3 + 3), (j * 3 + 1, j * 3 + 2, j * 3 + 5, j * 3 + 4))], pe)
        o = lathe('yolk', [(0, .0052), (.0035, .0045), (.0062, .0018), (.0066, 0)], ye, t, 18); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    for k in range(3):
        a = 1.2 + k * 2.2; t = V((x + math.cos(a) * .045, y + math.sin(a) * .03, Z + .165 + .018 * k)); tube('stem', smooth_path([(x, y, Z + .08), (x + math.cos(a) * .014, y + math.sin(a) * .01, Z + .13), t], 10), .0009, st, N=6)
        for i in range(8):  # 勿忘我：五瓣，黄心
            c = t + V(((random.random() - .5) * .024, (random.random() - .5) * .018, (random.random() - .6) * .032)); d = V((random.uniform(-.5, .5), -1, random.uniform(.1, .9))).normalized(); n = d.orthogonal().normalized(); b = d.cross(n); tube('stem', [t - V((0, 0, .022)), (t - V((0, 0, .012)) + c) / 2, c - d * .0006], .0004, st, N=5)
            for m in range(5):
                r = lambda q: n * math.cos(q) + b * math.sin(q); a5 = m * TAU / 5; vs = [c + d * .0002] + [c + r(a5 + o) * L + d * h for o, L, h in ((-.42, .0024, .0006), (-.44, .0040, .0010), (-.18, .0049, .0008), (.18, .0049, .0008), (.44, .0040, .0010), (.42, .0024, .0006))]; mesh('fmn', vs, [(0, 1, 6), (1, 2, 5, 6), (2, 3, 4, 5)], bl)
            lathe('fye', [(0, .0011), (.0007, .0009), (.0010, .0003)], ye, c, 8).rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    lf = mat('leaf', (.13, .24, .10), .6)
    for a, L, w, h in ((2.6, .085, .0062, .055), (.5, .070, .0055, .062), (4.4, .078, .0058, .040)):  # 叶：中脉微折，梢头垂下来
        o = V((math.cos(a), math.sin(a), 0)); q = V((-o.y, o.x, 0)); vs = []; K = 14
        for i in range(K + 1): u = i / K; c = V((x, y, Z + .090)) + o * (.004 + L * .75 * u ** 1.3) + V((0, 0, h * math.sin(u * 2.1))); ww = w * math.sin(PI_ * min(.985, .10 + u * .90)) ** .8; vs += [c - q * ww + V((0, 0, ww * .35)), c, c + q * ww + V((0, 0, ww * .35))]
        mesh('leaf', vs, [f for i in range(K) for f in ((i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4))], lf)
    for px, py, a in ((x + .064, y - .048, .5), (x + .034, y - .088, 2.4)):  # 落在桌上的两瓣
        r = V((math.cos(a), math.sin(a), 0)); q = V((-r.y, r.x, 0)); vs = []
        for i in range(7): u = i / 6; w = .0036 * math.sin(math.pi * min(.94, .16 + u * .8)); c = V((px, py, Z + .0005 + .0030 * (u - .35) ** 2 * 4)) + r * u * .021; vs += [c - q * w + V((0, 0, .0009)), c, c + q * w + V((0, 0, .0009))]
        o = mesh('fallen', vs, [f for i in range(6) for f in ((i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4))], pe); face_up(o)

def pen(at=(.040, .172), rot=.16):
    """一支钢笔，笔帽套着，横在书前"""
    en = mat('enamel', (.055, .105, .155), .16); gl = mat('gilt', (.78, .52, .20), .25, 1); r = .0056; Y = TOP + r + .0002; root = bpy.data.objects.new('pen', None); bpy.context.scene.collection.objects.link(root); o = []
    o.append(lathe('p_body', prof([(0, -.066), (.0026, -.0655), (.0044, -.060), (.0053, -.030), (.0054, -.006, 0), (.0050, -.0055)], 6), en, (0, 0, 0), 40)); o.append(lathe('p_cap', prof([(.0058, -.0060, 0), (.0060, -.0050), (.0060, .040), (.0052, .056), (.0030, .0625), (0, .0635)], 6), en, (0, 0, 0), 40)); o.append(lathe('p_ring', prof([(.0060, -.0050), (.0064, -.0040), (.0064, -.0012), (.0060, -.0002)], 3), gl, (0, 0, 0), 40)); o.append(lathe('p_ring', prof([(.0060, .0012), (.0062, .0017), (.0060, .0022)], 3), gl, (0, 0, 0), 40)); o.append(tube('p_clip', smooth_path([(0, .0048, .057), (0, .0076, .054), (0, .0078, .030), (0, .0068, .020)], 14), [.0011] * 14 + [.0015], gl, N=8))
    for q in o: q.parent = root
    root.rotation_euler = (math.pi / 2 - .0, 0, math.pi / 2 + rot); root.location = (*at, Y); return root

def crate(cx=.035, cy=.655, w=.250, d=.150, h=.128):
    """唱片木箱：后高前低，封套往前翻时靠在前沿上；侧板斜着接过去，中间掏一道提手"""
    w1 = mat('boxwood2', (.60, .40, .235), .5, 0, 'wood', (.40, .235, .125), 1.4); x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2; z = TOP; t = .0075; hf = .078
    box('cr_floor', (x0 + .001, y0 + .001, z + .002), (x1 - .001, y1 - .001, z + .010), w1, .0015); box('cr_front', (x0, y0, z + .003), (x1, y0 + t, z + hf), w1, .0024, seg=1); box('cr_back', (x0, y1 - t, z + .003), (x1, y1, z + h), w1, .0024, seg=1)
    for X in (x0, x1 - t):
        P = [(y0 + t, .004), (y1 - t, .004), (y1 - t, h - .002), (y1 - t - .026, h - .002)] + [(y1 - t - .026 - (d - 2 * t - .052) * u, hf - .002 + (h - hf) * (1 - (u * u * (3 - 2 * u)))) for u in (i / 12 for i in range(1, 12))] + [(y0 + t + .026, hf - .002), (y0 + t, hf - .002)]; n = len(P); o = mesh('cr_side', [(X, a, z + b) for a, b in P] + [(X + t, a, z + b) for a, b in P], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], w1, False); mod_bevel(o, .0016, 3)
    br = mat('brass', (.80, .55, .24), .26, 1); box('cr_tag', (cx - .024, y0 - .0018, z + .030), (cx + .024, y0 + .001, z + .052), br, .0010); card = mat('tagcard', (.88, .84, .74), .85); box('cr_card', (cx - .0205, y0 - .0022, z + .0330), (cx + .0205, y0, z + .0490), card, 0)
    for X in (x0 + .010, x1 - .010):
        for zz in (.018, hf - .016): o = lathe('screw', [(0, .0010), (.0018, .0008), (.0024, 0)], br, (X, y0 - .0002, z + zz), 14); o.rotation_euler = (math.pi / 2, 0, 0)
