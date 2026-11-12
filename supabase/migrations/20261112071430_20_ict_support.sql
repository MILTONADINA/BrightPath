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

COMMIT;
