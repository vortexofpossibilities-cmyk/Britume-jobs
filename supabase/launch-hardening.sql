-- Run AFTER schema.sql in Supabase SQL Editor.
-- Prevent client-side self-verification, role escalation, and applicant status tampering.

-- Profiles: users may edit their own public profile fields, but never their role.
create or replace function public.prevent_profile_role_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end; $$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles
for each row execute function public.prevent_profile_role_escalation();

-- Company owners cannot grant themselves a verified badge or alter review state.
create or replace function public.prevent_company_self_verification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.verified is distinct from old.verified or new.verification_status is distinct from old.verification_status)
     and not public.is_admin() then
    raise exception 'Only an administrator can change company verification';
  end if;
  return new;
end; $$;
drop trigger if exists protect_company_verification on public.companies;
create trigger protect_company_verification before update on public.companies
for each row execute function public.prevent_company_self_verification();

-- Rebuild job write policies: unverified companies can submit pending listings only.
drop policy if exists "Verified company owners create jobs" on public.jobs;
drop policy if exists "Company owners update jobs" on public.jobs;
create policy "Company owners submit jobs for review" on public.jobs
for insert to authenticated with check (
  public.is_admin() or (
    public.is_company_owner(company_id) and status = 'pending_review'
  ) or (
    public.is_company_owner(company_id) and exists (
      select 1 from public.companies c where c.id = company_id and c.verified = true
    ) and status in ('draft','pending_review','published')
  )
);
create policy "Owners edit own jobs and admins moderate" on public.jobs
for update to authenticated using (public.is_company_owner(company_id) or public.is_admin())
with check (
  public.is_admin() or (
    public.is_company_owner(company_id) and status in ('draft','pending_review')
  ) or (
    public.is_company_owner(company_id) and exists (
      select 1 from public.companies c where c.id = company_id and c.verified = true
    ) and status in ('draft','pending_review','published','closed')
  )
);

-- Applicants may withdraw only; employers/admins manage review statuses.
drop policy if exists "Applicants and employers update application status" on public.applications;
create policy "Applicants withdraw own applications" on public.applications
for update to authenticated using (applicant_id = auth.uid())
with check (applicant_id = auth.uid() and status = 'withdrawn');
create policy "Employers and admins update application status" on public.applications
for update to authenticated using (
  public.is_admin() or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_id = auth.uid()
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_id = auth.uid()
  )
);

-- A user cannot submit multiple applications for the same job (unique constraint already enforces this).
-- Keep CV and verification buckets PRIVATE; do not create public read policies.

-- Applications may be created only for currently published jobs.
drop policy if exists "Users apply as themselves" on public.applications;
create policy "Candidates apply to published jobs" on public.applications
for insert to authenticated with check (
  applicant_id = auth.uid() and exists (
    select 1 from public.jobs j where j.id = job_id and j.status = 'published'
  )
);

-- Candidate updates are limited to a withdrawal; prevent changing application identity or job.
create or replace function public.guard_candidate_application_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.applicant_id = auth.uid() and not public.is_admin() then
    if new.applicant_id is distinct from old.applicant_id
       or new.job_id is distinct from old.job_id
       or new.cover_letter is distinct from old.cover_letter
       or new.cv_path is distinct from old.cv_path
       or new.status <> 'withdrawn' then
      raise exception 'Candidates may only withdraw their own applications';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists guard_candidate_application_update on public.applications;
create trigger guard_candidate_application_update before update on public.applications
for each row execute function public.guard_candidate_application_update();
