// 手机屏幕上共用的：尺寸、字、颜色、断行。屏幕竖着算，左上角起；比例是手机的玻璃（见 phone.ts 的 SL、SS）。
import { SONG } from './type';

export type G = CanvasRenderingContext2D;
export const H = 1840, W = Math.round(H * (.0726 - .0048) / (.1500 - .0048));
export const INK = '#1d2233', SOFT = 'rgba(29,34,51,.74)', RED = '#a5341f', PAPER = '#f1ead9', LAT = '"EB Garamond", ' + SONG + ', serif', TEXT = SONG + ', "Zhuque Fangsong (technical preview)", serif', SYS = '-apple-system, "SF Pro Text", "PingFang SC", "Helvetica Neue", "Noto Sans SC", sans-serif';
export const wrap = (g: G, s: string, w: number) => { const out: string[] = []; let cur = ''; for (const t of s.match(/[A-Za-z0-9.–-]+|[\s\S]/g) ?? []) { if (cur && g.measureText(cur + t).width > w && !/[，。、；：]/.test(t)) { out.push(cur); cur = t; } else cur += t; } if (cur) out.push(cur); return out; };
/** 左上角往回的那一笔：朝左是退一层，朝下是收起来 */
export const back = (g: G, down = 0) => { g.save(); g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (down) { g.moveTo(70, 151); g.lineTo(88, 169); g.lineTo(106, 151); } else { g.moveTo(88, 142); g.lineTo(70, 160); g.lineTo(88, 178); } g.stroke(); g.restore(); };
