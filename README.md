# Roottoo Payroll360

A new React + Vite + Supabase foundation for an Indian multi-company payroll SaaS, deployable to Netlify.

## Included in this foundation

- Supabase email/password authentication
- Company registration request workflow
- Roottoo Platform Admin approval RPC which creates a company, assigns its requester as Company Owner and starts a configurable 30-day trial
- Company membership model and role-aware navigation
- Employee list, add and archive workflow
- Separate company data model with Row Level Security policies
- Salary structure/component, attendance, leave, payroll run and payroll item database tables
- Versioned statutory rule library structure for central, state and Union Territory rules
- Audit log table
- Netlify SPA redirect and build configuration

## Important release status

This is a deployable foundation, not yet a legally certified payroll product. The first UI release includes authentication, onboarding, employee master and dashboard. Payroll calculation, statutory filing, PDF payslip generation, tax projection, payment gateway and official notification ingestion need their dedicated implementation and validation before production payroll use.

The statutory rule table is intentionally configurable and does not ship invented or assumed current rates. Each rule should carry an official source, notification reference, applicability, publication date, effective dates and verification status.

## 1. Create a separate Supabase project

1. Create a new project in Supabase for Payroll360. Do not reuse the People360 project.
2. Open **SQL Editor**.
3. Run `supabase/schema.sql`.
4. In **Authentication > Providers**, enable Email.
5. Configure your production Site URL and redirect URLs after the Netlify site is created.

## 2. Bootstrap the Roottoo Platform Admin

1. Sign up using the Roottoo-controlled platform administrator email.
2. In Supabase, open **Authentication > Users** and copy that user's UUID.
3. In SQL Editor, run the following with the real UUID:

```sql
insert into public.platform_admins(user_id)
values ('YOUR-AUTH-USER-UUID')
on conflict do nothing;
```

Do not expose platform-admin table writes to company users. Keep the platform-admin account secured with a strong unique password and MFA.

## 3. Run locally

Requirements: Node.js 20 or later and npm.

```bash
npm install
cp .env.example .env
```

Set `.env` values:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-SUPABASE-ANON-KEY
```

Then:

```bash
npm run dev
```

## 4. Deploy to Netlify

1. Push this folder to a new GitHub repository.
2. In Netlify, choose **Add new site > Import an existing project**.
3. Select the repository.
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
7. Deploy.
8. Add the Netlify URL to Supabase Authentication redirect URLs.

The included `netlify.toml` provides SPA routing.

## 5. Role model

- `platform_admins`: Roottoo platform-level administrators
- `owner`: company owner
- `hr_admin`: company HR administrator
- `payroll_admin`: payroll operations
- `hr_user`: limited HR operations
- `accountant`: finance role
- `manager`: operational manager
- `employee`: employee self-service
- `viewer`: read-only company access

The SQL prevents ordinary company users from granting the `owner` or `hr_admin` roles through the provided membership policies. Platform-admin provisioning is deliberately manual and out-of-band.

## 6. Trial and paid subscription lifecycle

Approved company requests start a 30-day trial. Trial end dates are stored on the company record. Payment gateway activation is not included. Do not mark a company paid or activate a paid plan until payment is independently verified server-side using a payment provider webhook and verified transaction reference.

## 7. Before production

- Review SQL policies with a Supabase security specialist.
- Add MFA for platform administrators and company owners.
- Add server-side payroll calculation functions and immutable calculation snapshots.
- Implement payroll approval and lock transitions server-side; do not rely only on frontend controls.
- Add employee self-service policies scoped to the authenticated employee's linked profile.
- Encrypt or tokenise sensitive identifiers; do not store raw Aadhaar numbers.
- Add private Storage buckets and document access policies before enabling document uploads.
- Add automated tests for payroll formulas, leap years, rounding, arrears, join/exit proration and state-specific rules.
- Validate every statutory parameter against official central/state notifications before activating it.
- Add backups, monitoring, error reporting and a documented incident response process.

## Branding

**Roottoo Payroll360 — Powered by Roottoo Innovation**
