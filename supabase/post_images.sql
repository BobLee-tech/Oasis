-- 🖼️ Oasis 数字花园 · 文章配图
-- 在 Supabase → SQL Editor 中执行一次（可重复执行）。配合 src/lib/uploadImage.ts：线上写作时粘贴、拖入的图放在这里。
-- 要先跑过 garden_posts.sql：「只有园丁能写」用的是那里的 is_gardener()。

-- 公开可读；单张最大 40 MB，只收图片
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 41943040, array['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/avif'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 读：桶是公开的，凭地址就能看，不必另开 select（开了反而能把整个桶列出来）
-- 写：只有园丁本人，只能往里加；不给改、不给删，旧文章里的图不会被误盖
drop policy if exists "post images gardener insert" on storage.objects;
create policy "post images gardener insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'post-images' and public.is_gardener());
