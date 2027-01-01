// 唱机抽屉上的小铜牌。烘在模型里的是一块平板，这里在它正面贴一层：横着拉过丝，四边刻一道细线，中间是店名，两头各一枚小螺丝。
// 刻痕是真的凹下去：画一张高低图，在着色器里取坡度，灯和窗一动，字的一边就亮一边暗。
import * as T from 'three';
import { loose } from './cabin';
import { canvas } from './things';

const W = .0372, H = .0160, PX = 1116, PY = 480;
/** 牌面正中（世界坐标）和它朝哪边。唱机挪了地方要跟着改 */ const AT = new T.Vector3(.1498, .7840, -.47164), TURN = -Math.atan2(.0049, .0382);

export const plaque = () => {
  const c = canvas(PX, PY), g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, PX, PY);
  const draw = () => {
    g.strokeStyle = g.fillStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.roundRect(30, 30, PX - 60, PY - 60, 26); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '212px "EB Garamond"'; (g as unknown as { letterSpacing: string }).letterSpacing = '22px'; g.fillText('Oasis', PX / 2 + 11, 306);
    for (const x of [112, PX - 112]) { g.lineWidth = 7; g.beginPath(); g.arc(x, PY / 2, 33, 0, 7); g.stroke(); const a = x < PX / 2 ? .5 : -.9; g.lineWidth = 9; g.beginPath(); g.moveTo(x - Math.cos(a) * 24, PY / 2 - Math.sin(a) * 24); g.lineTo(x + Math.cos(a) * 24, PY / 2 + Math.sin(a) * 24); g.stroke(); }
  };
  const t = new T.CanvasTexture(c); t.anisotropy = 8;
  void document.fonts.load('212px "EB Garamond"', 'Oasis').catch(() => []).then(() => { draw(); t.needsUpdate = true; });
  const m = new T.Mesh(new T.PlaneGeometry(W, H), loose({ color: '#dcae62', metal: 1, rough: .30, air: true, side: T.FrontSide, uniforms: { uCut: { value: t } }, decl: 'uniform sampler2D uCut;',
    alb: /* glsl */ `float cut; { vec2 e = vec2(${(1.6 / PX).toFixed(6)}, ${(1.6 / PY).toFixed(6)}); cut = 1. - texture2D(uCut, vUv).r; vec2 s = vec2(texture2D(uCut, vUv + vec2(e.x, 0.)).r - texture2D(uCut, vUv - vec2(e.x, 0.)).r, texture2D(uCut, vUv + vec2(0., e.y)).r - texture2D(uCut, vUv - vec2(0., e.y)).r); float b = v2(vUv * vec2(9., 420.)) - .5, lo = smoothstep(.9, .3, fwidth(vUv.y) * 420.); vec3 tx = normalize(vec3(n.z, 0., -n.x)); n = normalize(n - tx * s.x * .55 - vec3(0., 1., 0.) * (s.y * .55 + b * .10 * lo)); /* 牌子微微鼓着，光从左到右有深浅 */ n = normalize(n + tx * (vUv.x - .5) * .34 + vec3(0., 1., 0.) * (vUv.y - .5) * .22); }`,
    frag: 'c *= 1. - .62 * cut; { vec2 q = min(vUv, 1. - vUv) * vec2(2.3, 1.); c *= mix(.82, 1., smoothstep(0., .10, min(q.x, q.y))); }' }));
  m.position.copy(AT); m.rotation.y = TURN; m.name = 'plaque'; return m;
};
