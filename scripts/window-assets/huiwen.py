"""报纸那套汇文仿宋从 woff 压成 woff2，并去掉没有字形的空位。加新篇目、重跑过 output/newspaper/subset.py 之后跑一次：
uv run --no-project --with fonttools --with brotli python scripts/window-assets/huiwen.py"""
import pathlib
from fontTools import subset
from fontTools.ttLib import TTFont

D = pathlib.Path(__file__).resolve().parents[2] / 'docs/newspaper'
f = TTFont(D / 'huiwen.woff')
cm, gs = f.getBestCmap(), f['glyf']
o = subset.Options(); o.hinting = True; o.notdef_outline = True; o.layout_features = ['*']; o.name_IDs = ['*']
s = subset.Subsetter(o); s.populate(unicodes=[c for c, g in cm.items() if c < 0x3100 or gs[g].numberOfContours]); s.subset(f)
f.flavor = 'woff2'; f.save(D / 'huiwen.woff2')
