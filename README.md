# BRITUME Jobs

A responsive global jobs marketplace starter with a React/Vite frontend, Supabase backend schema, and Capacitor Android wrapper configuration.

## Included

- Responsive job discovery, keyword/location/category/type filters
- Job detail view, save jobs, apply flow
- Sign up/sign in UI and Google OAuth integration through Supabase
- Candidate profile editor
- Employer job-posting flow (requires a company record and verification)
- Application list, saved jobs, employer workspace, admin area placeholders
- Dark/light theme
- Supabase SQL schema with Row Level Security (RLS)
- Company location records, verification workflow tables, reports and audit logs
- Messaging, interview, reviews, notifications and subscription data model
- Capacitor configuration for Android packaging

## Important status

This is an MVP starter, not a finished production recruitment service. The UI is functional in demo mode using sample jobs. Supabase-backed authentication, job data, profile editing, saving and applying are wired in the frontend. Some areas (full messaging UI, interview scheduling UI, admin moderation actions, document upload screens, reviews, subscription checkout and ad network integration) have database foundations or interface placeholders and still need implementation and testing.

Do not advertise unimplemented functions as live. Do not use real candidate documents until storage policies, retention, access and privacy notices have been reviewed.

## 1. Requirements

- Node.js 20 or newer (recommended)
- npm
- A Supabase project
- Android Studio only if building the Android package

## 2. Run locally

```bash
npm install
cp .env.example .env
```

Add your Supabase project URL and **anon/public key** to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Then:

```bash
npm run dev
```

Open the local URL printed by Vite. Without Supabase configuration, the app runs in demo mode with sample job listings. Authentication and persistent account actions will show setup guidance.

## 3. Configure Supabase

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase/schema.sql`, then `supabase/launch-hardening.sql`.
4. In Authentication > URL Configuration, add your local development URL and deployed website URL.
5. Enable Email authentication.
6. Enable Google provider and configure its OAuth client in Supabase and Google Cloud.
7. Create private Storage buckets named `cv-files` and `verification-files`.
8. Add storage policies so users can upload only into their own user-ID folder; admins can review verification files. Keep both buckets private.
9. Review and test every RLS policy before using real data.

### Assign roles safely

New public signups are always `job_seeker`. Do not let users choose `admin` from a signup form.

After you have verified an employer or agency, an authorised administrator can update the role in Supabase SQL Editor. Example (replace the email):

```sql
update public.profiles
set role = 'employer'
where id = (select id from auth.users where email = 'employer@example.com');
```

To grant admin access, do so only for a trusted platform operator using a secure, audited process:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

Company creation and verification review screens are not yet included in this MVP UI; do not accept real employer documents or claim companies are verified until those workflows are implemented and tested.

## 4. Build the website

```bash
npm run build
npm run preview
```

Deploy the project to Vercel:
- Import the GitHub repository.
- Framework preset: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to project environment variables.
- Add the deployed domain to Supabase Auth redirect URLs.

## 5. Build Android

```bash
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, build and test the app on an emulator or supported device. For future frontend changes, run `npm run android:sync` before rebuilding.

## 6. Test checklist

### Frontend
- [ ] App opens at desktop and mobile widths.
- [ ] Dark/light theme toggle works and persists.
- [ ] Search, location, category and employment filters work.
- [ ] Job detail opens and closes.
- [ ] Save and apply prompt for sign-in when signed out.
- [ ] Demo job posting works locally.

### Supabase
- [ ] Email signup creates a `profiles` row with `job_seeker` role.
- [ ] Email confirmation and sign-in work.
- [ ] Google OAuth returns to the app.
- [ ] Users cannot read or change another user's private application or saved jobs.
- [ ] Employer can only manage their own company and jobs.
- [ ] Only admins can review verification documents and access moderation data.
- [ ] Private CV and verification files cannot be accessed by public URLs.

### Before public launch
- [ ] Complete company onboarding and verification workflow.
- [ ] Complete candidate CV upload and consent flow.
- [ ] Complete messaging, interview scheduling, admin moderation and review screens.
- [ ] Integrate a supported subscription/payment provider using server-side functions.
- [ ] Integrate an ad provider only after policy and age/audience suitability review.
- [ ] Add privacy policy, terms, data deletion and retention processes.
- [ ] Add abuse reporting, spam controls, rate limits, backups and monitoring.
- [ ] Conduct security and accessibility testing.
- [ ] Obtain appropriate legal review for every country in which the service operates.

See `docs/LAUNCH_CHECKLIST.md` for a required smoke-test plan. The app is not production-ready until those tests pass.

## 7. Privacy and trust design

- Collect only information needed for recruitment.
- Do not publicly display identity documents, CV files, home addresses or sensitive qualification records.
- Use explicit consent before requesting education or identity verification.
- Prefer confirmation from an issuing institution or authorised verification provider where available.
- Do not track a person's live location. Store employer office locations and job locations only when needed and disclosed.
- Never guarantee an employer or credential is genuine solely because a badge is displayed.
- Give users a way to report suspected impersonation, fake vacancies and fraudulent requests.
- Never place Supabase service-role keys, payment secrets or OAuth client secrets in frontend code.

## 8. Monetisation

The database includes a subscriptions table, but no live payment processing is connected. Add a payment provider only through a secure backend/edge function and verify payment webhooks server-side. Job seekers should be able to apply without paying. Clearly disclose any employer subscription, promoted listing or advertising arrangement.

## 9. Demo mode

If `.env` is not configured, BRITUME Jobs shows sample listings so you can explore the layout. Demo actions are local to the current browser and are not shared with other users.
