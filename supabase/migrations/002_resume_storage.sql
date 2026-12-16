-- ============================================================================
-- AI 求职助手 V2.1：Supabase Storage 简历原件私有存储桶与 RLS 策略
-- 路径规范：{user_id}/{timestamp}-{random}.pdf
-- 权限：私有桶（public = false），仅本人可上传/预览/删除自己的原 PDF
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  10485760, -- 10MB
  array['application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 仅允许登录用户上传到自己的 user_id 目录
drop policy if exists "Users can upload own resume PDFs" on storage.objects;
create policy "Users can upload own resume PDFs"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 仅允许登录用户读取（签发限时预览链接）自己的 PDF
drop policy if exists "Users can read own resume PDFs" on storage.objects;
create policy "Users can read own resume PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 仅允许登录用户删除自己的 PDF 释放存储空间
drop policy if exists "Users can delete own resume PDFs" on storage.objects;
create policy "Users can delete own resume PDFs"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
