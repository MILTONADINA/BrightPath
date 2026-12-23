# Independent review: three closed-class tables, wiring wave a2

Date: 2026-12-23 03:26 CST. Commit reviewed: `1739dcc14cd25415a808098dad0370e7e531130a`. Migration: `supabase/migrations/20261223000000_24_schema_variant_lifecycle.sql`. Reviewer: the P1#56 journey agent, who wrote none of this code. Read-only: nothing in the preparer's checkout was changed, no test or database was run.

## Verdicts

| Table | Declared class | Verdict |
|---|---|---|
| `institution_schema_variant_drafts` | `PLATFORM_CATALOGUE` | REVIEWED-OK |
| `institution_schema_variant_publications` | `PLATFORM_CATALOGUE` | REVIEWED-OK |
| `locale_policy_control_intents` | `CONTROL_PLANE` | **FINDING**: it also holds rows about one tenant |

The two REVIEWED-OK verdicts cover the authorization contract at this commit, where no caller can pass the authority check (see "Authorization"). Review again when a real `CONTROL_PLANE_AUTHORITY` is bound.

## What a review has to state

`scope-class.helper.ts:22-30`: table, class, contract (ADR or spec section), reviewer independent of the author, date. Definition: `features/feature-14-domain-persistence.md:99` (FR-014) and `:342` (STRUCT-CLOSED-CLASS). PLATFORM_CATALOGUE is global reference data, read-only to tenants. CONTROL_PLANE is release, evidence and security-operation records, operator or release-tooling write only, no tenant route. Entry read as the model: `control_plane_pending_elevations` (`scope-class.helper.ts:100-110`).

## Finding: `locale_policy_control_intents`

The table is shared by two lifecycles (`locale-policy-control-intent.helper.ts:37` read, `:57` write).

- Variant lifecycle (`locale-policy-variant-lifecycle.service.ts:47-55`, `:74-82`): platform rows, no tenant.
- Jurisdiction lifecycle (`locale-policy-jurisdiction-lifecycle.service.ts:47-59` draft, `:74-91` publish): each row is about **one tenant**. The draft's `targetId` is `dto.tenant_id` (`:52`), `record_id` points at a row of `jurisdiction_profile_drafts` or `_publications`, which carry `tenant_id` (`schema.prisma:14076-14078`), and the replay read is scoped by `dto.tenant_id` (`:57`, `:89`).

So rows that belong to a tenant sit in a table with no `tenant_id`, and nothing in the row says which tenant. A tenant's erasure or export cannot find them except by joining through `record_id`. The precedent is `INV-TENANCY-032`: a tenant-bound row must not sit in the tenant-less table. The helper's own comment says it is for "writes that have no school", which is true and is not the same as no tenant.

The counter-argument, for whoever decides: it is an operator-only idempotency record with no tenant route, which reads like a "security-operation record" under CONTROL_PLANE. That would have to be written into the contract. As declared ("closed catalogue: no tenant_id, server-derived scope", migration header `:6-8`), the tenant of a jurisdiction row is chosen by the caller and not stored.

Ways to close it: keep tenant-targeted intents in a table with `tenant_id NOT NULL`, leaving the variant intents here; or a recorded ruling that operator intent rows stay CONTROL_PLANE when their target is a tenant, with the retention and erasure treatment stated.

## Readers and writers (`backend/src`, non-test)

Drafts:
- write `locale-policy-variant-lifecycle.helper.ts:129` (`insertVariantDraft`, `drafted_by` = authenticated actor)
- read `…helper.ts:157` (publish, by URL draft id), `:212` (replay, by stored `record_id`)
- list `…service.ts:95` (keyset page, no filter)

Publications:
- write `publications.create` in `publishVariantDraft` (`…helper.ts:163` alias, create after `:185`)
- read `…helper.ts:24` (`variantWithheld`, by variant id), `:44` (`withheldVariantIds`), `publications.findFirst` in publish (`:164-182`), `:220` (replay)
- list `…service.ts:104`
- school-facing reads: `settings/locale-policy.helper.ts:87` through `GET /settings/locale-policy` (`settings/locale-policy.controller.ts:47-75`: admission, `SupabaseGuard`, `LocalePolicyCapabilityGuard`, `assertSchoolInScope`); `locale-policy-level-structure.helper.ts:82` (`admittedVariant`), called from `…level-structure-effects.helper.ts:43,97` and `…subject-effects.helper.ts:43,93`

Intents: `locale-policy-control-intent.helper.ts:37` and `:57` only, inside the callers above.

## Judgement on the five points

**1. Class.** Drafts and publications: no tenant or school column, no foreign key into tenant data; the rows are versions of a global catalogue. Drafts are unpublished proposals that no tenant path reads. Intents: see the finding.

**2. Server-derived scope.** No caller-supplied tenant or school decides which variant rows are read or written. Caller ids do select catalogue rows: the draft id in the publish URL, `supersedes_variant_id` (checked against kind and code), and a school's `schema_variant_id` (selects which publication rows are consulted). Those are global records, not a scope. Actor ids come from the token (`requireActorId(req.user?.sub)`), operation names from the server. The intent lookup key is (actor, operation, intent_id), so a caller's `intent_id` only reaches that actor's own rows.

**Authorization.** Control routes (`locale-policy-control-routes.decorator.ts`): `LocalePolicyAdmissionGuard`, `SupabaseGuard`, `PlatformOperatorGrantGuard` (any live platform role grant, `platform-operator-grant.guard.ts:20-32`; no particular role). The service then asks `CONTROL_PLANE_AUTHORITY`, bound to `NoControlPlaneAuthority` (`locale-policy-lifecycle.module.ts:42`), which answers false to everyone (`locale-policy-authority.ports.ts:23-31`). So every control-plane read and write of these tables is refused today.

**3. Row security.** Enabled on all three (migration `:114`, `:122`, `:130`). One policy each, `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`. Not `FORCE`: the table owner and `service_role` bypass it, as elsewhere in this schema.

**4. Grants.** `REVOKE ALL … FROM PUBLIC, anon, authenticated` (`:120`, `:128`, `:136`). `service_role` holds all table privileges from the platform default (`20260420140000_grant_postgrest_access.sql:50-51`); the migration neither adds to nor narrows it. UPDATE, DELETE and TRUNCATE are refused for every role by the triggers (`:78-103`), which call `bp_locale_append_only_guard` (`20261110124451_24_locale_policy.sql:127-135`, raises `locale.append_only`). Nothing goes beyond the stated contract (backend only, append-only).

**5. Content.** No json column. Person ids `drafted_by`, `published_by`, `actor_id`: operator UUIDs, no foreign key. Free text: `reason` (500), `decision_ref` (200), `name` (255), `code` and `version` (50), length-limited in the DTOs; nothing stops an operator typing personal data into them, and no retention or erasure rule covers these tables. None of this is excluded by either class. `intents.record_id` is the reference into tenant data named in the finding.

## Outside the three verdicts

- `feature-14-domain-persistence.md:342` also requires each closed table to be declared in `docs/database-schema.md`. None of the three is there at this commit (only `lms_measurement_evidence` has such a section). Add it with the registry entries.
- The same migration puts append-only triggers on the existing `institution_schema_variants`. I found no code or migration that updates or deletes its rows; its only writer is `…variant-lifecycle.helper.ts:185` (create).

## Commands

`git -C <checkout> show 1739dcc14c:<path>` and `git -C <checkout> grep -n <pattern> 1739dcc14c -- <paths>`, plus two direct reads of files unchanged since (`20260420140000_grant_postgrest_access.sql`, `settings/locale-policy.controller.ts`).

## Not determined

- Nothing was executed: grants, policies and triggers are read from SQL, not from a replayed database. Gates [72] and [73] were not run, so whether [73] also wants these tables in `migration-rls-control-plane-allowlist.json` (only `institution_schema_variants` is listed) is open.
- Whether any release profile admits these routes (they have catalogue entries in `release-catalogue/fragments/wave-a2.entries.ts`).
- The guards of the level-structure and subject write routes that reach `admittedVariant` were not traced; they read global rows only.
- The jurisdiction tables themselves were not reviewed.
