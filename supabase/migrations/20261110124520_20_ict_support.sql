-- Feature 20 (features/feature-20-ict-support.md), BPA-ICT-SUPPORT.
-- One migration for the round: tickets, then devices/custody, then
-- services/integration changes (no cross-section foreign key). Each section keeps its own header and rollback notes.
BEGIN;

-- ======================================================================
-- Section: g1 tickets (FR-001..004, FR-010, FR-015, US-20.1, US-20.3)
-- ======================================================================
-- BPA-ICT-SUPPORT (feature 20), group g1: tickets.
-- FR-001, FR-002, FR-003, FR-004, FR-010, FR-015; US-20.1, US-20.3.
-- Spec: features/feature-20-ict-support.md (Data Model Requirements, Rollout).
--
-- 1. ict_support_tickets: tenant + ADR-006 leaf scoped ticket rows with a
--    closed vocabulary, DB-mirrored DTO bounds, a version for compare-and-set
--    and a (tenant_id, intent_id) idempotency backstop.
-- 2. ict_support_ticket_intents: durable ZERO_OR_ONE intent ledger for create,
--    assign and status change (operation, actor, scope, semantic digest).
-- 3. ict_support_ticket_backfill_quarantine: legacy rows that cannot be mapped.
-- 4. Static RLS + deny-direct policies on every new table (no DO/EXECUTE).
-- 5. Backfill from tenant_settings `it_ticket_*` rows; the legacy rows stay
--    in place and become read-only (no UPDATE, no new INSERT) for one release.
-- Rollback (expand phase, additive): DROP the three tables and the trigger;
-- the legacy JSON rows are untouched and remain the source until read switch.

-- ------------------------------------------------------------ 1. tickets
CREATE TABLE IF NOT EXISTS public.ict_support_tickets (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  requested_by              uuid NOT NULL,
  assigned_to               uuid,
  title                     text NOT NULL,
  description               text,
  category                  varchar(16) NOT NULL,
  priority                  varchar(16) NOT NULL DEFAULT 'normal',
  status                    varchar(16) NOT NULL DEFAULT 'open',
  escalation_class          varchar(32) NOT NULL DEFAULT 'NONE',
  resolution_note           text,
  resolution_evidence_class varchar(48),
  resolution_evidence_ref   varchar(128),
  resolved_at               timestamptz,
  intent_id                 uuid NOT NULL,
  version                   integer NOT NULL DEFAULT 1,
  legacy_setting_id         uuid,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_support_tickets_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT ict_support_tickets_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT ict_support_tickets_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT ict_support_tickets_title_len
    CHECK (btrim(title) <> '' AND char_length(title) <= 120),
  CONSTRAINT ict_support_tickets_description_len
    CHECK (description IS NULL OR char_length(description) <= 4000),
  CONSTRAINT ict_support_tickets_resolution_note_len
    CHECK (resolution_note IS NULL OR char_length(resolution_note) <= 2000),
  CONSTRAINT ict_support_tickets_category_vocab
    CHECK (category IN ('hardware', 'software', 'network', 'email', 'security', 'account', 'other')),
  CONSTRAINT ict_support_tickets_priority_vocab
    CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  CONSTRAINT ict_support_tickets_status_vocab
    CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  CONSTRAINT ict_support_tickets_escalation_vocab
    CHECK (escalation_class IN ('NONE', 'IDENTITY_RECOVERY_REQUEST', 'IMPERSONATION_REQUEST',
                                'PRODUCTION_ACCESS_REQUEST', 'SECRET_REQUEST')),
  CONSTRAINT ict_support_tickets_evidence_vocab
    CHECK (resolution_evidence_class IS NULL OR resolution_evidence_class IN
           ('RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED', 'EVIDENCE_REFERENCED')),
  -- Closure always records an evidence class; an open ticket records none.
  CONSTRAINT ict_support_tickets_closure_evidence
    CHECK ((status IN ('resolved', 'closed')) = (resolution_evidence_class IS NOT NULL)),
  -- "EVIDENCE_REFERENCED" only with a reference; a reference never without it.
  CONSTRAINT ict_support_tickets_evidence_ref_consistent
    CHECK ((resolution_evidence_class = 'EVIDENCE_REFERENCED') = (resolution_evidence_ref IS NOT NULL)),
  CONSTRAINT ict_support_tickets_evidence_ref_shape
    CHECK (resolution_evidence_ref IS NULL OR resolution_evidence_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),
  CONSTRAINT ict_support_tickets_version_positive CHECK (version >= 1)
);

-- Keyset paging (tenant, leaf, created_at, id) and requester-own reads.
CREATE INDEX IF NOT EXISTS ict_support_tickets_keyset_idx
  ON public.ict_support_tickets (tenant_id, organization_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS ict_support_tickets_requester_idx
  ON public.ict_support_tickets (tenant_id, requested_by, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS ict_support_tickets_status_idx
  ON public.ict_support_tickets (tenant_id, organization_id, status, priority);
CREATE UNIQUE INDEX IF NOT EXISTS ict_support_tickets_legacy_key
  ON public.ict_support_tickets (legacy_setting_id) WHERE legacy_setting_id IS NOT NULL;

-- ------------------------------------------------------------ 2. intents
CREATE TABLE IF NOT EXISTS public.ict_support_ticket_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  operation_id    varchar(64) NOT NULL
                    CHECK (operation_id IN ('ict.ticket.create', 'ict.ticket.assign', 'ict.ticket.status')),
  actor_id        uuid NOT NULL,
  request_digest  char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  ticket_id       uuid NOT NULL,
  result_version  integer NOT NULL CHECK (result_version >= 1),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_support_ticket_intents_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT ict_support_ticket_intents_ticket_fk FOREIGN KEY (ticket_id, tenant_id)
    REFERENCES public.ict_support_tickets (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT ict_support_ticket_intents_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS ict_support_ticket_intents_ticket_idx
  ON public.ict_support_ticket_intents (tenant_id, ticket_id);

-- Intent rows are append-only evidence of a committed effect.
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_support_ticket_intents FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_support_ticket_intents FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_support_ticket_intents FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_support_ticket_intents FROM service_role;

-- ------------------------------------------------------------ 3. quarantine
CREATE TABLE IF NOT EXISTS public.ict_support_ticket_backfill_quarantine (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_setting_id uuid NOT NULL,
  reason            varchar(32) NOT NULL CHECK (reason IN (
                      'leaf_unresolved', 'requester_unresolved', 'title_invalid',
                      'description_too_long', 'category_invalid', 'priority_invalid',
                      'status_invalid', 'assignee_unresolved')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_support_ticket_backfill_quarantine_key UNIQUE (source_setting_id, reason)
);

-- ------------------------------------------------------------ 4. RLS (static)
-- Clients never read or write these tables directly; NestJS is the only path.
ALTER TABLE public.ict_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ict_support_ticket_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ict_support_ticket_backfill_quarantine ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ict_support_tickets_deny_direct ON public.ict_support_tickets;
CREATE POLICY ict_support_tickets_deny_direct ON public.ict_support_tickets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS ict_support_ticket_intents_deny_direct ON public.ict_support_ticket_intents;
CREATE POLICY ict_support_ticket_intents_deny_direct ON public.ict_support_ticket_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS ict_support_ticket_backfill_quarantine_deny_direct ON public.ict_support_ticket_backfill_quarantine;
CREATE POLICY ict_support_ticket_backfill_quarantine_deny_direct ON public.ict_support_ticket_backfill_quarantine
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.ict_support_tickets FROM anon, authenticated;
REVOKE ALL ON public.ict_support_ticket_intents FROM anon, authenticated;
REVOKE ALL ON public.ict_support_ticket_backfill_quarantine FROM anon, authenticated;

-- ------------------------------------------------------------ 5. backfill
-- Deterministic and re-runnable: the legacy row id is the backfilled ticket's
-- intent_id and legacy_setting_id; every insert is ON CONFLICT DO NOTHING.
-- Unmappable rows are quarantined for review, never defaulted to tenant-wide
-- and never guessed into a vocabulary value.
CREATE TEMP TABLE ict_ticket_backfill_candidates ON COMMIT DROP AS
SELECT
  ts.id                                                  AS source_id,
  ts.tenant_id                                           AS tenant_id,
  COALESCE(ts.created_at, now())                         AS created_at,
  COALESCE(ts.updated_at, ts.created_at, now())          AS updated_at,
  NULLIF(btrim(ts.settings->>'organization_id'), '')     AS org_text,
  NULLIF(btrim(ts.settings->>'requested_by'), '')        AS requester_text,
  NULLIF(btrim(ts.settings->>'assigned_to'), '')         AS assignee_text,
  btrim(COALESCE(ts.settings->>'title', ''))             AS title,
  NULLIF(ts.settings->>'description', '')                AS description,
  NULLIF(btrim(ts.settings->>'category'), '')            AS category,
  COALESCE(NULLIF(btrim(ts.settings->>'priority'), ''), 'normal') AS priority,
  COALESCE(NULLIF(btrim(ts.settings->>'status'), ''), 'open')     AS status,
  NULLIF(btrim(ts.settings->>'resolved_at'), '')         AS resolved_text
FROM public.tenant_settings ts
WHERE LEFT(ts.setting_category, LENGTH('it_ticket_')) = 'it_ticket_';

ALTER TABLE ict_ticket_backfill_candidates
  ADD COLUMN organization_id uuid,
  ADD COLUMN requester_id uuid,
  ADD COLUMN assignee_id uuid,
  ADD COLUMN resolved_at timestamptz,
  ADD COLUMN reject_reason text;

UPDATE ict_ticket_backfill_candidates c
SET organization_id = o.id
FROM public.organizations o
WHERE c.org_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND o.id = c.org_text::uuid
  AND o.tenant_id = c.tenant_id;

UPDATE ict_ticket_backfill_candidates c
SET requester_id = c.requester_text::uuid
WHERE c.requester_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

UPDATE ict_ticket_backfill_candidates c
SET assignee_id = c.assignee_text::uuid
WHERE c.assignee_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

-- ISO-8601 timestamps only; anything else leaves resolved_at NULL.
UPDATE ict_ticket_backfill_candidates c
SET resolved_at = c.resolved_text::timestamptz
WHERE c.resolved_text ~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}(:?\d{2})?)?$';

UPDATE ict_ticket_backfill_candidates
SET reject_reason = CASE
  WHEN organization_id IS NULL THEN 'leaf_unresolved'
  WHEN requester_id IS NULL THEN 'requester_unresolved'
  WHEN title = '' OR char_length(title) > 120 THEN 'title_invalid'
  WHEN description IS NOT NULL AND char_length(description) > 4000 THEN 'description_too_long'
  WHEN category IS NULL OR category NOT IN ('hardware', 'software', 'network', 'email', 'security', 'account', 'other') THEN 'category_invalid'
  WHEN priority NOT IN ('low', 'normal', 'high', 'critical') THEN 'priority_invalid'
  WHEN status NOT IN ('open', 'in_progress', 'resolved', 'closed') THEN 'status_invalid'
  ELSE NULL
END;

INSERT INTO public.ict_support_ticket_backfill_quarantine (tenant_id, source_setting_id, reason)
SELECT tenant_id, source_id, reject_reason
FROM ict_ticket_backfill_candidates
WHERE reject_reason IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.ict_support_ticket_backfill_quarantine (tenant_id, source_setting_id, reason)
SELECT tenant_id, source_id, 'assignee_unresolved'
FROM ict_ticket_backfill_candidates
WHERE reject_reason IS NULL AND assignee_text IS NOT NULL AND assignee_id IS NULL
ON CONFLICT DO NOTHING;

-- Legacy closures carry no evidence, so they are recorded truthfully as
-- "resolved locally, no provider effect evidenced". Legacy text is NOT screened
-- by SQL: the nightly content re-scan (ict_content_screen_miss_total) covers it.
INSERT INTO public.ict_support_tickets (
  tenant_id, organization_id, requested_by, assigned_to, title, description,
  category, priority, status, escalation_class, resolution_evidence_class,
  resolved_at, intent_id, version, legacy_setting_id, created_at, updated_at)
SELECT tenant_id, organization_id, requester_id, assignee_id, title, description,
       category, priority, status, 'NONE',
       CASE WHEN status IN ('resolved', 'closed')
            THEN 'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED' END,
       CASE WHEN status IN ('resolved', 'closed') THEN resolved_at END,
       source_id, 1, source_id, created_at, updated_at
FROM ict_ticket_backfill_candidates
WHERE reject_reason IS NULL
ON CONFLICT DO NOTHING;

-- Legacy rows stay as they are and read-only: no UPDATE of an it_ticket_* row
-- and no new it_ticket_* row. DELETE stays possible so tenant deletion cascades
-- are not blocked; contraction happens in a later release (Rollout step 6).
CREATE OR REPLACE FUNCTION public.bp_ict_legacy_ticket_read_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ict.legacy_ticket_rows_read_only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS tenant_settings_ict_legacy_ticket_no_update ON public.tenant_settings;
CREATE TRIGGER tenant_settings_ict_legacy_ticket_no_update
  BEFORE UPDATE ON public.tenant_settings
  FOR EACH ROW
  WHEN (LEFT(OLD.setting_category, 10) = 'it_ticket_' OR LEFT(NEW.setting_category, 10) = 'it_ticket_')
  EXECUTE FUNCTION public.bp_ict_legacy_ticket_read_only();

DROP TRIGGER IF EXISTS tenant_settings_ict_legacy_ticket_no_insert ON public.tenant_settings;
CREATE TRIGGER tenant_settings_ict_legacy_ticket_no_insert
  BEFORE INSERT ON public.tenant_settings
  FOR EACH ROW
  WHEN (LEFT(NEW.setting_category, 10) = 'it_ticket_')
  EXECUTE FUNCTION public.bp_ict_legacy_ticket_read_only();


-- ======================================================================
-- Section: g2 devices and custody (FR-011, US-20.2)
-- ======================================================================
-- Feature 20, BP-ICT-DEVICE-INVENTORY-001 (FR-011, US-20.2).
-- Device inventory with append-only custody history, replacing the
-- tenant_settings `it_device_*` JSON rows (expand phase: the legacy rows are
-- copied, never modified or deleted, and stay authoritative until the read
-- switch is proven; Rollout step 2).
--
-- Scope: every row carries tenant_id and the ADR-006 leaf organization_id with
-- composite same-scope foreign keys. A NULL organization is never a wildcard.
-- No credential, serial, network address, OS image, note or other private
-- device content column exists on these tables.
--
-- The baseline table public.it_devices (20260117000000_baseline.sql) is unused
-- by the backend (no Prisma model) and is left untouched by this migration.
--
-- Rollback (expand phase only, nothing reads these tables before the switch):
--   DROP TABLE public.ict_device_backfill_quarantine;
--   DROP TABLE public.ict_device_custody_events;
--   DROP TABLE public.ict_devices;
--   DROP FUNCTION public.bp_ict_custody_append_only_guard();
-- The tenant_settings rows are unchanged, so no data is lost by rolling back.

CREATE TABLE IF NOT EXISTS public.ict_devices (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  asset_tag             varchar(64) NOT NULL CHECK (asset_tag ~ '^[A-Za-z0-9._-]{1,64}$'),
  type                  varchar(64) NOT NULL CHECK (type ~ '^[A-Za-z0-9 ._-]{1,64}$'),
  status                varchar(16) NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'in_repair', 'retired', 'lost')),
  current_custodian_id  uuid,
  location              varchar(120) CHECK (location IS NULL OR char_length(location) <= 120),
  version               integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  intent_id             uuid NOT NULL,
  intent_digest         text NOT NULL CHECK (char_length(intent_digest) BETWEEN 1 AND 128),
  created_by            uuid,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_devices_leaf_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT ict_devices_asset_tag_key UNIQUE (tenant_id, asset_tag),
  CONSTRAINT ict_devices_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT ict_devices_scope_identity_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS ict_devices_scope_page_idx
  ON public.ict_devices (tenant_id, organization_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.ict_device_custody_events (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  device_id          uuid NOT NULL,
  sequence_no        integer NOT NULL CHECK (sequence_no >= 1),
  from_custodian_id  uuid,
  to_custodian_id    uuid,
  effective_at       timestamptz NOT NULL DEFAULT now(),
  reason             varchar(200) NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 200),
  -- NULL only for rows copied from the legacy JSON, which carry no actor.
  actor_id           uuid,
  intent_id          uuid NOT NULL,
  intent_digest      text NOT NULL CHECK (char_length(intent_digest) BETWEEN 1 AND 128),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_device_custody_events_device_fk FOREIGN KEY (tenant_id, organization_id, device_id)
    REFERENCES public.ict_devices (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT ict_device_custody_events_intent_key UNIQUE (tenant_id, intent_id),
  -- One transition per device version: a concurrent correction loses here.
  CONSTRAINT ict_device_custody_events_sequence_key UNIQUE (device_id, sequence_no),
  CONSTRAINT ict_device_custody_events_actor_check CHECK (actor_id IS NOT NULL OR reason = 'backfill')
);

CREATE INDEX IF NOT EXISTS ict_device_custody_events_scope_idx
  ON public.ict_device_custody_events (tenant_id, organization_id, device_id, sequence_no);

-- Legacy rows that cannot be mapped to a leaf or a valid record are listed for
-- review, never defaulted to tenant-wide (Rollout step 2).
CREATE TABLE IF NOT EXISTS public.ict_device_backfill_quarantine (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_setting_id  uuid NOT NULL,
  reason             varchar(32) NOT NULL CHECK (reason IN (
                       'leaf_unresolved', 'asset_tag_invalid', 'asset_tag_duplicate',
                       'type_invalid', 'status_invalid', 'custodian_unresolved')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_device_backfill_quarantine_key UNIQUE (source_setting_id, reason)
);

-- Append-only custody history: no UPDATE, DELETE or TRUNCATE for any role.
CREATE OR REPLACE FUNCTION public.bp_ict_custody_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ict.device_custody_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS ict_device_custody_events_append_only ON public.ict_device_custody_events;
CREATE TRIGGER ict_device_custody_events_append_only
  BEFORE UPDATE OR DELETE ON public.ict_device_custody_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_ict_custody_append_only_guard();

DROP TRIGGER IF EXISTS ict_device_custody_events_no_truncate ON public.ict_device_custody_events;
CREATE TRIGGER ict_device_custody_events_no_truncate
  BEFORE TRUNCATE ON public.ict_device_custody_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_ict_custody_append_only_guard();

REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_device_custody_events FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_device_custody_events FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_device_custody_events FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.ict_device_custody_events FROM service_role;

-- RLS: static, per table. Clients never read or write these tables directly;
-- the NestJS backend is the only path (CLAUDE.md rule 3).
ALTER TABLE public.ict_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ict_device_custody_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ict_device_backfill_quarantine ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ict_devices_deny_direct ON public.ict_devices;
CREATE POLICY ict_devices_deny_direct ON public.ict_devices
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS ict_device_custody_events_deny_direct ON public.ict_device_custody_events;
CREATE POLICY ict_device_custody_events_deny_direct ON public.ict_device_custody_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS ict_device_backfill_quarantine_deny_direct ON public.ict_device_backfill_quarantine;
CREATE POLICY ict_device_backfill_quarantine_deny_direct ON public.ict_device_backfill_quarantine
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- Backfill from tenant_settings `it_device_*` rows. Deterministic and
-- re-runnable: the legacy row id is the backfilled device's intent_id, and
-- every insert is ON CONFLICT DO NOTHING. Only the minimum inventory columns
-- are copied; serial_number, manufacturer, model and name stay in the legacy
-- row and are not carried forward (minimization, SC-005).
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE ict_device_backfill_candidates ON COMMIT DROP AS
SELECT
  ts.id                                            AS source_id,
  ts.tenant_id                                     AS tenant_id,
  COALESCE(ts.created_at, now())                   AS created_at,
  NULLIF(btrim(ts.settings->>'organization_id'), '') AS org_text,
  NULLIF(btrim(ts.settings->>'asset_tag'), '')     AS asset_tag,
  NULLIF(btrim(ts.settings->>'type'), '')          AS type,
  COALESCE(NULLIF(btrim(ts.settings->>'status'), ''), 'active') AS status,
  NULLIF(btrim(ts.settings->>'location'), '')      AS location,
  NULLIF(btrim(ts.settings->>'assigned_to'), '')   AS custodian_text
FROM public.tenant_settings ts
WHERE LEFT(ts.setting_category, LENGTH('it_device_')) = 'it_device_';

ALTER TABLE ict_device_backfill_candidates
  ADD COLUMN organization_id uuid,
  ADD COLUMN custodian_id uuid,
  ADD COLUMN reject_reason text,
  ADD COLUMN tag_rank bigint;

UPDATE ict_device_backfill_candidates c
SET organization_id = o.id
FROM public.organizations o
WHERE c.org_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND o.id = c.org_text::uuid
  AND o.tenant_id = c.tenant_id;

UPDATE ict_device_backfill_candidates
SET reject_reason = CASE
  WHEN organization_id IS NULL THEN 'leaf_unresolved'
  WHEN asset_tag IS NULL OR asset_tag !~ '^[A-Za-z0-9._-]{1,64}$' THEN 'asset_tag_invalid'
  WHEN type IS NULL OR type !~ '^[A-Za-z0-9 ._-]{1,64}$' THEN 'type_invalid'
  WHEN status NOT IN ('active', 'in_repair', 'retired', 'lost') THEN 'status_invalid'
  ELSE NULL
END;

UPDATE ict_device_backfill_candidates c
SET tag_rank = r.rank
FROM (
  SELECT source_id,
         ROW_NUMBER() OVER (PARTITION BY tenant_id, asset_tag ORDER BY created_at, source_id) AS rank
  FROM ict_device_backfill_candidates
  WHERE reject_reason IS NULL
) r
WHERE r.source_id = c.source_id;

UPDATE ict_device_backfill_candidates c
SET reject_reason = 'asset_tag_duplicate'
WHERE c.reject_reason IS NULL
  AND (c.tag_rank > 1 OR EXISTS (
    SELECT 1 FROM public.ict_devices d
    WHERE d.tenant_id = c.tenant_id AND d.asset_tag = c.asset_tag AND d.intent_id <> c.source_id));

-- A legacy custodian is carried forward only when it is the id of a staff
-- principal of the same tenant holding a role in the device's leaf (or an
-- explicit tenant-wide row); a free-text name is never guessed into an id.
UPDATE ict_device_backfill_candidates c
SET custodian_id = c.custodian_text::uuid
WHERE c.reject_reason IS NULL
  AND c.custodian_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = c.custodian_text::uuid
      AND ur.tenant_id = c.tenant_id
      AND (ur.organization_id = c.organization_id OR ur.organization_id IS NULL)
      AND ur.role NOT IN ('student', 'parent'));

INSERT INTO public.ict_device_backfill_quarantine (tenant_id, source_setting_id, reason)
SELECT tenant_id, source_id, reject_reason
FROM ict_device_backfill_candidates
WHERE reject_reason IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.ict_device_backfill_quarantine (tenant_id, source_setting_id, reason)
SELECT tenant_id, source_id, 'custodian_unresolved'
FROM ict_device_backfill_candidates
WHERE reject_reason IS NULL AND custodian_text IS NOT NULL AND custodian_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.ict_devices (
  tenant_id, organization_id, asset_tag, type, status, current_custodian_id,
  location, version, intent_id, intent_digest, created_by, created_at, updated_at)
SELECT tenant_id, organization_id, asset_tag, type, status, custodian_id,
       LEFT(location, 120), 1, source_id, 'backfill', NULL, created_at, now()
FROM ict_device_backfill_candidates
WHERE reject_reason IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.ict_device_custody_events (
  tenant_id, organization_id, device_id, sequence_no, from_custodian_id,
  to_custodian_id, effective_at, reason, actor_id, intent_id, intent_digest)
SELECT d.tenant_id, d.organization_id, d.id, 1, NULL,
       d.current_custodian_id, d.created_at, 'backfill', NULL, d.intent_id, 'backfill'
FROM public.ict_devices d
WHERE d.intent_digest = 'backfill' AND d.current_custodian_id IS NOT NULL
ON CONFLICT DO NOTHING;


-- ======================================================================
-- Section: g3 services and integration changes (FR-012, FR-013, US-20.4, US-20.5)
-- ======================================================================
-- Feature 20 (feature-20-ict-support.md): BP-ICT-SERVICE-INVENTORY-001 (FR-013,
-- US-20.4) and BP-ICT-INTEGRATION-ADMIN-001 (FR-012, US-20.5).
--
-- Expand-only. Adds the ICT service/integration dependency records, the
-- integration configuration change requests and the ZERO_OR_ONE intent ledger
-- for both. Nothing here enables an operation: every route stays behind the
-- release-authority marker (FIRST_SCHOOL_PORTAL_V1 admits no ICT row) and the
-- provider effect is disabled (O-20-1).
--
-- Scope: every table carries tenant_id and the ADR-006 leaf organization_id
-- with composite same-scope foreign keys. A NULL organization_id is never a
-- wildcard (columns are NOT NULL). No table has a credential column; reference
-- columns refuse secret-shaped values in the database as in the DTO.
-- RLS: enabled per table with static deny-direct policies; the backend reaches
-- these tables only as service_role, which predicates tenant AND leaf AND id.
-- Rollback: DROP the three tables and the two functions (no existing data).

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- Mirrors isSecretShaped() in backend/src/it-support/services/ict-reference.validator.ts.
CREATE OR REPLACE FUNCTION public.bp_ict_secret_shaped(value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT value IS NOT NULL AND (
       value ~* '(password|passwd|pwd=|secret|token|bearer|api[_-]?key|apikey|private[_-]?key|client[_-]?secret|sk_live|sk_test|pk_live|rk_live|xox[abprs]-|ghp_|gho_|github_pat_|-----begin)'
    OR value ~ '(AKIA|ASIA)[A-Z0-9]{16}'
    OR value ~ 'eyJ[A-Za-z0-9_-]{6,}'
    OR value ~* '[a-z][a-z0-9+.-]*://[^/[:space:]]*@'
    OR value ~ '[A-Za-z0-9+/]{32,}'
  );
$$;

-- Opaque reference: bounded, no whitespace, slash, scheme or query; not secret-shaped.
CREATE OR REPLACE FUNCTION public.bp_ict_opaque_reference_ok(value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT value IS NULL
      OR (value ~ '^[A-Za-z0-9._:-]{1,128}$' AND NOT public.bp_ict_secret_shaped(value));
$$;

-- ---------------------------------------------------------------------------
-- ict_service_records (BP-ICT-SERVICE-INVENTORY-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ict_service_records (
  id                              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id                 uuid NOT NULL,
  name                            text NOT NULL,
  owner_id                        uuid NOT NULL,
  status                          text NOT NULL,
  approved_reference_kind         text,
  approved_reference              text,
  approved_reference_label        text,
  provider_account_ref            text,
  environment                     text,
  separate_authority_dependencies text[] NOT NULL,
  version                         integer NOT NULL DEFAULT 1,
  created_by                      uuid NOT NULL,
  updated_by                      uuid,
  created_at                      timestamptz NOT NULL DEFAULT now(),
  updated_at                      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_service_records_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT ict_service_records_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT ict_service_records_name_check CHECK (
    char_length(name) BETWEEN 1 AND 120
    AND name !~ '[\r\n\t]' AND name !~ '://'
    AND NOT public.bp_ict_secret_shaped(name)
  ),
  CONSTRAINT ict_service_records_status_check CHECK (status IN ('planned', 'in_use', 'retired')),
  CONSTRAINT ict_service_records_reference_pair CHECK (
    (approved_reference_kind IS NULL) = (approved_reference IS NULL)
    AND (approved_reference IS NOT NULL OR approved_reference_label IS NULL)
  ),
  CONSTRAINT ict_service_records_reference_not_secret CHECK (
    public.bp_ict_opaque_reference_ok(approved_reference)
    AND public.bp_ict_opaque_reference_ok(approved_reference_kind)
    AND (approved_reference_label IS NULL OR (
      char_length(approved_reference_label) <= 120
      AND approved_reference_label !~ '[\r\n\t]' AND approved_reference_label !~ '://'
      AND NOT public.bp_ict_secret_shaped(approved_reference_label)))
  ),
  CONSTRAINT ict_service_records_binding_not_secret CHECK (
    public.bp_ict_opaque_reference_ok(provider_account_ref)
    AND public.bp_ict_opaque_reference_ok(environment)
  ),
  CONSTRAINT ict_service_records_dependencies_check CHECK (
    cardinality(separate_authority_dependencies) BETWEEN 1 AND 4
    AND separate_authority_dependencies <@ ARRAY[
      'BP-INT-PROVIDER-001', 'BP-RELEASE-ACTIVATION-001',
      'BP-IDENTITY-RECOVERY-001', 'BP-ICT-INTEGRATION-ADMIN-001'
    ]::text[]
  ),
  CONSTRAINT ict_service_records_version_check CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_ict_service_records_page
  ON public.ict_service_records (tenant_id, organization_id, created_at DESC, id DESC);

ALTER TABLE public.ict_service_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ict_service_records FROM anon, authenticated;
DROP POLICY IF EXISTS ict_service_records_deny_direct ON public.ict_service_records;
CREATE POLICY ict_service_records_deny_direct ON public.ict_service_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- ict_integration_changes (BP-ICT-INTEGRATION-ADMIN-001)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ict_integration_changes (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id               uuid NOT NULL,
  service_id                    uuid NOT NULL,
  provider_account_ref          text NOT NULL,
  environment                   text NOT NULL,
  configuration_ref             text NOT NULL,
  state                         text NOT NULL DEFAULT 'proposed',
  proposed_by                   uuid NOT NULL,
  reviewed_by                   uuid,
  reviewed_provider_account_ref text,
  reviewed_environment          text,
  reviewer_evidence_ref         text,
  reviewed_at                   timestamptz,
  applied_by                    uuid,
  applied_at                    timestamptz,
  provider_receipt_ref          text,
  version                       integer NOT NULL DEFAULT 1,
  created_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_integration_changes_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT ict_integration_changes_service_fk FOREIGN KEY (tenant_id, organization_id, service_id)
    REFERENCES public.ict_service_records (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT ict_integration_changes_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT ict_integration_changes_state_check
    CHECK (state IN ('proposed', 'approved', 'rejected', 'applied')),
  CONSTRAINT ict_integration_changes_refs_not_secret CHECK (
    public.bp_ict_opaque_reference_ok(provider_account_ref)
    AND public.bp_ict_opaque_reference_ok(environment)
    AND public.bp_ict_opaque_reference_ok(configuration_ref)
    AND public.bp_ict_opaque_reference_ok(reviewed_provider_account_ref)
    AND public.bp_ict_opaque_reference_ok(reviewed_environment)
    AND public.bp_ict_opaque_reference_ok(reviewer_evidence_ref)
    AND public.bp_ict_opaque_reference_ok(provider_receipt_ref)
  ),
  -- Reviewer separation: the reviewer is never the proposer.
  CONSTRAINT ict_integration_changes_reviewer_separation
    CHECK (reviewed_by IS NULL OR reviewed_by <> proposed_by),
  CONSTRAINT ict_integration_changes_review_complete CHECK (
    state = 'proposed' OR (
      reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
      AND reviewer_evidence_ref IS NOT NULL
      AND reviewed_provider_account_ref IS NOT NULL
      AND reviewed_environment IS NOT NULL)
  ),
  -- An applied change was reviewed against exactly its own binding.
  CONSTRAINT ict_integration_changes_apply_complete CHECK (
    state <> 'applied' OR (
      applied_by IS NOT NULL AND applied_at IS NOT NULL
      AND reviewed_provider_account_ref = provider_account_ref
      AND reviewed_environment = environment)
  ),
  CONSTRAINT ict_integration_changes_receipt_only_applied
    CHECK (provider_receipt_ref IS NULL OR state = 'applied'),
  CONSTRAINT ict_integration_changes_version_check CHECK (version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_ict_integration_changes_page
  ON public.ict_integration_changes (tenant_id, organization_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_ict_integration_changes_service
  ON public.ict_integration_changes (tenant_id, organization_id, service_id);

ALTER TABLE public.ict_integration_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ict_integration_changes FROM anon, authenticated;
DROP POLICY IF EXISTS ict_integration_changes_deny_direct ON public.ict_integration_changes;
CREATE POLICY ict_integration_changes_deny_direct ON public.ict_integration_changes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- ict_admin_intents: ZERO_OR_ONE backstop beyond the 24 h idempotency horizon
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ict_admin_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  operation       text NOT NULL,
  intent_digest   text NOT NULL,
  resource_id     uuid NOT NULL,
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ict_admin_intents_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT ict_admin_intents_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT ict_admin_intents_operation_check CHECK (operation IN (
    'ict.service.create', 'ict.service.update', 'ict.integration.propose',
    'ict.integration.review', 'ict.integration.apply')),
  CONSTRAINT ict_admin_intents_digest_check CHECK (intent_digest ~ '^[0-9a-f]{64}$')
);

-- Intents are never rewritten (a tenant purge may still cascade-delete them).
CREATE OR REPLACE FUNCTION public.bp_ict_intent_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ict.intent_append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS ict_admin_intents_append_only ON public.ict_admin_intents;
CREATE TRIGGER ict_admin_intents_append_only
  BEFORE UPDATE ON public.ict_admin_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_ict_intent_append_only();

ALTER TABLE public.ict_admin_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ict_admin_intents FROM anon, authenticated;
DROP POLICY IF EXISTS ict_admin_intents_deny_direct ON public.ict_admin_intents;
CREATE POLICY ict_admin_intents_deny_direct ON public.ict_admin_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
