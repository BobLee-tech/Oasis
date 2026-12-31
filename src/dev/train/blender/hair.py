"""奈的头发。先想发流，再长头发：
一条偏分的发线（发旋 → 前额）是所有头发的根；刘海从发线前段斜着落下，两侧与脑后的头发贴着头骨往后下方走，绕过耳朵，拢到她右耳后面，汇进那条松松的侧编发。
每一绺都有厚度：截面鼓起、两边压下去、面上有沟；大绺旁边带小绺，长短不齐。后发越近辫根越细，最后钻进发绳底下。
都在站直的头上建（脸朝 +Y，她的右手边是 +X），再随头骨转到坐姿。uv.x＝第几缕＋横向位置，uv.y＝从根到梢。"""
import bpy, math, random
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
C = V((0, -.0192, 1.4411)); PI = math.pi
def di(az, el):
    a, e = math.radians(az), math.radians(el); return V((math.cos(e) * math.sin(a), math.cos(e) * math.cos(a), math.sin(e)))
def cat(P, t):
    x = max(0, min(1, t)) * (len(P) - 1); i = min(int(x), len(P) - 2); f = x - i; a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))

class Skull:
    """量出来的头形：头皮、耳朵、后颈都算在内，略微抹平"""
    def __init__(s, obs):
        vs = []; fs = []
        for o in obs:
            k = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]
        T = BVHTree.FromPolygons(vs, fs); s.A, s.E = 72, 37; g = []
        for j in range(s.E):
            r = []
            for i in range(s.A):
                d = di(i * 5, -90 + j * 5); q = T.ray_cast(C + d * .19, -d, .19); e = 1 / math.sqrt((d.x / .091) ** 2 + (d.y / .116) ** 2 + (d.z / .107) ** 2); r.append(min(.130, max(e, .19 - q[3])) if q[0] else e)
            g.append(r)
        for _ in range(3): g = [[(g[j][i] * 2 + g[j][i - 1] + g[j][(i + 1) % s.A] + g[max(0, j - 1)][i] + g[min(s.E - 1, j + 1)][i]) / 6 for i in range(s.A)] for j in range(s.E)]
        s.g = g
    def __call__(s, d):
        a = (math.degrees(math.atan2(d.x, d.y)) % 360) / 5; e = (math.degrees(math.asin(max(-1, min(1, d.z)))) + 90) / 5; i, j = int(a), min(int(e), s.E - 2); f, h = a - i, e - j; g = s.g; i %= s.A; k = (i + 1) % s.A
        return (g[j][i] * (1 - f) + g[j][k] * f) * (1 - h) + (g[j + 1][i] * (1 - f) + g[j + 1][k] * f) * h

class Mesh:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.n = 0
    def ribbon(s, P, N, W, thick=.22, sub=5, y=(0, 1)):
        """一缕：中线 P、朝外的方向 N、各处的宽 W；截面微拱"""
        b = len(s.v); k = s.n; s.n += 1; R = len(P) - 1
        for i, p in enumerate(P):
            g = (P[min(R, i + 1)] - P[max(0, i - 1)]).normalized(); n = (N[i] - g * N[i].dot(g)).normalized(); d = g.cross(n); w = W[i]
            for c in range(sub): a = c / (sub - 1) * 2 - 1; s.v.append(p + d * a * w * .5 + n * ((1 - a * a) * thick * w)); s.uv.append((k + (a * .5 + .5) * .96 + .02, y[0] + (y[1] - y[0]) * i / R))
        for i in range(R):
            for c in range(sub - 1): q = b + i * sub + c; s.f.append((q, q + 1, q + sub + 1, q + sub))
    def tube(s, P, R, N=6, y=(0, 1)):
        b = len(s.v); k = s.n; s.n += 1; M = len(P) - 1; n = None
        for i, p in enumerate(P):
            g = (P[min(M, i + 1)] - P[max(0, i - 1)]).normalized(); n = (n - g * n.dot(g)).normalized() if n else g.orthogonal().normalized(); q = g.cross(n)
            for c in range(N + 1): a = c / N * 2 * PI; s.v.append(p + (n * math.cos(a) + q * math.sin(a)) * R[i]); s.uv.append((k + c / N * .96 + .02, y[0] + (y[1] - y[0]) * i / M))
        for i in range(M):
            for c in range(N): q = b + i * (N + 1) + c; s.f.append((q, q + 1, q + N + 2, q + N + 1))
    def make(s, name, mat, M=None):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in s.v], [], s.f); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); u = me.uv_layers.new(name='uv'); [setattr(u.data[l.index], 'uv', s.uv[l.vertex_index]) for l in me.loops]; [setattr(p, 'use_smooth', True) for p in me.polygons]
        if M: me.transform(M)
        print('HAIR', name, len(s.v)); return o

GD = di(122, -50); GATHER = C + GD * .118  # 右耳后下方：头发在这里拢成一把
AXW = V((.010, -.008, -.030)).normalized()  # 辫子从那里出去的方向（世界坐标）

def build(sk, mat, M):
    rnd = random.Random(21); H = Mesh(); K = di(188, 66); PF = di(-24, 52); AX = (M.to_3x3().inverted() @ AXW).normalized()  # 发旋、发线前端（略偏她左手边）；辫子的轴
    def root(u, side): d = (K * (1 - u) + PF * u); d.z += .16 * math.sin(PI * u); return (d.normalized() - V((side * .055, 0, 0))).normalized()
    T = lambda az, z, r: V((math.sin(math.radians(az)) * r, C.y + math.cos(math.radians(az)) * r, z))
    def path(D, tail, lift, body=.003, smooth=16):
        S = []; m = 46
        for i in range(m + 1): t = i / m; d = cat(D, t).normalized(); S.append(C + d * (sk(d) + lift * min(1, .25 + t * 2.2) + body * math.sin(PI * min(1, t * 1.05)) ** 2))
        if tail: Q = [S[-4], S[-1]] + tail; S = S[:-1] + [cat(Q, 1 / (len(Q) - 1) + (1 - 1 / (len(Q) - 1)) * i / 22) for i in range(23)]
        for _ in range(smooth): S = [S[0]] + [(S[i - 1] + S[i] * 2 + S[i + 1]) / 4 for i in range(1, len(S) - 1)] + [S[-1]]
        return S
    def lock(S, W, wid, thick=.26, e=1., off=(0, 0), up=0., roll=0., rows=34, sub=13, y=(0, 1), ring=None, wave=.0008, groove=1.):
        """一绺有厚度的头发：截面鼓起、两边压下去，面上有几道深浅不一的沟；wid(t) 管宽窄，off 是根与梢的横向偏移"""
        acc = [0]; [acc.append(acc[-1] + (b - a).length) for a, b in zip(S, S[1:])]; L = acc[-1]
        def at(s):
            s = max(0, min(L, s)); j = 0
            while j < len(acc) - 2 and acc[j + 1] < s: j += 1
            return S[j].lerp(S[j + 1], (s - acc[j]) / max(1e-9, acc[j + 1] - acc[j]))
        b = len(H.v); k = H.n; H.n += 1; ph = [rnd.uniform(0, 6.28) for _ in range(5)]
        for i in range(rows + 1):
            t = i / rows; q = t * L * e; p = at(q); g = (at(q + .004) - at(q - .004)).normalized(); o = p - C; o.z *= .55 if p.z < C.z else 1
            if ring: z = sm(.74, .97, t); r = p - ring; o = o.normalized() * (1 - z) + (r - AX * r.dot(AX)).normalized() * z
            n = (o - g * o.dot(g)).normalized(); d = g.cross(n); n = (n + d * roll).normalized(); d = g.cross(n); w = max(.00012, W * wid(t)); h = w * thick; c0 = p + d * ((off[0] + (off[1] - off[0]) * sm(.15, 1, t)) * W + math.sin(t * 5.2 + ph[0]) * wave * min(1, t * 3)) + n * up
            for c in range(sub):
                a = c / (sub - 1) * 2 - 1; gr = (.55 * math.sin(a * 5.3 + ph[1] + t * .8) + .45 * math.sin(a * 9.7 + ph[2] - t * 1.3)) * (1 - a * a); H.v.append(c0 + d * a * w * .5 + n * (h * (1 - abs(a) ** 2.3) - h * .35 * abs(a) ** 5 + h * .15 * groove * gr)); H.uv.append((k + (a * .5 + .5) * .96 + .02, y[0] + (y[1] - y[0]) * t))
        for i in range(rows):
            for c in range(sub - 1): q = b + i * sub + c; H.f.append((q, q + 1, q + sub + 1, q + sub))
    leaf = lambda r, m, x=1.: (lambda t: (r + (1 - r) * sm(0, m, t)) * (1 - sm(m, 1.0, t) ** 1.15) ** x)  # 梢头收尖的宽窄
    def group(S, W, wid, kids=3, thick=.26, short=.2, **q):
        """一束：一绺主的，两侧几绺小的跟着走，到梢头才慢慢分开；大小、长短都不一样"""
        lock(S, W, wid, thick, **q)
        for i in range(kids): s = -1 if i % 2 else 1; a = rnd.uniform(.22, .42) * s; lock(S, W * rnd.uniform(.30, .52), leaf(.5, rnd.uniform(.45, .6)), thick * 1.15, e=1 - short * rnd.uniform(.25, 1), off=(a, a * rnd.uniform(1.1, 2.0)), up=W * thick * .55, roll=a * .5, sub=9, rows=30)
    # 头皮上先铺一层同色的底：任何角度的发缝里看到的都是头发，不是皮肤
    def hairline(az):
        a = abs((az + 180) % 360 - 180); P = [(0, 36), (35, 34), (55, 26), (68, 24), (84, 27), (100, 20), (113, -14), (130, -38), (180, -42)]
        for (x0, y0), (x1, y1) in zip(P, P[1:]):
            if a <= x1: return y0 + (y1 - y0) * (a - x0) / (x1 - x0)
        return -42
    b = len(H.v); k = H.n; H.n += 1; NA, NE = 72, 22
    for i in range(NA + 1):
        az = i * 360 / NA; h = hairline(az)
        for j in range(NE + 1): d = di(az, 89 + (h - 89) * j / NE); H.v.append(C + d * (sk(d) + .0016 - .0022 * (j == NE))); H.uv.append((k + i / NA * .96 + .02, .05))
    for i in range(NA):
        for j in range(NE): q = b + i * (NE + 1) + j; H.f.append((q, q + 1, q + NE + 2, q + NE + 1))
    # 刘海：斜分。从发线两侧拨开，近发线处短而疏、露一点额头，越往两鬓越长，最后贴着脸颊收进来。
    # 一束是一股主发加几丝细的，根上并着走，过了眉才散开；梢头细长带弯，不是一片片三角
    wisp = lambda m, p=1.35, r=.55: (lambda t: (r + (1 - r) * sm(0, .28, t)) * (1 - max(0, (t - m) / (1 - m))) ** p)
    def fringe(at, z, W, lift, kids, curl=1., spread=1., root_u=None):
        """at 是梢头的方位，z 是梢头的高；根在发线上靠后一点，先向上鼓起一点再顺着弯下来"""
        far = at < -24; s = -1 if far else 1; q = abs(at + 24) / 90; u = (.99 - .30 * q) if root_u is None else root_u; r0 = root(u, .45 * s); a1 = -24 + (at + 24) * (.56 + .16 * q); up1 = di(a1, 42); up2 = di(-24 + (at + 24) * (.78 + .10 * q), 23)
        D = [r0, (r0 * .62 + up1 * .55 + V((0, 0, .10))).normalized(), up1, up2, di(-24 + (at + 24) * (.89 + .06 * q), 11)]; e = sk(di(at, 2)); z0 = 1.462; h = z0 - z; c = s * curl
        S = path(D, [T(-24 + (at + 24) * (.95 + .03 * q), z0 - h * .22, sk(di(at, 7)) + lift + .0058), T(at + c * .2, z0 - h * .56, e + lift + .0052), T(at + c * 1.0, z0 - h * .82, e + lift + .0020), T(at + c * .7, z, e + lift * .5 - .0014)], lift, .0062, 26)
        lock(S, W, wisp(.40, .92, .50), .20, rows=44, groove=.6)
        for i in range(kids):
            k = (i + .5) / kids * 2 - 1; k += rnd.uniform(-.18, .18); lock(S, W * rnd.uniform(.24, .46), wisp(rnd.uniform(.40, .58), rnd.uniform(1.0, 1.4), .6), .26, e=1 - rnd.uniform(.0, .17) - .05 * abs(k), off=(k * .26, k * spread * rnd.uniform(.42, .74)), up=W * .17 * (1 - k * k) + rnd.uniform(-.0004, .0008), roll=k * .5, sub=7, rows=34, wave=rnd.uniform(.0006, .0018))
    # 底下一层薄的，托着上面，缝里看见的是头发；比上面短，只在缝里露一点
    for i in range(15): at = -70 + i * 9.8 + rnd.uniform(-2.5, 2.5); q = abs(at + 24) / 90; fringe(at, 1.444 - .036 * q ** 1.2 + rnd.uniform(-.005, .008), .0270 * rnd.uniform(.85, 1.2), .0008, 0, 2.2, .7)
    # 主要的几束：宽窄差得开，几大束定形，中间夹细的；梢头先往外荡、再收回来，束与束之间留出额头
    for at, z, W, kids, c in ((-10, 1.4300, .0170, 2, 3.0), (3, 1.4120, .0300, 3, 3.4), (14, 1.4230, .0150, 1, 2.6), (25, 1.4030, .0330, 3, 3.6), (39, 1.4040, .0190, 2, 2.8), (50, 1.3780, .0310, 3, 3.4), (62, 1.3560, .0240, 2, 3.4), (-37, 1.4200, .0200, 2, 3.0), (-48, 1.3990, .0300, 3, 3.4), (-61, 1.3780, .0240, 2, 4.0), (-70, 1.3560, .0200, 2, 3.0)): fringe(at, z, W, .0040, kids, c)
    # 发线上翻过来的一层，盖住根，让两边的头发是从同一条缝里长出来的
    for at, z, W, k in ((-3, 1.4340, .0150, 1), (18, 1.4180, .0170, 1), (42, 1.3980, .0160, 1), (-43, 1.4160, .0160, 1)): fringe(at, z, W, .0064, k, 5.6, 1.2)
    # 散下来的几丝
    for at, z, c in ((-19, 1.4200, 6.0), (9, 1.4040, 5.0), (33, 1.3930, 5.4), (-54, 1.3860, 5.0)): fringe(at, z, .0024, .0074, 0, c, 2.0)
    # 鬓发：耳前几绺，长的到下颌，梢头往里收
    for s in (1, -1):
        for az, z, W, l, kd in ((63, 1.356, .0165, .0052, 2), (73, 1.318, .0205, .0062, 3), (83, 1.340, .0150, .0048, 2), (69, 1.296, .0052, .0100, 0), (78, 1.304, .0036, .0112, 0)) if s > 0 else ((63, 1.352, .0190, .0052, 2), (73, 1.322, .0240, .0062, 2), (83, 1.334, .0170, .0048, 1)):
            r0 = root(.70, .7 * s); D = [r0, di(s * az * .72, 48), di(s * az * .96, 18), di(s * az, 2)]; R = sk(di(s * az, -6)) + l + .001; h = 1.405 - z; group(path(D, [T(s * (az + 2), 1.405, R + .0025), T(s * (az + 3), 1.405 - h * .45, R + .0050), T(s * (az - 2), 1.405 - h * .80, R + .0010), T(s * (az - 9), z, R - .0085)], l, .004), W, leaf(.55, .52), kd, .20, .24)
    # 后面的头发：沿发线一路排开，贴着头骨往后下走；越近辫根越细、越拢，最后都钻进那圈发绳底下
    def swept(az, lift, W, far, u, kids=2):
        s = -1 if far else 1; r0 = root(u, s * .8)
        if far: b = az; D = [r0, di(-b * .97, 40), di(-b - 4, 6), di(-b - (180 - b) * .55, -20), di(-180 - (180 - b) * .12, -37), di(-208, -45)]
        else: D = [r0, di(az * .95, 42), di(az + (128 - az) * .10, 14), di(az + (126 - az) * .34, -14), di(az + (124 - az) * .68, -34)]
        S = path(D, None, lift, .0050); r = S[-1] - GATHER; r = (r - AX * r.dot(AX)); r = (r.normalized() + V((rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), rnd.uniform(-.25, .25)))); r = (r - AX * r.dot(AX)).normalized()
        S = path(D, [GATHER - AX * .015 + r * .0165, GATHER - AX * .003 + r * .0092, GATHER + AX * .012 + r * .0074], lift, .0050, 12); w = lambda t: (.70 + .30 * sm(0, .25, t)) * (1 - .68 * sm(.50, .95, t)); lock(S, W, w, .13, ring=GATHER, groove=.9, y=(0, .50), roll=rnd.uniform(-.10, .10))
        for i in range(kids): a = rnd.uniform(-.38, .38); lock(S, W * rnd.uniform(.16, .34), lambda t, m=rnd.uniform(.35, .6): (.35 + .65 * sm(0, m, t)) * (1 - .55 * sm(m, .95, t)), .34, off=(a, a * .30), up=W * .10, ring=GATHER, y=(0, .50), sub=7, rows=30)
    for lay, (cnt, W, lift) in enumerate([(11, .0370, .0014), (9, .0310, .0040), (5, .0200, .0062)]):
        for far in (False, True):
            for i in range(cnt): q = min(1, max(0, (i + (.5 * lay) % 1) / (cnt - 1 + (.5 * lay) % 1) + rnd.uniform(-.03, .03) * (lay > 0))); swept(80 + q * (112 if not far else 98) + rnd.uniform(-2, 2), lift + rnd.uniform(0, .0014), W * rnd.uniform(.78, 1.16), far, .66 * (1 - q) ** .8 + rnd.uniform(-.02, .02), 1 if lay == 1 else 0)
    # 发绳：抽出一绺头发绕辫根几圈，把接口收住
    ex = AX.orthogonal().normalized(); ey = AX.cross(ex)
    for j in range(6):
        P = []; a0 = j * .5; m = 64
        for i in range(m + 1): t = i / m; a = a0 + t * 2 * PI * 1.35; P.append(GATHER + AX * (.0005 + j * .0025 + t * .0026 + .0011 * math.sin(a + 1)) + (ex * math.cos(a) + ey * math.sin(a)) * (.0099 + .0008 * (j - 2) * .5 + .0005 * math.sin(j * 2.1 + a) - .0030 * (sm(.93, 1, t) + 1 - sm(0, .07, t))))
        H.tube(P, [.0019 * (.35 + .65 * min(1, 9 * t, 9 * (1 - t))) for t in (i / m for i in range(m + 1))], 8, y=(.22, .42))
    # 没拢住的几根
    for i in range(7): az = rnd.uniform(140, 236); r = sk(di(az, -40)); lock(path([di(az, -8), di(az, -24), di(az + 2, -38)], [T(az + 3, 1.352, r + .004), T(az + rnd.uniform(-5, 8), rnd.uniform(1.318, 1.334), r - .003)], .0030), .0042, leaf(.4, .4), .3, sub=5, rows=16)
    for i in range(26):
        far = rnd.random() < .4; az = rnd.uniform(25, 165) * (-1 if far else 1); r0 = root(rnd.uniform(.1, .9), rnd.uniform(-.8, .8)); q = cat([r0, di(az, 45), di(az + 8, rnd.uniform(8, 35))], 1).normalized(); D = [(r0 * .6 + di(az, 45) * .5).normalized(), di(az, 45), q]; p = C + q * (sk(q) + rnd.uniform(.0105, .0135)); lock(path(D, [p + V((0, 0, -.018)) + q * rnd.uniform(-.003, .001)], rnd.uniform(.0085, .0105)), rnd.uniform(.0009, .0016), leaf(.3, .4), .4, sub=5, rows=20)
    return H.make('lock', mat, M)

def braid(W, body, mat, M):
    """侧编发：从发绳底下出来，越过锁骨垂在胸前。三股交错，每一股是一整绺带沟纹的头发，松紧不匀，有几丝散出来"""
    rnd = random.Random(5); dg = bpy.context.evaluated_depsgraph_get(); ob = body.evaluated_get(dg); me = ob.to_mesh(); me.transform(ob.matrix_world); tr = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); ob.to_mesh_clear()
    g = M @ GATHER; pts = [g + AXW * .006, g + AXW * .024]
    for r in ((.022, -.018, -.054), (.050, -.016, -.094), (.074, -.004, -.140), (.086, .006, -.190), (.090, .012, -.236)):
        p = g + V(r); q, n, _, _ = tr.find_nearest(p); n = n if n.dot(V((.55, -1, .3))) > 0 else -n; pts.append(q + (n + V((.30, -.45, .05))).normalized() * .0195)
    for _ in range(3): pts = pts[:2] + [(pts[i - 1] + pts[i] * 2 + pts[min(len(pts) - 1, i + 1)]) / 4 for i in range(2, len(pts))]
    H = Mesh(); N = 132; turns = 3.4; CC = lambda t: cat(pts, t); fr = V((.55, -1, .15)); loose = []; NS = 26
    for k in range(3):
        P = []; R = []
        for i in range(N):
            t = i / (N - 1); c = CC(t); d = (CC(min(1, t + .01)) - CC(max(0, t - .01))).normalized(); s = d.cross(fr).normalized(); n = d.cross(s); env = min(1, .30 + .70 * sm(0, .20, t)) * (1 - .34 * t) * (1 - .34 * sm(.90, 1, t)); ph = turns * 2 * PI * t + k * 2 * PI / 3; w = .0128 * env * (1 + .07 * math.sin(t * 17 + k)); P.append(c + s * math.sin(ph) * w + n * math.sin(2 * ph) * w * .46); R.append(.0096 * env * (1 + .08 * math.sin(t * 23 + k * 2)))
        f1, f2, f3 = (rnd.uniform(0, 6.28) for _ in range(3)); b = len(H.v); K0 = H.n; H.n += 1
        for i, p in enumerate(P):
            gg = (P[min(N - 1, i + 1)] - P[max(0, i - 1)]).normalized(); a = gg.cross(fr).normalized(); q = gg.cross(a); tw = i / N * 3.4
            for c in range(NS + 1): th = c / NS * 2 * PI; x = th + tw; rr = R[i] * (1 + .055 * math.sin(6 * x + f1) + .040 * math.sin(11 * x + f2 + i * .02) + .02 * math.sin(3 * x + f3)); H.v.append(p + a * math.cos(th) * rr * 1.10 + q * math.sin(th) * rr * .84); H.uv.append((K0 + (((c / NS + tw / 6.28319 * 0) % 1.0001)) * .96 + .02, .35 + .43 * i / N))
        for i in range(N - 1):
            for c in range(NS): q = b + i * (NS + 1) + c; H.f.append((q, q + 1, q + NS + 2, q + NS + 1))
        for j in range(6):  # 面上浮着的几丝
            a0 = j / 6 * 2 * PI + rnd.uniform(-.4, .4); i0 = rnd.randrange(6, N - 60); Q = []; r2 = []; m = rnd.randrange(34, 56)
            for i in range(i0, i0 + m): p = P[i]; gg = (P[min(N - 1, i + 1)] - P[max(0, i - 1)]).normalized(); a = gg.cross(fr).normalized(); q = gg.cross(a); th = a0 + i / N * 3.4; u = (i - i0) / (m - 1); rr = R[i] * (.97 + .10 * math.sin(PI * u)); Q.append(p + a * math.cos(th) * rr * 1.10 + q * math.sin(th) * rr * .84); r2.append(.0011 * math.sin(PI * min(.97, .04 + u * .93)) ** .6)
            H.tube(Q, r2, 5, y=(.40, .75)); i = rnd.randrange(14, N - 25); th = rnd.uniform(0, 6.28); loose.append((P[i] + (P[i] - CC(i / (N - 1))).normalized() * R[i] * .9, (P[i + 4] - P[i]).normalized(), (P[i] - CC(i / (N - 1))).normalized()))
    for p, d, o in loose: L = rnd.uniform(.012, .024); H.tube([p + d * L * t + o * L * .22 * math.sin(t * 2.2) + V((0, 0, -L * .3 * t * t)) for t in (i / 9 for i in range(10))], [.00032 * (1 - i / 9.6) for i in range(10)], 4, y=(.6, 1))
    e = CC(1); g0 = (CC(1) - CC(.95)).normalized()
    for k in range(34): a = k * 2.4; r = .0072 * math.sqrt(k / 34); o = V((math.cos(a) * r, math.sin(a) * r, 0)); L = .052 + rnd.uniform(-.012, .012); H.tube([e - g0 * .006 + o * .7 + (g0 * L + V((.004 * math.sin(a), 0, 0))) * t + o * .9 * math.sin(t * 2.7) + V((.008, .002, 0)) * t * t for t in (i / 12 for i in range(13))], [.0021 * (1 - sm(.35, 1.02, i / 12)) + .00012 for i in range(13)], 5, y=(.72, 1))
    return H.make('braid', mat), e

def shade(obs, all_):
    """发丝的遮蔽：缕与缕贴得太近，普通烘焙会全黑。从表面外 2 毫米处往外探 14 个方向，近处被挡得越多越暗"""
    dg = bpy.context.evaluated_depsgraph_get(); vs = []; fs = []
    for o in all_:
        e = o.evaluated_get(dg); me = e.to_mesh(); k = len(vs); vs += [e.matrix_world @ v.co for v in me.vertices]; fs += [[i + k for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    T = BVHTree.FromPolygons(vs, fs); rnd = random.Random(2); DS = []
    for i in range(14): z = 1 - (i + .5) / 14 * .92; a = i * 2.39996; r = math.sqrt(1 - z * z); DS.append((r * math.cos(a), r * math.sin(a), z))
    for o in obs:
        me = o.data; ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0; R = o.matrix_world.to_3x3(); tot = 0
        for v in me.vertices:
            n = (R @ v.normal).normalized(); t = n.orthogonal().normalized(); b = n.cross(t); p = o.matrix_world @ v.co + n * .0022; hit = 0
            for x, y, z in DS:
                q = T.ray_cast(p, t * x + b * y + n * z, .045)
                if q[0]: hit += (1 - q[3] / .045) * (.4 + .6 * z)
            c = max(0, 1 - hit / 14 * 1.9); tot += c; ca.data[v.index].color = (c, c, c, 1)
        print('SHADE', o.name, len(me.vertices), round(tot / len(me.vertices), 3))
