// bare.py 烘出来的那一份（右手拿开的桌面和接光纸）：node src/dev/train/blender/pack-bare.mjs <out 目录>
import sharp from 'sharp';
const o = process.argv[2]; for (const a of ['desk', 'table']) for (const k of ['sky', 'high', 'low', 'lamp']) await sharp(`${o}/${a}_${k}.png`).webp(a === 'desk' ? { nearLossless: true, quality: 70 } : { quality: 92, smartSubsample: true }).toFile(`docs/train/cabin29/${a}_bare_${k}.webp`);
