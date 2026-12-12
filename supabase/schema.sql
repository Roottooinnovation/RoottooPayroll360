-- Roottoo Payroll360 | Initial schema
-- Run in a NEW Supabase project's SQL Editor.
-- Review this migration in staging before production.

create extension if not exists pgcrypto;

create type public.company_request_status as enum ('pending','approved','rejected');
create type public.company_status as enum ('active','suspended','archived');
create type public.membership_status as enum ('invited','active','suspended');
create type public.payroll_run_status as enum ('draft','calculated','approved','locked','cancelled');
create type public.rule_status as enum ('draft','verified','active','retired');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  gstin text,
  state text not null,
  city text,
  status public.company_status not null default 'active',
  subscription_status text not null default 'trial',
  trial_starts_at timestamptz,
  trial_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.company_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  gstin text,
  state text not null,
  city text,
  employee_count text,
  contact_phone text,
  contact_email text not null,
  requested_by uuid not null references auth.users(id),
  status public.company_request_status not null default 'pending',
  review_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.company_users (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','hr_admin','payroll_admin','hr_user','accountant','manager','employee','viewer')),
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  unique(company_id,user_id)
);

create table public.company_branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  branch_name text not null,
  state text not null,
  city text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  branch_id uuid references public.company_branches(id) on delete set null,
  employee_code text not null,
  first_name text not null,
  last_name text,
  email text,
  phone text,
  department text,
  designation text,
  joining_date date not null,
  exit_date date,
  employment_type text not null default 'permanent',
  basic_monthly numeric(14,2) not null default 0 check (basic_monthly >= 0),
  pan_encrypted text,
  uan text,
  esic_number text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,employee_code)
);

create table public.salary_structures (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  description text,
  is_active boolean not null default true,
  effective_from date not null,
  effective_to date,
  created_at timestamptz not null default now()
);

create table public.salary_components (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  structure_id uuid not null references public.salary_structures(id) on delete cascade,
  component_name text not null,
  component_type text not null check(component_type in ('earning','deduction','employer_contribution','reimbursement')),
  calculation_type text not null default 'fixed' check(calculation_type in ('fixed','percentage','formula')),
  amount numeric(14,2) not null default 0,
  percentage numeric(8,4),
  base_component text,
  is_taxable boolean not null default true,
  is_statutory boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.employee_salary_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  structure_id uuid not null references public.salary_structures(id),
  effective_from date not null,
  effective_to date,
  created_at timestamptz not null default now()
);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  attendance_date date not null,
  status text not null check(status in ('present','absent','half_day','leave','holiday','week_off')),
  hours_worked numeric(5,2) not null default 0,
  overtime_hours numeric(5,2) not null default 0,
  source text default 'manual',
  created_at timestamptz not null default now(),
  unique(employee_id,attendance_date)
);

create table public.leave_applications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  leave_type text not null,
  start_date date not null,
  end_date date not null,
  days numeric(6,2) not null,
  reason text,
  status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  period_month integer not null check(period_month between 1 and 12),
  period_year integer not null check(period_year between 2020 and 2200),
  period_start date not null,
  period_end date not null,
  status public.payroll_run_status not null default 'draft',
  total_gross numeric(16,2) not null default 0,
  total_deductions numeric(16,2) not null default 0,
  total_net numeric(16,2) not null default 0,
  created_by uuid references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  unique(company_id,period_month,period_year)
);

create table public.payroll_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  payroll_run_id uuid not null references public.payroll_runs(id) on delete cascade,
  employee_id uuid not null references public.employees(id),
  earnings jsonb not null default '{}'::jsonb,
  deductions jsonb not null default '{}'::jsonb,
  gross_pay numeric(14,2) not null default 0,
  total_deductions numeric(14,2) not null default 0,
  net_pay numeric(14,2) not null default 0,
  calculation_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(payroll_run_id,employee_id)
);

create table public.statutory_rules (
  id uuid primary key default gen_random_uuid(),
  jurisdiction_type text not null check(jurisdiction_type in ('central','state','union_territory')),
  jurisdiction text not null,
  rule_code text not null,
  rule_name text not null,
  employee_category text,
  industry text,
  zone text,
  effective_from date not null,
  effective_to date,
  parameters jsonb not null default '{}'::jsonb,
  official_source_url text,
  notification_reference text,
  published_on date,
  verification_status public.rule_status not null default 'draft',
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  company_id uuid references public.companies(id) on delete set null,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_table text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index idx_company_users_user on public.company_users(user_id);
create index idx_employees_company on public.employees(company_id);
create index idx_payroll_runs_company_period on public.payroll_runs(company_id,period_year,period_month);
create index idx_rules_jurisdiction_effective on public.statutory_rules(jurisdiction,effective_from,effective_to);

-- Automatically provision a profile when a new auth user is created.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name) values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict(id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.platform_admins where user_id=auth.uid());
$$;

create or replace function public.is_company_member(p_company uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.company_users
    where company_id=p_company and user_id=auth.uid() and status='active');
$$;

create or replace function public.has_company_role(p_company uuid, p_roles text[])
returns boolean language sql stable security definer set search_path=public as $$
  select public.is_platform_admin() or exists(
    select 1 from public.company_users
    where company_id=p_company and user_id=auth.uid()
      and status='active' and role=any(p_roles)
  );
$$;

-- Company request approval is server-side and platform-admin-only.
create or replace function public.approve_company_request(p_request_id uuid,p_trial_days integer default 30)
returns uuid language plpgsql security definer set search_path=public as $$
declare r public.company_requests%rowtype; new_company_id uuid;
begin
  if not public.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
  if p_trial_days < 1 or p_trial_days > 90 then raise exception 'Trial days must be between 1 and 90'; end if;
  select * into r from public.company_requests where id=p_request_id and status='pending' for update;
  if not found then raise exception 'Pending company request not found'; end if;
  insert into public.companies(name,legal_name,gstin,state,city,status,subscription_status,trial_starts_at,trial_ends_at)
  values(r.name,r.legal_name,r.gstin,r.state,r.city,'active','trial',now(),now()+make_interval(days=>p_trial_days))
  returning id into new_company_id;
  insert into public.company_users(company_id,user_id,role,status)
  values(new_company_id,r.requested_by,'owner','active');
  update public.company_requests set status='approved',reviewed_by=auth.uid(),reviewed_at=now()
  where id=p_request_id;
  insert into public.audit_logs(actor_id,action,entity_table,entity_id,after_data)
  values(auth.uid(),'approve_company_request','companies',new_company_id::text,
    jsonb_build_object('request_id',p_request_id,'trial_days',p_trial_days));
  return new_company_id;
end; $$;

-- Create a platform admin only through the SQL editor by inserting the authenticated user's UUID.
-- Never expose platform_admins writes to regular authenticated users.

alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.companies enable row level security;
alter table public.company_requests enable row level security;
alter table public.company_users enable row level security;
alter table public.company_branches enable row level security;
alter table public.employees enable row level security;
alter table public.salary_structures enable row level security;
alter table public.salary_components enable row level security;
alter table public.employee_salary_assignments enable row level security;
alter table public.attendance_records enable row level security;
alter table public.leave_applications enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.payroll_items enable row level security;
alter table public.statutory_rules enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles read own" on public.profiles for select to authenticated using(id=auth.uid() or public.is_platform_admin());
create policy "profiles update own" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());

create policy "platform admin read self" on public.platform_admins for select to authenticated using(user_id=auth.uid());

create policy "companies read membership" on public.companies for select to authenticated using(public.is_platform_admin() or public.is_company_member(id));
create policy "companies admin update" on public.companies for update to authenticated using(public.has_company_role(id,array['owner'])) with check(public.has_company_role(id,array['owner']));
create policy "platform admin company all" on public.companies for all to authenticated using(public.is_platform_admin()) with check(public.is_platform_admin());

create policy "requests submit own" on public.company_requests for insert to authenticated with check(requested_by=auth.uid() and status='pending');
create policy "requests read own or platform" on public.company_requests for select to authenticated using(requested_by=auth.uid() or public.is_platform_admin());
create policy "requests platform update" on public.company_requests for update to authenticated using(public.is_platform_admin()) with check(public.is_platform_admin());

create policy "company users read own company" on public.company_users for select to authenticated using(user_id=auth.uid() or public.has_company_role(company_id,array['owner','hr_admin']));
create policy "owner manage memberships" on public.company_users for insert to authenticated with check(public.has_company_role(company_id,array['owner']) and role not in ('owner','hr_admin'));
create policy "owner update memberships" on public.company_users for update to authenticated using(public.has_company_role(company_id,array['owner']) and role not in ('owner','hr_admin')) with check(public.has_company_role(company_id,array['owner']) and role not in ('owner','hr_admin'));
create policy "platform admin memberships" on public.company_users for all to authenticated using(public.is_platform_admin()) with check(public.is_platform_admin());

create policy "branches member read" on public.company_branches for select to authenticated using(public.is_company_member(company_id));
create policy "branches admin write" on public.company_branches for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin']));

create policy "employees member read" on public.employees for select to authenticated using(public.is_company_member(company_id));
create policy "employees admin insert" on public.employees for insert to authenticated with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin','hr_user']));
create policy "employees admin update" on public.employees for update to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin','hr_user'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin','hr_user']));
create policy "employees admin delete" on public.employees for delete to authenticated using(public.has_company_role(company_id,array['owner','hr_admin']));

create policy "salary structures member read" on public.salary_structures for select to authenticated using(public.is_company_member(company_id));
create policy "salary structures admin write" on public.salary_structures for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin']));
create policy "salary components member read" on public.salary_components for select to authenticated using(public.is_company_member(company_id));
create policy "salary components admin write" on public.salary_components for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin']));
create policy "salary assignments member read" on public.employee_salary_assignments for select to authenticated using(public.is_company_member(company_id));
create policy "salary assignments admin write" on public.employee_salary_assignments for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin']));

create policy "attendance member read" on public.attendance_records for select to authenticated using(public.is_company_member(company_id));
create policy "attendance manager write" on public.attendance_records for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin','hr_user','manager'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin','hr_user','manager']));
create policy "leave member read" on public.leave_applications for select to authenticated using(public.is_company_member(company_id));
create policy "leave manager write" on public.leave_applications for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','manager'])) with check(public.has_company_role(company_id,array['owner','hr_admin','manager']));

create policy "payroll run member read" on public.payroll_runs for select to authenticated using(public.is_company_member(company_id));
create policy "payroll run admin write" on public.payroll_runs for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin']));
create policy "payroll items member read" on public.payroll_items for select to authenticated using(public.is_company_member(company_id));
create policy "payroll items admin write" on public.payroll_items for all to authenticated using(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin'])) with check(public.has_company_role(company_id,array['owner','hr_admin','payroll_admin']));

create policy "rules visible to authenticated" on public.statutory_rules for select to authenticated using(
  verification_status in ('verified','active') or public.is_platform_admin()
);
create policy "platform admins manage rules" on public.statutory_rules for all to authenticated using(public.is_platform_admin()) with check(public.is_platform_admin());

create policy "audit read company admins" on public.audit_logs for select to authenticated using(
  public.is_platform_admin() or (company_id is not null and public.has_company_role(company_id,array['owner','hr_admin']))
);
create policy "audit insert company member" on public.audit_logs for insert to authenticated with check(
  actor_id=auth.uid() and (company_id is null or public.is_company_member(company_id))
);

grant usage on schema public to authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.platform_admins to authenticated;
grant select,update on public.companies to authenticated;
grant select,insert,update on public.company_requests to authenticated;
grant select,insert,update on public.company_users to authenticated;
grant select,insert,update,delete on public.company_branches, public.employees,
 public.salary_structures,public.salary_components,public.employee_salary_assignments,
 public.attendance_records,public.leave_applications,public.payroll_runs,public.payroll_items to authenticated;
grant select,insert,update on public.statutory_rules to authenticated;
grant select,insert on public.audit_logs to authenticated;
grant execute on function public.approve_company_request(uuid,integer) to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_company_member(uuid) to authenticated;
grant execute on function public.has_company_role(uuid,text[]) to authenticated;

-- Platform admin bootstrap (run after first signup; replace UUID):
-- insert into public.platform_admins(user_id) values ('YOUR-AUTH-USER-UUID');
