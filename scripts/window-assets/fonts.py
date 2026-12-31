"""把 fonts.json 里记下的字从各家切片里挑出来，每种字体合成一个小文件（见 fonts.mjs）。要 pip install fonttools brotli。"""
import json, pathlib, re, tempfile
from fontTools import subset, merge
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/dev/train/fonts'
OUT.mkdir(exist_ok=True)
NAME = {'Zhuque Fangsong': 'Early Zhuque', 'Zhi Mang Xing': 'Early Mang', 'Noto Serif SC': 'Early Song', 'LXGW WenKai Screen': 'Early Kai'}  # 名字得另起：同名的话，浏览器会把切片也一起下
css, chars = ['/* scripts/window-assets/fonts.py 生成，别手改。坐定之前要用的字，各合成一个小文件 */'], {}


def ranges(cs):
    out = []
    for c in sorted(cs):
        if out and c == out[-1][1] + 1: out[-1][1] = c
        else: out.append([c, c])
    return ', '.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)


for key, files in json.loads((pathlib.Path(__file__).parent / 'fonts.json').read_text()).items():
    fam, weight, style = key.split('|')
    if fam not in NAME: continue  # 只有一片的本来就小
    with tempfile.TemporaryDirectory() as tmp:
        parts, have = [], set()
        for i, (url, cs) in enumerate(files.items()):
            f = TTFont(ROOT / url.lstrip('/'))
            want = (set(cs) & set(f.getBestCmap())) - have
            if not want: continue
            o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.name_IDs = [1, 2]; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'vhea', 'vmtx', 'VORG', 'BASE', 'STAT', 'DSIG', 'meta', 'gasp', 'prep', 'fpgm', 'cvt ']
            s = subset.Subsetter(o); s.populate(unicodes=want); s.subset(f); f.flavor = None
            p = f'{tmp}/{i}.ttf'; f.save(p); parts.append(p); have |= want
        m = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
        first = TTFont(ROOT / next(iter(files)).lstrip('/'))
        for t, ks in (('hhea', ['ascent', 'descent', 'lineGap']), ('OS/2', ['sTypoAscender', 'sTypoDescender', 'sTypoLineGap', 'usWinAscent', 'usWinDescent', 'fsSelection'])):
            for k in ks: setattr(m[t], k, getattr(first[t], k))  # 行高、基线和原来一样
        name = 'early-' + re.sub(r'[^a-z0-9]+', '-', fam.lower()) + f'-{weight}' + ('-italic' if style == 'italic' else '') + '.woff2'
        m.flavor = 'woff2'; m.save(OUT / name)
    css.append(f"@font-face {{ font-family: '{NAME[fam]}'; font-style: {style}; font-weight: {weight}; font-display: swap; src: url('./{name}') format('woff2'); unicode-range: {ranges(have)}; }}")
    chars[f'{NAME[fam]} {weight}'] = ''.join(chr(c) for c in sorted(have))
    print(name, len(have), '字', (OUT / name).stat().st_size // 1024, 'KB')
(OUT / 'early.css').write_text('\n'.join(css) + '\n')
(OUT / 'early.json').write_text(json.dumps(chars, ensure_ascii=False, indent=0) + '\n')
