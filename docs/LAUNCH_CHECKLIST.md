# BRITUME Jobs launch checklist

## Backend setup (required before real use)
1. Create a Supabase project in the region closest to your initial users.
2. In SQL Editor, run `supabase/schema.sql`, then `supabase/launch-hardening.sql`.
3. In Authentication > Providers, enable Email. Set Site URL and redirect URLs for localhost and the production domain.
4. Copy the Project URL and publishable/anon key into `.env` (never use the service-role key in the browser).
5. Create private Storage buckets `cv-files` and `verification-files`. Do not make either bucket public. Add reviewed per-user and admin-only access policies before accepting uploads.
6. Create the first admin only through the Supabase SQL Editor after its account exists; never expose admin role selection in signup.

## Smoke tests
- Create two separate test accounts: one candidate and one employer.
- Confirm signup creates a `profiles` row with `job_seeker` role.
- Confirm a candidate cannot change their role to admin or employer through the browser/API.
- Create a company record for the employer; confirm it is unverified by default.
- Confirm an unverified employer cannot publish a public job or mark their company verified.
- Submit a job as pending review, then have an admin verify the company and moderate the listing.
- Confirm the published listing appears when signed out in a second browser.
- Apply from the candidate account; confirm one application row exists and a duplicate application is rejected.
- Confirm the candidate cannot change the application's status to shortlisted/offered.
- Confirm saved jobs persist after signing out and back in.
- Test access boundaries with two users; never rely only on the UI for security.

## Not launch-complete yet
Company onboarding/document upload UI, admin moderation UI, CV builder and private upload UX, full messaging, interviews, notifications, payment/subscriptions, advertisements, reviews, and full Android release signing still require implementation and testing. Do not advertise these as available until completed.
