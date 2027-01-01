-- J081 (features/feature-02-academic-structure.md, J081-AC8). Every accepted
-- write of a subject option act stores its own intent: person, school, act and
-- content, written in the writing transaction. Additive only: one new table.
-- Forward recovery: deploy code that no longer reads it, then drop it in a
-- later migration (export its rows first).
create table public.school_option_intents (
 tenant_id uuid not null references public.tenants(id),
 intent_id uuid not null,
 organization_id uuid not null references public.organizations(id),
 actor_id uuid not null,
 act text not null check (act in ('draft','publish','select','propose','confirm','withdraw')),
 content_sha256 char(64) not null,
 record_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (tenant_id, intent_id)
);
create index school_option_intents_scope on public.school_option_intents (tenant_id, organization_id);
alter table public.school_option_intents enable row level security;
revoke all on public.school_option_intents from public, anon, authenticated;
create policy backend_only on public.school_option_intents for all to service_role using (true) with check (true);
revoke update, delete, truncate on public.school_option_intents from service_role;
grant select, insert on public.school_option_intents to service_role;
