-- Example storage policy outline. Review and adapt before enabling uploads.
-- Create private buckets `cv-files` and `verification-files` in Supabase Storage.
-- Recommended object path format: <auth.uid()>/<random-file-name>
-- Do not make either bucket public.

create policy "Users upload their own CV files"
on storage.objects for insert to authenticated
with check (bucket_id = 'cv-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users read their own CV files"
on storage.objects for select to authenticated
using (bucket_id = 'cv-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users upload their own verification files"
on storage.objects for insert to authenticated
with check (bucket_id = 'verification-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users and admins read verification files"
on storage.objects for select to authenticated
using (
  bucket_id = 'verification-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);
