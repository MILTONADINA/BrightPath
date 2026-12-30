# b1229 cloud build: governed-catalogue-tables

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8p2-20261229` at `35f103fa10` (branch from that commit, not a later head), then merge the current `origin/dev`.
> Deliver ONE new branch `feature/cloud-b1229-b3-governed-catalogue-tables`; push only that branch; open no pull request; merge nothing into dev; no
> rebase, no force. Call no MCP tool. A later lane puts your work back as one piece.

A table review refused the governed catalogue publication tables: two JSON columns that code and SQL decide from, platform and school rows mixed behind
nullable tenant and school columns, and unique keys without scope. Make the change below. Its line numbers refer to 35f103fa10.

Paths: M1 = supabase/migrations/20261229214000_governed_catalogue_publications.sql, M2 = supabase/migrations/20261229214100_governed_catalogue_sources.sql,
P = backend/src/platform (SRC = catalogue-publication-source.helper.ts, PUB = catalogue-publication.helper.ts, WR = catalogue-publication-write.helper.ts).

## Change
Both migrations are new against dev and have never run anywhere: REWRITE them in place, stack no new migration.

### Tables (six)
Platform, keep the current names, DROP tenant_id, organization_id, scope_key and the org FKs:
- governed_catalogue_publications: DROP source_binding; ADD `source_digest text NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$')`; family CHECK = plan_entitlements, entitlement_operation_maps, provider_operation_contracts, exchange_connections, exchange_schema_versions, webhook_event_types; UNIQUE(family, catalogue_key, publication_version); UNIQUE(family, source_ref, source_version).
- governed_catalogue_sources: DROP body; family CHECK = the four non-commercial platform families; PK(family, source_ref, source_version); UNIQUE(family, source_ref, source_version, author_id).
- governed_catalogue_source_decisions: PK(family, source_ref, source_version, decision_version); FK(family, source_ref, source_version, author_id) to the source; CHECK(actor_id <> author_id) stays.

School, new, `tenant_id uuid NOT NULL, organization_id uuid NOT NULL`, FK to organizations(tenant_id, id), family CHECK = lms_video_provider_profiles, identifier_mappings:
- governed_school_catalogue_publications: as above; UNIQUE(tenant_id, organization_id, family, catalogue_key, publication_version); UNIQUE(tenant_id, organization_id, family, source_ref, source_version); UNIQUE(tenant_id, organization_id, id), with supersedes FK on all three columns.
- governed_school_catalogue_sources: PK(tenant_id, organization_id, family, source_ref, source_version); UNIQUE(the PK columns, author_id).
- governed_school_catalogue_source_decisions: PK(tenant_id, organization_id, family, source_ref, source_version, decision_version); FK to the source on the same scope and author.

### Typed columns that replace body
Both source tables, NOT NULL except supersedes_id: catalogue_key, publication_version, provenance_ref, reason, effective_from timestamptz, effective_to timestamptz, supersedes_id uuid. (source_ref, source_version, author_id already exist.)
Projection columns are nullable, with one CHECK per family: its required columns NOT NULL, every column it does not list NULL. A name listed under two families (`connection`, `legal_owner`, `schema_version`) is one shared column.

Platform:
- provider_operation_contracts: provider_operation, contract_version int, callback_class, algorithm, replay_window_seconds int, payload_max_bytes int
- exchange_connections: connection, connection_kind, legal_owner, certification_ref, schema_authority_ref, correction_contract_ref, disclosure_contract_ref
- exchange_schema_versions: connection, legal_owner, connection_publication_id uuid (FK platform publications), schema_version, schema_effective_from date, schema_effective_to date (nullable), certification_status
- webhook_event_types: event_type, schema_version, payload_contract_ref, allowed_fields text[], data_classes text[], max_payload_bytes int

School:
- lms_video_provider_profiles: operation, profile_version int, kill_switch_tripped boolean; nullable: provider_ref, account_ref, country_code, age_policy_ref, privacy_evidence_ref, accessibility_evidence_ref, custody_ref, webhook_reconciliation_ref, outage_ref, residency_retention_ref, cost_owner_ref, kill_switch_ref
- identifier_mappings: connection, internal_id uuid, external_id, mapping_effective_from date, mapping_effective_to date (nullable), provenance, verified_evidence_ref

Same RLS, revoke/grant and append-only triggers on all six; a scoped index on each school table.

### Readers to switch
- DECIDED (CTO): the school comes from the server's authenticated scope and is checked against the caller's grant. It is never accepted from the request
  body as authority. A caller who works in several schools may name one in the request; the server must prove the grant for it (named-approver check)
  before anything is read out or written, and every query carries tenant AND school.
- SRC:35-37 and 76-86: build the draft from columns. SRC:51-54: lock key includes tenant and school. SRC:55-75: choose the table by family; school predicate is tenant AND organization. SRC:141-159: replay compares typed columns; insert columns. SRC:180-222 and 238-246: column reads and inserts.
- PUB:66-105: choose the table by family; replay compares `source_digest`; insert it. Use `canonicalDigest(JSON.parse(JSON.stringify(s)))` (common/page-consistency.helper.ts:34-52). Passing `s` directly is wrong: canonicalJson renders every Date as {}.
- WR:83-86 and 96-99: drop the scope_key predicate (platform table).
- backend/prisma/schema.prisma (three models changed, three added); wave-l.publication-binding.spec.ts and catalogue-publication.spec-helper.ts fakes; spec rows and failing tests first.

## Platform reviewer path (CTO)
It refuses a support (impersonated) session before any grant read, and requires a live platform-operator grant and a fresh step-up
(`catalogue-publication.types.ts` about 173-178, `catalogue-publication-actor.helper.ts` about 19-22). The port stays refusing until then: do not bind
it to admit anyone without all three.

## Declarations
Add a `-- Scope classes` block for the SIX tables as they will be (platform three CONTROL_PLANE with owner, school three SCHOOL with owner). Add NO
allowlist, baseline, reviewed-catalogue or class-registry entry: the platform tables go to a table review on delivery; name them in your report with
what each holds. A finding that only such an entry would silence stays red and is listed.

PERSISTENCE BAR: `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; no finding for these tables except
the registry entry the review will decide. No JSON column that code or SQL decides from, no nullable tenant_id. RLS, revokes, grants and append-only
triggers on all six; no constraint or guard lost. Also: type check, migration order check, the specs of the files you change (spec rows and failing
tests first). NEVER regenerate the Dart client. LAST STEP: merge the then-current `origin/dev` and list conflicts left.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-governed-catalogue-tables-report.json`: `verdict` (DONE or PARTIAL), `head`, `tables`, `missing`,
`questions`. Your final message is one line starting DONE or PARTIAL.
