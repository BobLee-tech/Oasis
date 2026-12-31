"""把 train/blender 抄一份到 $WORK，只改三处：花瓶往右让一步、桌上多一炉香、多一张图集。烘焙全用抄来的那份，不碰原件。
python3 prepare.py <目录>　　并入时：python3 prepare.py --go（直接改 src/dev/train/blender，并把 incense.py 放进去）"""
import sys, os, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.abspath(HERE + '/../../train/blender')
PATCH = {
    'desk.py': [('VASE = (-.172, .672)', 'VASE = (-.078, .690)')],
    'scene.py': [('import girl, hair, props as K, desk as D_', 'import girl, hair, props as K, desk as D_, incense'), ('K.crate(*D_.CRATE[:2]); D_.turn_crate()', 'K.crate(*D_.CRATE[:2]); D_.turn_crate(); incense.place()'), ("ATL = ('room', 'near', 'table', 'props')", "ATL = ('room', 'near', 'table', 'props', 'incense')")],
    'bake.py': [("not in ('room', 'near', 'table', 'props', 'desk')", "not in ('room', 'near', 'table', 'props', 'incense', 'desk')")],
}
go = sys.argv[1] == '--go'; D = SRC if go else sys.argv[1]; os.makedirs(D, exist_ok=True)
new = {}
for f, ps in PATCH.items():
    t = open(f'{SRC}/{f}').read()
    for a, b in ps:
        if b in t: continue
        assert t.count(a) == 1, f'{f}: 找不到要改的那一处 {a}'
        t = t.replace(a, b)
    new[f] = t
if not go: [shutil.copy(f'{SRC}/{f}', D) for f in os.listdir(SRC) if f.endswith('.py')]
for f, t in new.items(): open(f'{D}/{f}', 'w').write(t)
t = open(f'{HERE}/incense.py').read(); open(f'{D}/incense.py', 'w').write(t); print('好了', D)
