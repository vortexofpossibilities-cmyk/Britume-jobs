-- BRITUME Jobs initial Supabase schema
-- Run in Supabase SQL Editor using a fresh project.
create extension if not exists pgcrypto;

create type public.account_role as enum ('job_seeker','employer','agency','admin');
create type public.job_status as enum ('draft','pending_review','published','closed','rejected');
create type public.application_status as enum ('submitted','viewed','shortlisted','interview','offered','rejected','withdrawn');
create type public.verification_status as enum ('unverified','pending','verified','rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  headline text,
  location text,
  skills text[] not null default '{}',
  role public.account_role not null default 'job_seeker',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  website text,
  industry text,
  description text,
  country text,
  city text,
  office_address text,
  contact_email text,
  verification_status public.verification_status not null default 'unverified',
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique(owner_id)
);

create table public.company_locations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  label text,
  country text not null,
  city text not null,
  address text,
  created_at timestamptz not null default now()
);

create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  document_type text not null check (document_type in ('company_registration','business_license','education_credential','professional_certificate','other')),
  storage_path text not null,
  status public.verification_status not null default 'pending',
  reviewer_id uuid references public.profiles(id),
  reviewer_notes text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null,
  location text not null,
  employment_type text not null default 'Full-time',
  salary_range text,
  category text not null default 'Other',
  description text not null,
  remote boolean not null default false,
  status public.job_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  status public.application_status not null default 'submitted',
  cover_letter text,
  cv_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id, applicant_id)
);

create table public.saved_jobs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, job_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete set null,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(job_id, applicant_id, employer_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  scheduled_by uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  meeting_details text,
  status text not null default 'scheduled',
  created_at timestamptz not null default now()
);

create table public.company_reviews (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  review text not null check (char_length(review) between 10 and 2000),
  moderation_status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique(company_id, author_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('job','company','profile','message')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null,
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  status text not null default 'pending',
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- Create profile row at signup. Public signup always receives job_seeker role.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, role)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'job_seeker')
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_company_owner(company_uuid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.companies where id = company_uuid and owner_id = auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_locations enable row level security;
alter table public.verification_documents enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.interviews enable row level security;
alter table public.company_reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.subscriptions enable row level security;

create policy "Profiles visible to signed-in users" on public.profiles for select to authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role=(select role from public.profiles p where p.id=auth.uid()));
create policy "Companies public read" on public.companies for select using (true);
create policy "Owners create company" on public.companies for insert to authenticated with check (owner_id=auth.uid());
create policy "Owners update company" on public.companies for update to authenticated using (owner_id=auth.uid() or public.is_admin()) with check (owner_id=auth.uid() or public.is_admin());
create policy "Company locations public read" on public.company_locations for select using (true);
create policy "Company owners manage locations" on public.company_locations for all to authenticated using (public.is_company_owner(company_id) or public.is_admin()) with check (public.is_company_owner(company_id) or public.is_admin());
create policy "Users see own verification docs; admins review" on public.verification_documents for select to authenticated using (submitted_by=auth.uid() or public.is_admin());
create policy "Users submit own verification docs" on public.verification_documents for insert to authenticated with check (submitted_by=auth.uid());
create policy "Admins update verification docs" on public.verification_documents for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Published jobs public; owners and admins see own drafts" on public.jobs for select using (status='published' or public.is_admin() or public.is_company_owner(company_id));
create policy "Verified company owners create jobs" on public.jobs for insert to authenticated with check (public.is_company_owner(company_id));
create policy "Company owners update jobs" on public.jobs for update to authenticated using (public.is_company_owner(company_id) or public.is_admin()) with check (public.is_company_owner(company_id) or public.is_admin());
create policy "Applicants see own applications; employers see applicants" on public.applications for select to authenticated using (applicant_id=auth.uid() or public.is_admin() or exists(select 1 from public.jobs j join public.companies c on c.id=j.company_id where j.id=job_id and c.owner_id=auth.uid()));
create policy "Users apply as themselves" on public.applications for insert to authenticated with check (applicant_id=auth.uid());
create policy "Applicants and employers update application status" on public.applications for update to authenticated using (applicant_id=auth.uid() or public.is_admin() or exists(select 1 from public.jobs j join public.companies c on c.id=j.company_id where j.id=job_id and c.owner_id=auth.uid()));
create policy "Users manage own saved jobs" on public.saved_jobs for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "Participants see conversations" on public.conversations for select to authenticated using (applicant_id=auth.uid() or employer_id=auth.uid() or public.is_admin());
create policy "Applicants start conversations" on public.conversations for insert to authenticated with check (applicant_id=auth.uid());
create policy "Participants read messages" on public.messages for select to authenticated using (exists(select 1 from public.conversations c where c.id=conversation_id and (c.applicant_id=auth.uid() or c.employer_id=auth.uid())));
create policy "Participants send messages as themselves" on public.messages for insert to authenticated with check (sender_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and (c.applicant_id=auth.uid() or c.employer_id=auth.uid())));
create policy "Interview participants read" on public.interviews for select to authenticated using (scheduled_by=auth.uid() or exists(select 1 from public.applications a where a.id=application_id and a.applicant_id=auth.uid()) or public.is_admin());
create policy "Interview schedulers create" on public.interviews for insert to authenticated with check (scheduled_by=auth.uid());
create policy "Reviews public read" on public.company_reviews for select using (moderation_status='approved' or author_id=auth.uid() or public.is_admin());
create policy "Signed-in users submit reviews" on public.company_reviews for insert to authenticated with check (author_id=auth.uid());
create policy "Users see own notifications" on public.notifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "Users update own notifications" on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "Users submit reports" on public.reports for insert to authenticated with check (reporter_id=auth.uid());
create policy "Reporters and admins read reports" on public.reports for select to authenticated using (reporter_id=auth.uid() or public.is_admin());
create policy "Admins read audit logs" on public.audit_logs for select to authenticated using (public.is_admin());
create policy "Users see own subscriptions" on public.subscriptions for select to authenticated using (user_id=auth.uid() or public.is_admin());

-- Storage buckets: create these in Supabase Storage dashboard.
-- cv-files: private; users can read/write only their own folder.
-- verification-files: private; user upload + admin review only.
-- Never expose service_role keys in frontend code.
