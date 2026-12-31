"""窗边的少女「奈」：由 VRoid Project 的通用样例 AvatarSample_A（许可：任何人可用、可改、可再分发、免署名）改成的原创角色。
改动：天蓝色短发＋侧编发、琥珀色眼睛、雾蓝罗纹高领与缎带，坐姿与手势都在这里摆。坐标：米，Z 向上，+Y 是窗外。"""
import bpy, bmesh, math, os, random, re
import numpy as np
from mathutils import Vector as V, Matrix, Quaternion
SRC = os.environ.get('AWAN_VRM', '/private/tmp/claude-501/s/295622414574/scratchpad/in/a.glb')

SK = None
def recolor(img):
    n = img.size[0]; a = np.empty(n * n * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(n, n, 4)
    r, g, b = a[..., 0].copy(), a[..., 1].copy(), a[..., 2].copy(); lum = .3 * r + .59 * g + .11 * b
    yy, xx = np.mgrid[0:n, 0:n] / n; yy = 1 - yy  # 图上从上往下
    return a, r, g, b, lum, xx, yy

def tint(a, m, lo, hi, l, gain=1.0):
    t = np.clip(l * gain, 0, 1)[..., None]; c = np.array(lo) * (1 - t) + np.array(hi) * t
    a[..., :3] = np.where(m[..., None], c, a[..., :3])

HAIR = ((.27, .47, .72), (.76, .90, 1.0)); GREEN = ((.24, .27, .32), (.62, .67, .73))
def paint():
    for im in list(bpy.data.images):
        if im.size[0] != 4096: continue
        a, r, g, b, l, x, y = recolor(im); used = False
        # 脸图：头皮一圈是深红褐；眼睛在左下
        face = a[int(4096 * (1 - .28)), int(4096 * .25)]
        if abs(face[0] - 1) < .08 and face[1] > .85:
            scalp = (y < .5) & (x < .5) & (r < .55) & (r > b * 1.0) & (l < .40); tint(a, scalp, *HAIR, l, 1.55)
            iris = (y > .78) & (x < .46) & (a[..., 3] > .02); tint(a, iris, (.13, .055, .03), (1.0, .74, .40), l, 1.45); used = True
        cloth = a[int(4096 * (1 - .10)), int(4096 * .06)]
        if cloth[0] > .9 and cloth[1] > .85 and cloth[3] > .9 and not used:
            h = ((x > .5) & (y < .25)) | ((x > .75) & (y < .5)) | ((x > .5) & (x < .75) & (y > .75)); tint(a, h, *HAIR, l, 1.35)
            cap = (y > .87) & (x > .18) & (x < .33) & (l < .72) & (r < .9); a[..., :3] = np.where(cap[..., None], cloth[:3].copy(), a[..., :3])  # 后颈原来画着的发茬：改回皮肤，头发由真的发绺来盖
            nail = (y > .89) & (((x > .150) & (x < .190)) | ((x > .308) & (x < .345))) & (a[..., 3] > .05); a[..., :3] = np.where(nail[..., None], np.array((.97, .80, .755)), a[..., :3])
            rib = (y < .5) & (x < .5) & (b > r * 1.25) & (b > .2); tint(a, rib, *GREEN, l, 1.3)
            top = (y > .5) & (y < .73) & (x > .115) & (x < .385) & (l < .42) & (np.abs(r - b) < .10); tint(a, top, (.45, .48, .50), (.84, .86, .87), l, 1.1); used = True
        if used: im.pixels.foreach_set(a.ravel()); im.update(); im.pack()

def curve_tube(name, pts, rad, mat, res=10, tilt=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = res // 2; cu.resolution_u = 3; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = rad[i] if hasattr(rad, '__len__') else rad
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(mat); return o

def flat(name, col, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m

def refine(o):
    """并掉接缝处的重点，细分一级：袖口、肩线、发梢不再有棱"""
    me = o.data; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=.7, angle_shape_threshold=.9, cmp_uvs=True, cmp_materials=True); bm.to_mesh(me); bm.free(); [setattr(p, 'use_smooth', True) for p in me.polygons]
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = 1; s.boundary_smooth = 'PRESERVE_CORNERS'; bpy.ops.object.modifier_move_to_index(modifier='sub', index=0); bpy.ops.object.modifier_apply(modifier='sub')

def headm(arm):
    r = arm['rest']; R = Matrix([r[i * 4:i * 4 + 4] for i in range(4)]); return arm.matrix_world @ arm.pose.bones['J_Bip_C_Head'].matrix @ R.inverted()

def raw_mesh(name, vs, fs, m):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o

def pin(arm, lock):
    """发间别一朵小雏菊，和桌上那瓶是同一种。先量出那里头发的面，花托陷进去一点，一片叶压在发上，细铜夹从发里穿过"""
    from mathutils.bvhtree import BVHTree
    M = headm(arm); C0 = V((0, -.0192, 1.4411)); d = V((1, .20, .26)).normalized(); tr = BVHTree.FromPolygons([v.co for v in lock.data.vertices], [p.vertices for p in lock.data.polygons]); w = (M.to_3x3() @ d).normalized(); hit = lambda q: tr.ray_cast(M @ C0 + q * .22, -q, .2)
    mats = [flat(*a) for a in (('awan_petal', (.95, .945, .92)), ('awan_yolk', (.88, .56, .10)), ('awan_leaf', (.25, .42, .24)), ('awan_clip', (.72, .52, .26)))]; rnd = random.Random(3); p0 = hit(w)[0]
    up = (M.to_3x3() @ V((0, 0, 1))).normalized(); n = (up - w * up.dot(w)).normalized(); b = w.cross(n); c = p0 + w * .0032; surf = lambda x, y: hit(((c + n * y + b * x) - M @ C0).normalized())[0] or c
    f = (w + V((.10, -.16, .10))).normalized(); fn = (n - f * n.dot(f)).normalized(); fb = f.cross(fn); vs = []; fs = []
    for ring, (cnt, L, h, cup) in enumerate([(13, .0128, .0006, .30), (12, .0112, .0016, .52), (8, .0080, .0026, .85)]):
        for i in range(cnt):
            a = i / cnt * 2 * math.pi + ring * .23 + rnd.uniform(-.07, .07); r = fn * math.cos(a) + fb * math.sin(a); q = f.cross(r); k0 = len(vs); K = 9; l = L * rnd.uniform(.90, 1.06); cu = cup + rnd.uniform(-.10, .10); tw = rnd.uniform(-.18, .18)
            for j in range(K + 1):
                u = j / K; wd = .00205 * (l / .0128) ** .5 * (.45 + .55 * min(1, u * 2.4)) * (1 - max(0, (u - .72) / .28) ** 2.6 * .80); p = c + r * (.0016 + u * l) + f * (h + l * (cu * u - .42 * u * u * (cu + .15))); s = (q + f * tw * u).normalized()
                for x in (-1, -.5, 0, .5, 1): vs.append(p + s * x * wd + f * (abs(x) * .55 - (.30 if abs(x) == .5 else 0)) * wd * .55 - r * abs(x) ** 2 * .0004 * (u > .9))
            fs += [(k0 + j * 5 + x, k0 + j * 5 + x + 1, k0 + j * 5 + x + 6, k0 + j * 5 + x + 5) for j in range(K) for x in range(4)]
    raw_mesh('pinA', vs, fs, mats[0]); vs = []; fs = []; N = 8  # 花心：一粒粒的小管状花
    for i in range(46):
        a = i * 2.39996; r = .0039 * math.sqrt((i + .5) / 46); o = c + f * (.0034 + .0020 * (1 - (r / .0041) ** 2)) + (fn * math.cos(a) + fb * math.sin(a)) * r; k0 = len(vs); rr = .00062
        for z, q in ((-.6, .9), (.2, 1.), (.8, .6)): vs += [o + (fn * math.cos(x / N * 6.28319) + fb * math.sin(x / N * 6.28319)) * rr * q + f * rr * z for x in range(N)]
        vs.append(o + f * rr * 1.05); fs += [(k0 + z * N + x, k0 + z * N + (x + 1) % N, k0 + z * N + N + (x + 1) % N, k0 + z * N + N + x) for z in range(2) for x in range(N)] + [(k0 + 2 * N + x, k0 + 2 * N + (x + 1) % N, k0 + 3 * N) for x in range(N)]
    raw_mesh('pinB', vs, fs, mats[1])
    for a, L, wd in ((-2.15, .0190, .0042), (-2.75, .0140, .0034)):  # 叶：贴着头发躺下，中脉微陷
        vs = []; dx, dy = math.cos(a), math.sin(a); K = 12
        for j in range(K + 1):
            u = j / K; e = .0055 + u * L; ww = wd * math.sin(math.pi * min(.985, .10 + u * .89)) ** .8
            for x in (-1, 0, 1): X, Y = dx * e - dy * x * ww, dy * e + dx * x * ww; vs.append(surf(X, Y) + w * (.0009 + .0008 * abs(x) + .0012 * math.sin(u * 3)))
        raw_mesh('pinC', vs, [(j * 3 + x, j * 3 + x + 1, j * 3 + x + 4, j * 3 + x + 3) for j in range(K) for x in range(2)], mats[2])
    P = [surf(.019 * (1 - 2 * t) * .95, .0075 - .015 * t) + w * (.0011 - .0032 * max(0, abs(2 * t - 1) - .80) * 5) for t in (i / 24 for i in range(25))]; vs = []; fs = []; N = 6
    for i, p in enumerate(P): g = (P[min(24, i + 1)] - P[max(0, i - 1)]).normalized(); q = g.cross(w).normalized(); vs += [p + (q * math.cos(x / N * 6.28319) * 1.5 + w * math.sin(x / N * 6.28319) * .7) * .0007 for x in range(N)]
    raw_mesh('pinD', vs, [(i * N + x, i * N + (x + 1) % N, i * N + N + (x + 1) % N, i * N + N + x) for i in range(24) for x in range(N)], mats[3])

def collar(arm, m):
    """高领翻边：沿脖子量一圈，罗纹是真的起伏"""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); ob = next(o for o in bpy.data.objects if o.name.startswith('Body')).evaluated_get(dg); me = ob.to_mesh(); me.transform(ob.matrix_world); tr = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); ob.to_mesh_clear()
    P = arm.pose.bones; a = arm.matrix_world @ P['J_Bip_C_Neck'].head; b = arm.matrix_world @ P['J_Bip_C_Head'].head; ax = (b - a).normalized(); L = (b - a).length; ex = ax.cross(V((0, 1, 0))).normalized(); ey = ax.cross(ex); N = 288; prof = [(.30, -.0010), (.42, .0024), (.55, .0032), (.66, .0040), (.70, .0062), (.66, .0086), (.52, .0096), (.36, .0102), (.20, .0106), (.13, .0094), (.12, .0070)]; hs = sorted({h for h, _ in prof}); R = {}
    for h in hs:
        r = []
        for i in range(N):
            t = i / N * 2 * math.pi; d = ex * math.cos(t) + ey * math.sin(t); c = a + ax * L * h; q = tr.ray_cast(c + d * .001, d, .10); r.append(min(.062, (q[0] - c).length) if q[0] else .048)
        for _ in range(14): r = [(r[i - 2] + r[i - 1] + r[i] + r[(i + 1) % N] + r[(i + 2) % N]) / 5 for i in range(N)]
        R[h] = r
    vs = []; fs = []; K = len(prof)
    for i in range(N):
        t = i / N * 2 * math.pi; d = ex * math.cos(t) + ey * math.sin(t)
        for h, o in prof: vs.append(a + ax * L * h + d * (R[h][i] + o + .0009 * math.cos(i / N * 2 * math.pi * 48)))
    for i in range(N): fs += [(i * K + j, ((i + 1) % N) * K + j, ((i + 1) % N) * K + j + 1, i * K + j + 1) for j in range(K - 1)]
    raw_mesh('collar', vs, fs, m); print('COLLAR', [round(sum(R[h]) / N, 4) for h in hs])

def bow(e, m):
    """编发末端的缎带结"""
    n = V((.35, -.9, .1)).normalized(); x = V((1, .38, 0)).normalized(); z = V((0, 0, 1))
    for s in (-1, 1):
        for A, w in (([(0, 0), (.010, .006), (.021, .007), (.022, -.002), (.011, -.005), (0, 0)], .0072), ([(0, 0), (.006, -.012), (.010, -.026), (.015, -.040)], .0056)):
            vs = []; fs = []; P = []
            for i in range(25):
                t = i / 24 * (len(A) - 1); k = min(int(t), len(A) - 2); f = t - k; g = [A[max(0, k - 1)], A[k], A[k + 1], A[min(len(A) - 1, k + 2)]]; P.append([.5 * (2 * g[1][c] + (g[2][c] - g[0][c]) * f + (2 * g[0][c] - 5 * g[1][c] + 4 * g[2][c] - g[3][c]) * f * f + (3 * g[1][c] - g[0][c] - 3 * g[2][c] + g[3][c]) * f ** 3) for c in (0, 1)])
            for i, (a, b) in enumerate(P): p = e + x * a * s + z * b + n * (.0085 + .002 * math.sin(i * .5)); v = (n * .9 + z * .45).normalized() if len(A) > 4 else (x * .95 + z * .2).normalized(); vs += [p - v * w * .7, p + v * w * .7]
            fs = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(24)]; raw_mesh('tailbow', vs, fs, m)

def build(hip=(-.690, .30, .622)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=SRC); new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    for o in new:
        if o.name.startswith(('Icosphere', 'secondary', 'Hair')): bpy.data.objects.remove(o)
    paint()
    for o in new:
        try: o.name
        except ReferenceError: continue
        if o.type == 'MESH' and o.name.startswith('Body'): refine(o)
    for m in bpy.data.materials:
        if m.name.startswith('N00') and hasattr(m, 'surface_render_method'): m.surface_render_method = 'DITHERED'
    global SK; import hair; bpy.context.view_layer.update(); SK = hair.Skull([o for o in bpy.data.objects if o.name.startswith(('Body', 'Face'))])  # 站直时量头形
    # 鼻尖收一点、圆一点：侧面看不再是一个尖角。基形与每个表情一起挪
    fo = next(o for o in bpy.data.objects if o.name.startswith('Face')); mw = fo.matrix_world; inv = mw.to_3x3().inverted(); cs = [mw @ v.co for v in fo.data.vertices]; tip = max((c for c in cs if abs(c.x) < .004 and 1.352 < c.z < 1.405), key=lambda c: c.y); print('NOSE', [round(x, 4) for x in tip])
    mv = {i: inv @ V((0, -.0030 * math.exp(-((c - tip).length / .0062) ** 2) - .0008 * math.exp(-((c - tip).length / .014) ** 2), 0)) for i, c in enumerate(cs) if (c - tip).length < .03}
    for i, d in mv.items(): fo.data.vertices[i].co += d
    for kb in (fo.data.shape_keys.key_blocks if fo.data.shape_keys else ()):
        for i, d in mv.items(): kb.data[i].co += d
    fo.data.update()
    arm['rest'] = [x for r in arm.matrix_world @ arm.data.bones['J_Bip_C_Head'].matrix_local for x in r]
    arm.rotation_mode = 'XYZ'; arm.rotation_euler = (0, 0, -math.pi / 2); arm.location = (0, 0, 0); bpy.context.view_layer.update()
    P = arm.pose.bones; upd = bpy.context.view_layer.update
    hz = (arm.matrix_world @ P['J_Bip_C_Hips'].head); arm.location = V(hip) - hz; upd()
    def W(n): return arm.matrix_world @ P[n].head
    def spin(n, q):  # 世界坐标里绕骨头自身起点转
        p = P[n]; m = arm.matrix_world @ p.matrix; h = m.to_translation(); r = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h); p.matrix = arm.matrix_world.inverted() @ r @ m; upd()
    def ax(n, axis, deg): spin(n, Quaternion(V(axis), math.radians(deg)))
    def aim(n, child, d): spin(n, (W(child) - W(n)).normalized().rotation_difference(V(d).normalized()))
    # 前倾（脸朝 +X；绕 Y 正向是往前）
    F = (0, 1, 0)
    ax('J_Bip_C_Hips', F, 9); ax('J_Bip_C_Spine', F, 13); ax('J_Bip_C_Chest', F, 10); ax('J_Bip_C_UpperChest', F, 4)
    ax('J_Bip_C_Spine', (1, 0, 0), -4); ax('J_Bip_C_Chest', (1, 0, 0), -5); ax('J_Bip_C_UpperChest', (0, 0, -1), 6)  # 重心靠向撑着的那只手
    ax('J_Bip_C_Neck', F, -7); ax('J_Bip_C_Head', F, -20); ax('J_Bip_C_Neck', (0, 0, -1), 8); ax('J_Bip_C_Head', (0, 0, -1), 19); ax('J_Bip_C_Neck', (1, 0, 0), -3); ax('J_Bip_C_Head', (1, 0, 0), -8)
    for s in 'LR': aim(f'J_Bip_{s}_UpperLeg', f'J_Bip_{s}_LowerLeg', (1, -.05 if s == 'R' else .05, -.06)); aim(f'J_Bip_{s}_LowerLeg', f'J_Bip_{s}_Foot', (-.12, 0, -1))
    def arm2(s, tgt, ez, pole):
        """两节臂：手到 tgt，肘落在高 ez 处（撑在桌上）；肘绕肩—腕连线转，挑离 pole 近的那个解"""
        a, b, c = (f'J_Bip_{s}_{k}' for k in ('UpperArm', 'LowerArm', 'Hand')); A = W(a); l1 = (W(b) - A).length; l2 = (W(c) - W(b)).length; d = V(tgt) - A; D = min(d.length, (l1 + l2) * .998); u = d.normalized(); k = (l1 * l1 + D * D - l2 * l2) / (2 * D); h = math.sqrt(max(0, l1 * l1 - k * k)); e1 = u.orthogonal().normalized(); e2 = u.cross(e1)
        E = min((A + u * k + (e1 * math.cos(t) + e2 * math.sin(t)) * h for t in (i / 360 * 2 * math.pi for i in range(360))), key=lambda e: abs(e.z - ez) * 6 + (e - V(pole)).length); aim(a, b, E - A); aim(b, c, V(tgt) - W(b)); print('ARM', s, 'S', [round(x, 3) for x in A], 'E', [round(x, 3) for x in E], 'reach', round(d.length / (l1 + l2), 3)); return E
    def hand(s, f, n):
        """手掌：指尖方向 f、掌心朝向 n"""
        h, m = f'J_Bip_{s}_Hand', f'J_Bip_{s}_Middle1'
        def fr(): a = (W(m) - W(h)).normalized(); c = W(f'J_Bip_{s}_Index1') - W(f'J_Bip_{s}_Little1'); q = (a.cross(c) if s == 'L' else c.cross(a)).normalized(); return Matrix((a, q.cross(a), q)).transposed()
        g = V(f).normalized(); q = V(n); q = (q - g * q.dot(g)).normalized(); R = Matrix((g, q.cross(g), q)).transposed() @ fr().inverted(); spin(h, R.to_quaternion()); return q
    def curl(s, k, degs, n, side=0):
        """手指往掌心弯：近节、中节、末节各多少度"""
        for i, d in enumerate(degs): b = f'J_Bip_{s}_{k}{i + 1}'; c = f'J_Bip_{s}_{k}{i + 2}' if i < 2 else None; g = ((W(c) - W(b)) if c else (W(b) - W(f'J_Bip_{s}_{k}{i}'))).normalized(); ax(b, tuple(g.cross(V(n)).normalized()), d)
    def fan(s, k, deg, n):
        """手指在掌面里往中指靠多少度"""
        b, c, m, m2 = f'J_Bip_{s}_{k}1', f'J_Bip_{s}_{k}2', f'J_Bip_{s}_Middle1', f'J_Bip_{s}_Middle2'; g = (W(c) - W(b)).normalized(); t = (W(m) - W(b)); t = t - g * t.dot(g); ax(b, tuple(g.cross(t).normalized()), deg)
    head = W('J_Bip_C_Head'); print('HEAD', [round(x, 3) for x in head])
    ax('J_Bip_L_Shoulder', (1, 0, 0), 11); ax('J_Bip_R_Shoulder', (1, 0, 0), 3)
    body = next(o for o in bpy.data.objects if o.name.startswith('Body')); fo = next(o for o in bpy.data.objects if o.name.startswith('Face')); from mathutils.bvhtree import BVHTree
    keep = {n: P[n].matrix_basis.copy() for n in P.keys() if '_L_' in n and 'Shoulder' not in n}
    hv = [v.index for v in body.data.vertices if sum(g.weight for g in v.groups if any(k in body.vertex_groups[g.group].name for k in ('L_Hand', 'L_Thumb', 'L_Index', 'L_Middle', 'L_Ring', 'L_Little'))) > .9]
    sv = [v.index for v in body.data.vertices if sum(g.weight for g in v.groups if body.vertex_groups[g.group].name in ('J_Bip_L_LowerArm', 'J_Bip_L_UpperArm')) > .8]
    # 托腮：手背朝上横在下巴底下，四指松松地垂向这一侧，看得见指节。上下挪手，直到刚好托住
    gap = .010; low = .790
    for it in range(9):
        for n, m in keep.items(): P[n].matrix_basis = m
        upd(); T = head + V((.052, .062, -.128 - gap)); arm2('L', T, low, (-.38, .42, .79)); n = hand('L', (.08, -1, .72), (.06, -.72, -1))
        for k, d in (('Index', (26, 34, 20)), ('Middle', (33, 40, 24)), ('Ring', (40, 44, 27)), ('Little', (46, 46, 28))): curl('L', k, d, n)
        th = (W('J_Bip_L_Thumb2') - W('J_Bip_L_Thumb1')).normalized(); ix = (W('J_Bip_L_Index2') - W('J_Bip_L_Index1')).normalized(); ax('J_Bip_L_Thumb1', tuple(th.cross(ix).normalized()), 20); curl('L', 'Thumb', (10, 16, 18), n); dg = bpy.context.evaluated_depsgraph_get(); ev = fo.evaluated_get(dg); me = ev.to_mesh(); me.transform(ev.matrix_world); tr = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); ev.to_mesh_clear(); eb = body.evaluated_get(dg); mb = eb.to_mesh(); worst = 9
        for i in hv:
            q = eb.matrix_world @ mb.vertices[i].co; r = tr.find_nearest(q)
            if r[0]: worst = min(worst, (q - r[0]).dot(r[1]))
        sl = min((eb.matrix_world @ mb.vertices[i].co).z for i in sv); low = max(.765, min(.83, low + .741 - sl))
        eb.to_mesh_clear(); print('SLEEVE L', round(sl, 4)); print('TOUCH', it, round(gap, 4), round(worst, 4))
        if abs(worst + .001) < .0008 and abs(sl - .741) < .001: break
        gap -= (worst + .001) * .8
    # 右手：小臂平放桌沿，手松松搭着，指尖挨着信
    keep = {n: P[n].matrix_basis.copy() for n in P.keys() if '_R_' in n and 'Shoulder' not in n}; hr = [v.index for v in body.data.vertices if sum(g.weight for g in v.groups if any(k in body.vertex_groups[g.group].name for k in ('R_Hand', 'R_Thumb', 'R_Index', 'R_Middle', 'R_Ring', 'R_Little'))) > .9]; hz = .785; low = .792
    for it in range(6):
        for m, q in keep.items(): P[m].matrix_basis = q
        upd(); arm2('R', (-.322, .092, hz), low, (-.47, -.06, .79)); n = hand('R', (1, .36, -.10), (-.10, .16, -1))
        for k, d in (('Index', (9, 16, 11)), ('Middle', (14, 21, 14)), ('Ring', (19, 26, 17)), ('Little', (23, 30, 19))): curl('R', k, d, n)
        # 四指往中指并拢，食指留一点缝；拇指收到食指边上，不翘着
        for k, d in (('Index', 3), ('Ring', 5), ('Little', 8)): fan('R', k, d, n)
        fan('R', 'Thumb', 11, n); curl('R', 'Thumb', (10, 16, 16), n); dg = bpy.context.evaluated_depsgraph_get(); eb = body.evaluated_get(dg); mb = eb.to_mesh(); a = min((eb.matrix_world @ mb.vertices[i].co).z for i in hr); b = min((eb.matrix_world @ v.co).z for v in mb.vertices if (eb.matrix_world @ v.co).x > -.50 and (eb.matrix_world @ v.co).y < .16); eb.to_mesh_clear(); print('REST R', round(a, 4), round(b, 4))
        if abs(a - .7412) < .0008 and b > .7395: break
        hz += .7412 - a; low += max(0, .7405 - b)
    return arm, W, ax, aim, P

def highneck(arm):
    """领口以下露出的皮肤画成同色罗纹高领：按静止姿势的顶点位置找三角形，填进贴图"""
    body = next(o for o in bpy.data.objects if o.name.startswith('Body')); me = body.data; me.calc_loop_triangles(); uv = me.uv_layers[0].data; im = None
    for m in me.materials:
        if 'Body_00_SKIN' in m.name: im = next(n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] == 4096)
    n = 4096; a = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(n, n, 4); co = [v.co for v in me.vertices]; zs = [c.z for c in co]; print('body z', min(zs), max(zs), 'y', min(c.y for c in co), max(c.y for c in co)); up = 2 if max(zs) > 1.2 else 1
    for t in me.loop_triangles:
        if 'Body_00_SKIN' not in me.materials[t.material_index].name: continue
        p = [co[i] for i in t.vertices]; h = sum(q[up] for q in p) / 3; w = max(abs(q.x) for q in p)
        if not (1.02 < h < 1.315 and w < .125): continue
        q = np.array([uv[l].uv for l in t.loops]) * n; x0, y0 = np.floor(q.min(0)).astype(int) - 2; x1, y1 = np.ceil(q.max(0)).astype(int) + 2; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(n, x1), min(n, y1)
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1])
        if abs(d) < 1e-6: continue
        u = ((q[1][1] - q[2][1]) * (X - q[2][0]) + (q[2][0] - q[1][0]) * (Y - q[2][1])) / d; v = ((q[2][1] - q[0][1]) * (X - q[2][0]) + (q[0][0] - q[2][0]) * (Y - q[2][1])) / d; k = (u > -.12) & (v > -.12) & (u + v < 1.12)
        rib = .5 + .5 * np.sin(X * .42); c = np.array((.70, .715, .72)) * (.90 + .13 * rib)[..., None]; s = a[y0:y1, x0:x1]; s[k, :3] = c[k]; s[k, 3] = 1
    im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
    # 袖子里看不见的胳膊不要了：肘弯处皮肤会顶破毛衣。只留靠近手腕的一截

    vg = {g.index: g.name for g in body.vertex_groups}; B = arm.data.bones; dom = [max(((q.weight, vg[q.group]) for q in v.groups), default=(0, ''))[1] for v in me.vertices]
    def inside(i):
        m = re.match(r'J_Bip_([LR])_(Upper|Lower)Arm$', dom[i])
        if not m: return False
        if m[2] == 'Upper': return True
        e, w = (B[f'J_Bip_{m[1]}_{k}'].head_local for k in ('LowerArm', 'Hand')); d = w - e; return (co[i] - e).dot(d) / d.length_squared < .62
    kill = {p.index for p in me.polygons if 'Body_00_SKIN' in me.materials[p.material_index].name and all(inside(i) for i in p.vertices)}; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in kill], context='FACES'); bm.to_mesh(me); bm.free(); print('SLEEVED', len(kill))
