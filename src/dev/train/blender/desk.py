"""桌面第二版「两岸」：左岸是奈、灯和一瓶花，右岸是唱机和唱片箱，中间空着一条，光和视线从这里走到窗外。
物件还是原来那几件，换的是位置、疏密和高低；多了一块亚麻布，把灯、花、茶收成一组。"""
import bpy, math, random
from mathutils import Vector as V, Matrix
from props import TOP, TAU, mat, mesh, box, lathe, tube, smooth_path, prof, face_up, mod_bevel
GRAM = (.138, .615, -.13); CRATE = (.430, .650, -.20); BOOK = (.085, .318, .07); CUP = (-.258, .518); CUP_TURN = -1.05; LAMP = (-.372, .692); VASE = (-.078, .700); RIGHT = .60
def table():
    """桌面往右放宽十公分，给唱片箱"""
    wood = mat('tablewood', (.64, .41, .235), .24, 0, 'wood', (.45, .255, .130), 1.0); brass = mat('brass', (.80, .55, .24), .26, 1)
    l, x, y0, y1, r = .50, RIGHT, -.16, .795, .075; q = [i / 12 * math.pi / 2 for i in range(13)]; pts = [(-l, y1)] + [(-l + r - math.cos(a) * r, y0 + r - math.sin(a) * r) for a in q] + [(x - r + math.sin(a) * r, y0 + r - math.cos(a) * r) for a in q] + [(x, y1)]
    n = len(pts); vs = [(px, py, TOP) for px, py in pts] + [(px, py, TOP - .034) for px, py in pts]; o = mesh('tabletop', vs, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], wood, False, 'table'); mod_bevel(o, .006, 4)
    tube('edge', [(px, py - (.0012 if py < 0 else 0), TOP - .017) for px, py in pts[1:-1]], .0045, brass, 'table', 10); box('leg', (-.045, -.02, 0), (.045, .07, TOP - .03), wood, .01, 'room')
def cloth():
    """一块亚麻小桌布：斜铺着，边上抽了丝，压过的折痕还在"""
    ln = mat('linencloth', (.80, .775, .715), .92, 0, 'cloth', (.72, .69, .625), 3.0); random.seed(3); w, h, U, W_ = .330, .350, 64, 68; vs = []; fs = []; c = V((-.297, .612, 0)); rot = -.025; ca, sa = math.cos(rot), math.sin(rot)
    def z(u, v): return .0009 + .0011 * math.exp(-((u - .5) / .010) ** 2) + .0009 * math.exp(-((v - .42) / .010) ** 2) + .0005 * (math.sin(u * 19 + v * 7) * math.sin(v * 13 - u * 5) + 1) * (abs(u - .5) * 2) ** 2 + .0016 * max(0, 1 - v / .05) ** 2 * (.5 + .5 * math.sin(u * 17))
    for j in range(W_ + 1):
        for i in range(U + 1):
            u, v = i / U, j / W_; x = (u - .5) * w; y = (v - .5) * h; vs.append((c.x + x * ca - y * sa, min(.790, c.y + x * sa + y * ca), TOP + z(u, v)))
    for j in range(W_):
        for i in range(U): k = j * (U + 1) + i; fs.append((k, k + 1, k + U + 2, k + U + 1))
    o = mesh('cloth', vs, fs, ln); face_up(o); o.modifiers.new('s', 'SOLIDIFY').thickness = .0007
    for i in range(51):  # 前沿的流苏：三四根线拧成一绺，根上打个结，梢头各散各的
        u = (i + .5) / 51; x = (u - .5) * w; y = -.5 * h; L = .0125 + random.random() * .0035; a = random.gauss(0, .16)
        pt = lambda dx, dy, dz: V((c.x + (x + dx) * ca - (y - dy) * sa, c.y + (x + dx) * sa + (y - dy) * ca, TOP + dz))
        kn = lathe('fringe', prof([(0, .0011), (.0007, .0006), (.0008, 0), (.0005, -.0007), (0, -.0009)], 2), ln, pt(0, .0016, .0011), 8)
        for m in range(4):
            sp = (m - 1.5) * .00042; b = a + (m - 1.5) * .085 + random.gauss(0, .05); LL = L * random.uniform(.86, 1.06); cv = random.gauss(0, .0011); tube('fringe', smooth_path([pt(sp, 0, .0013), pt(sp * .4, .0018, .0011), pt(sp + math.sin(b) * LL * .55 + cv, LL * .55, .0007), pt(sp + math.sin(b) * LL, LL, .0004)], 6), [.00034, .00033, .00032, .00031, .00029, .00025, .00014], ln, N=5)
def turn_crate():
    bpy.context.view_layer.update(); x, y, r = CRATE; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(r, 4, 'Z') @ Matrix.Translation((-x, -y, 0)); n = 0
    seen = False
    for o in list(bpy.context.scene.objects):
        if o.name.startswith('cr_floor'): seen = True
        if seen and (o.name.startswith(('cr_', 'screw'))): o.matrix_world = M @ o.matrix_world; n += 1
    print('crate parts', n)
def flowers():
    """一瓶路边采来的花：五枝小雏菊高低错开，一蓬满天星托着，几点勿忘我"""
    g = mat('celadon', (.60, .66, .60), .22); st = mat('stem', (.10, .19, .07), .7); pe = mat('petal', (.88, .84, .76), .7); ye = mat('yolk', (.75, .44, .06), .8); bl = mat('bluef', (.24, .33, .62), .7); lf = mat('leaf', (.13, .24, .10), .6); x, y = VASE; Z = TOP + .0010; random.seed(21)
    lathe('vase', prof([(0, Z + .0010), (.0190, Z + .0010, 0), (.0215, Z + .0002), (.0235, Z + .0020), (.0320, Z + .0170), (.0345, Z + .0310), (.0300, Z + .0470), (.0190, Z + .0600), (.0148, Z + .0680), (.0150, Z + .0745), (.0180, Z + .0800), (.0186, Z + .0814), (.0176, Z + .0818), (.0138, Z + .0750), (.0120, Z + .0660), (.0120, Z + .0500)], 7), g, (x, y, 0), 80, wob=lambda a, z: 1 + .005 * math.sin((z - Z) * 1100))
    def stem(t, r, b=.25): p = smooth_path([(x, y, Z + .060), (x + (t.x - x) * b, y + (t.y - y) * b, Z + .078 + (t.z - Z - .078) * .42), t], 14); tube('stem', p, r, st, N=6); return p
    for dx, dy, h, s in ((-.046, -.020, .150, .82), (.042, -.026, .146, .84), (-.012, -.034, .172, .98), (.030, .012, .196, .84), (-.030, .016, .206, .76)):
        t = V((x + dx, y + dy, Z + h)); p = stem(t, .0011); d = (t - p[-3]).normalized(); d = (d + V((.12, -.72, .10))).normalized(); n = d.orthogonal().normalized(); b = d.cross(n)
        for ring, (cnt, L, up) in enumerate([(17, .0220, .10), (13, .0185, .30)]):
            for i in range(cnt):
                a = i / cnt * TAU + ring * .2 + random.random() * .12; r = n * math.cos(a) + b * math.sin(a); q = d.cross(r); vs = []; K = 9; dr = .34 * (.35 + random.random() * .65); L *= random.uniform(.93, 1.05); tw = random.uniform(-.22, .22)
                for j in range(K + 1): u = j / K; w = .00262 * s * (.42 + .58 * min(1, u / .55) ** .9) * (1 - max(0, (u - .72) / .285) ** 2.4) ** .5; c = t + r * (.0042 + u * L) * s + d * (up * u * L - dr * u * u * L) * s; qq = q * math.cos(tw * u) + d * math.sin(tw * u); vs += [c - qq * w + d * .0004 * s, c, c + qq * w + d * .0004 * s]
                mesh('petal', vs, [f for j in range(K) for f in ((j * 3, j * 3 + 1, j * 3 + 4, j * 3 + 3), (j * 3 + 1, j * 3 + 2, j * 3 + 5, j * 3 + 4))], pe)
        o = lathe('yolk', [(0, .0050 * s), (.0034 * s, .0043 * s), (.0060 * s, .0017 * s), (.0064 * s, 0)], ye, t, 18); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    hearts = [V((x + a, y + b, Z + c)) for a, b, c in ((-.046, -.020, .150), (.042, -.026, .146), (-.012, -.034, .172), (.030, .012, .196), (-.030, .016, .206))]; eye = V((.20, -.62, 1.22))
    def veil(e):  # 挡在花脸前面的不要
        for c in hearts:
            d = c - eye; L = d.length; d /= L; k = (e - eye).dot(d)
            if k < L + .010 and (e - eye - d * k).length < .0235: return True
        return False
    for k in range(9):  # 满天星：细枝三分，梢头一粒粒
        a = k / 9 * TAU + .3; R = .034 + .030 * random.random(); t = V((x + math.cos(a) * R, y + math.sin(a) * R * .75, Z + .118 + .070 * random.random())); p = stem(t, .00045)
        for i in range(12):
            e = t + V((random.gauss(0, .0088), random.gauss(0, .0080), random.gauss(.004, .0078)))
            if veil(e): continue
            tube('stem', [p[-4 - i % 3], (p[-3] + e) / 2 + V((0, 0, .002)), e], .00026, st, N=4); r = .0011 + random.random() * .0009; o = lathe('petal', prof([(0, r), (r * .8, r * .55), (r, 0), (r * .6, -r * .7), (0, -r * .9)], 3), pe, e, 16)
    for k in range(3):
        a = 3.35 + k * .66; t = V((x + math.cos(a) * .040, y + math.sin(a) * .038, Z + .094 + .009 * k)); stem(t, .0008)
        for i in range(8):
            c = t + V(((random.random() - .5) * .022, (random.random() - .5) * .016, (random.random() - .6) * .026)); d = V((random.uniform(-.5, .5), -1, random.uniform(.1, .9))).normalized(); n = d.orthogonal().normalized(); b = d.cross(n)
            for m in range(5):
                rr = lambda q: n * math.cos(q) + b * math.sin(q); a5 = m * TAU / 5; vs = [c + d * .0002] + [c + rr(a5 + o) * L + d * h for o, L, h in ((-.42, .0024, .0006), (-.44, .0040, .0010), (-.18, .0049, .0008), (.18, .0049, .0008), (.44, .0040, .0010), (.42, .0024, .0006))]; mesh('fmn', vs, [(0, 1, 6), (1, 2, 5, 6), (2, 3, 4, 5)], bl)
    for a, L, w, h in ((3.5, .070, .0070, .020), (5.6, .066, .0066, .016), (.2, .060, .0060, .030), (4.6, .052, .0062, .004)):
        o = V((math.cos(a), math.sin(a), 0)); q = V((-o.y, o.x, 0)); vs = []; K = 14
        for i in range(K + 1): u = i / K; c = V((x, y, Z + .074)) + o * (.006 + L * .85 * u ** 1.2) + V((0, 0, .018 * u + h * math.sin(u * 2.4))); ww = w * math.sin(math.pi * min(.985, .10 + u * .90)) ** .8; vs += [c - q * ww + V((0, 0, ww * .35)), c, c + q * ww + V((0, 0, ww * .35))]
        mesh('leaf', vs, [f for i in range(K) for f in ((i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4))], lf)
