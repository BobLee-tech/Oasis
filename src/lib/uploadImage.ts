// 🖼️ 写作时传图：粘贴、拖进正文、选文件、封面，都走这里，拿回一个能放进 Markdown 的地址。
//   本机 npm run dev：交给 /__upload/image（压 webp 传 R2，与 npm run img 同一条路）。
//   线上：在浏览器里压好，直接放进 Supabase Storage 的 post-images 桶。只有园丁登录着才写得进（supabase/post_images.sql），
//   不需要另外的钥匙，也不经过我们自己的服务器。
import { supabase } from './supabase';

const BUCKET = 'post-images';
const WIDTH = 1600, QUALITY = 0.82, LIMIT = 40 * 1024 * 1024;
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/avif,.heic,.heif';
export const isImage = (f: File) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|hei[cf])$/i.test(f.name);

/** 压到 1600 宽。动图原样留着，压了就不动了 */
const shrink = async (file: File): Promise<{ blob: Blob; ext: string }> => {
  if (file.type === 'image/gif') return { blob: file, ext: 'gif' };
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    .catch(() => { throw new Error(/hei[cf]/i.test(file.type + file.name) ? '这个浏览器打不开 HEIC，先存成 JPG 再传' : '这张图打不开'); });
  const k = Math.min(1, WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k); canvas.height = Math.round(bitmap.height * k);
  const g = canvas.getContext('2d')!;
  g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const to = (type: string) => new Promise<Blob | null>(k2 => canvas.toBlob(k2, type, QUALITY));
  // Safari 不会编 webp，悄悄给回 png：那就用 jpeg
  let blob = await to('image/webp');
  if (blob?.type !== 'image/webp') blob = await to('image/jpeg');
  if (!blob) throw new Error('这张图没压成');
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' };
};

export const uploadImage = async (file: File): Promise<string> => {
  if (!isImage(file)) throw new Error('这不是图片');
  if (file.size > LIMIT) throw new Error('图片超过 40 MB');
  if (import.meta.env.DEV && !import.meta.env.VITE_UPLOAD_ONLINE) {
    const res = await fetch('/__upload/image', { method: 'POST', headers: { 'X-Filename': encodeURIComponent(/\.\w+$/.test(file.name) ? file.name : `${file.name}.${file.type.split('/')[1]}`) }, body: file });
    const json = await res.json().catch(() => ({})) as { url?: string; error?: string };
    if (!res.ok || !json.url) throw new Error(json.error || `没传上去（${res.status}）`);
    return json.url;
  }
  const { blob, ext } = await shrink(file);
  const name = `${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(name, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new Error('放图的地方还没建好（supabase/post_images.sql 要先跑一次）');
    if (/row-level security|jwt|unauthorized/i.test(error.message)) throw new Error('登录过期了，重新登录再传');
    throw new Error('没传上去，网络断了一下');
  }
  return supabase.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
};
