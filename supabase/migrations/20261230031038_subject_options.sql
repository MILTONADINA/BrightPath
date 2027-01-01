-- J081. A publication is an append-only fact about a sealed draft.
-- Additive only: every object here is new; no existing row or object is changed.
--
-- Forward recovery: to withdraw the feature, first deploy the code without the subject option routes, then
-- ship a new migration that drops the school_option_* tables (export their rows first). A wrong
-- publication is corrected by publishing a new version, never by editing rows.

create table public.school_option_drafts (
 id uuid primary key, tenant_id uuid not null references public.tenants(id),
 organization_id uuid not null references public.organizations(id),
 year_id uuid not null references public.academic_years(id),
 grade_id uuid references public.grade_levels(id), program_id uuid references public.programs(id),
 check (num_nonnulls(grade_id,program_id)=1),
 name varchar(100) not null check (btrim(name)<>''),
 minimum integer not null check(minimum>=0), maximum integer not null check(maximum>=minimum and maximum>0),
 base_version integer not null check(base_version>=0), drafted_by uuid not null,
 drafted_at timestamptz not null default now(),
 unique(tenant_id,organization_id,id), unique(tenant_id,organization_id,id,drafted_by)
);
create table public.school_option_members (
 tenant_id uuid not null, organization_id uuid not null, draft_id uuid not null,
 subject_code varchar(50) not null, primary key(tenant_id,organization_id,draft_id,subject_code),
 foreign key(tenant_id,organization_id,draft_id) references public.school_option_drafts(tenant_id,organization_id,id)
);
create table public.school_option_rules (
 tenant_id uuid not null, organization_id uuid not null, draft_id uuid not null,
 subject_code varchar(50) not null, other_code varchar(50) not null check(other_code<>subject_code),
 kind text not null check(kind in ('exclusion','prerequisite')),
 primary key(tenant_id,organization_id,draft_id,subject_code,other_code,kind),
 foreign key(tenant_id,organization_id,draft_id,subject_code) references public.school_option_members(tenant_id,organization_id,draft_id,subject_code)
);
create table public.school_option_publications (
 tenant_id uuid not null, organization_id uuid not null, draft_id uuid primary key,
 drafted_by uuid not null, published_by uuid not null check(published_by<>drafted_by),
 published_at timestamptz not null default now(), reason varchar(500) not null,
 unique(tenant_id,organization_id,draft_id),
 foreign key(tenant_id,organization_id,draft_id,drafted_by) references public.school_option_drafts(tenant_id,organization_id,id,drafted_by)
);
create table public.school_option_selections (
 id uuid primary key, tenant_id uuid not null, organization_id uuid not null,
 draft_id uuid not null, student_id uuid not null references public.students(id),
 submitted_by uuid not null, submitted_at timestamptz not null default now(),
 confirmed_by uuid, confirmed_at timestamptz, withdrawn_by uuid, withdrawn_at timestamptz,
 unique(tenant_id,organization_id,id,draft_id),
 foreign key(tenant_id,organization_id,draft_id) references public.school_option_publications(tenant_id,organization_id,draft_id)
);
create index school_option_student on public.school_option_selections(tenant_id,organization_id,student_id);
create table public.school_option_choices (
 tenant_id uuid not null, organization_id uuid not null, selection_id uuid not null, draft_id uuid not null,
 subject_code varchar(50) not null, enrollment_id uuid unique references public.student_subject_enrollments(id),
 primary key(tenant_id,organization_id,selection_id,subject_code),
 foreign key(tenant_id,organization_id,selection_id,draft_id) references public.school_option_selections(tenant_id,organization_id,id,draft_id),
 foreign key(tenant_id,organization_id,draft_id,subject_code) references public.school_option_members(tenant_id,organization_id,draft_id,subject_code)
);
