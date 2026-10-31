-- BPA-LIBRARY (feature 23, backend slice): copy-level custody, derived
-- availability, licences, reservations, loans, losses, policy-versioned fines
-- and appeals.
--
-- EXPAND ONLY.  The legacy library_books / library_borrowings / library_fines
-- tables are not changed (their counters and fine columns keep working for the
-- dual-read period, FR-021 contract phase drops them later).  library_reservations
-- is extended in place: the new claim shape reuses its status / expiry_date /
-- student_id|staff_id columns as state / expires_at / borrower_ref and adds
-- organization_id, target_kind, target_id and intent_id.
--
-- Every new table carries tenant_id and the ADR-006 leaf organization_id with a
-- composite same-scope foreign key.  Backend Prisma runs as service_role and
-- bypasses RLS, so the browser roles get no ACL at all (RLS on, no policy).
--
-- Rollback / forward-recovery: the ROLLBACK block at the end drops everything
-- this file adds, in dependency order; it is rehearsed by re-applying this file
-- after running it.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- ---------------------------------------------------------------------------
-- Immutability: append-only facts reject every UPDATE.  DELETE is only reachable
-- through the tenant / organization ON DELETE CASCADE (the service role is not
-- granted DELETE on these tables).
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.reject_library_append_only_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = '23514';
END;
$$;

-- ---------------------------------------------------------------------------
-- library_titles: bibliographic record only.  There is deliberately no stock,
-- availability or rights column.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_titles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  title VARCHAR(500) NOT NULL,
  author VARCHAR(255),
  isbn VARCHAR(20),
  publisher VARCHAR(255),
  publication_year INTEGER,
  edition VARCHAR(100),
  category VARCHAR(50) NOT NULL,
  subject VARCHAR(255),
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  version INTEGER NOT NULL DEFAULT 1,
  legacy_book_id UUID,
  created_by UUID,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_titles_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_titles_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_titles_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_titles_version_check CHECK (version >= 1),
  CONSTRAINT library_titles_year_check
    CHECK (publication_year IS NULL OR publication_year BETWEEN 1000 AND 2100)
);
CREATE UNIQUE INDEX library_titles_legacy_book_key
  ON public.library_titles (tenant_id, legacy_book_id)
  WHERE legacy_book_id IS NOT NULL;
CREATE INDEX library_titles_scope_page_idx
  ON public.library_titles (tenant_id, organization_id, created_at DESC, id);

-- ---------------------------------------------------------------------------
-- library_copies: one individually identified physical copy.  custody_state and
-- version are the compare-and-set pair every transition goes through.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_copies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  title_id UUID NOT NULL,
  copy_identifier VARCHAR(64) NOT NULL,
  condition VARCHAR(50) NOT NULL DEFAULT 'good',
  shelf_location VARCHAR(100),
  custody_state VARCHAR(16) NOT NULL DEFAULT 'AVAILABLE',
  version INTEGER NOT NULL DEFAULT 1,
  retired_at TIMESTAMPTZ,
  generated BOOLEAN NOT NULL DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_copies_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_copies_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_copies_title_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, title_id)
    REFERENCES public.library_titles(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_copies_identifier_key
    UNIQUE (tenant_id, organization_id, copy_identifier),
  CONSTRAINT library_copies_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_copies_state_check CHECK (
    custody_state IN ('AVAILABLE', 'RESERVED', 'ON_LOAN', 'LOST', 'RETIRED')
  ),
  CONSTRAINT library_copies_version_check CHECK (version >= 1),
  CONSTRAINT library_copies_retired_check
    CHECK ((custody_state = 'RETIRED') = (retired_at IS NOT NULL)),
  CONSTRAINT library_copies_identifier_check
    CHECK (copy_identifier ~ '^[A-Z0-9][A-Z0-9._/-]{0,63}$')
);
CREATE INDEX library_copies_state_idx
  ON public.library_copies (tenant_id, organization_id, custody_state);
CREATE INDEX library_copies_title_state_idx
  ON public.library_copies (tenant_id, organization_id, title_id, custody_state);

-- ---------------------------------------------------------------------------
-- library_licences: a digital entitlement, never implied by a title or a copy.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_licences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  title_id UUID NOT NULL,
  entitlement_ref VARCHAR(200) NOT NULL,
  concurrency_limit INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_licences_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_licences_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_licences_title_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, title_id)
    REFERENCES public.library_titles(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_licences_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_licences_limit_check
    CHECK (concurrency_limit BETWEEN 1 AND 100000),
  CONSTRAINT library_licences_version_check CHECK (version >= 1),
  CONSTRAINT library_licences_entitlement_check
    CHECK (length(btrim(entitlement_ref)) > 0)
);
CREATE INDEX library_licences_title_idx
  ON public.library_licences (tenant_id, organization_id, title_id);

-- ---------------------------------------------------------------------------
-- library_custody_transitions: the append-only custody history.  A losing claim
-- is kept as CONFLICTED with its reason; at most one COMMITTED transition may
-- exist for a (target, resulting_version) pair.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_custody_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  target_kind VARCHAR(8) NOT NULL,
  target_id UUID NOT NULL,
  event VARCHAR(16) NOT NULL,
  from_state VARCHAR(16),
  to_state VARCHAR(16) NOT NULL,
  outcome VARCHAR(12) NOT NULL DEFAULT 'COMMITTED',
  reason VARCHAR(64),
  expected_version INTEGER,
  resulting_version INTEGER,
  intent_id UUID NOT NULL,
  actor_id UUID NOT NULL,
  reference_kind VARCHAR(16),
  reference_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_custody_transitions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_custody_transitions_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_custody_transitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT library_custody_transitions_target_check
    CHECK (target_kind IN ('COPY', 'LICENCE')),
  CONSTRAINT library_custody_transitions_event_check CHECK (
    event IN (
      'REGISTER', 'RESERVE', 'RELEASE', 'LOAN', 'RETURN', 'LOSS', 'CORRECTION',
      'RETIRE'
    )
  ),
  CONSTRAINT library_custody_transitions_outcome_check
    CHECK (outcome IN ('COMMITTED', 'CONFLICTED')),
  CONSTRAINT library_custody_transitions_commit_shape_check CHECK (
    (outcome = 'COMMITTED' AND resulting_version IS NOT NULL)
    OR (outcome = 'CONFLICTED' AND resulting_version IS NULL AND reason IS NOT NULL)
  )
);
CREATE UNIQUE INDEX library_custody_one_commit_per_version
  ON public.library_custody_transitions
  (tenant_id, target_kind, target_id, resulting_version)
  WHERE outcome = 'COMMITTED';
CREATE INDEX library_custody_target_idx
  ON public.library_custody_transitions
  (tenant_id, organization_id, target_kind, target_id, occurred_at);
CREATE TRIGGER library_custody_transitions_append_only
BEFORE UPDATE ON public.library_custody_transitions
FOR EACH ROW EXECUTE FUNCTION public.reject_library_append_only_update();

-- ---------------------------------------------------------------------------
-- library_reservations (extended in place, expand phase).
-- ---------------------------------------------------------------------------
ALTER TABLE public.library_reservations
  ADD COLUMN organization_id UUID,
  ADD COLUMN target_kind VARCHAR(8),
  ADD COLUMN target_id UUID,
  ADD COLUMN intent_id UUID;

-- A legacy hold inherits its school from the title row it points at.
UPDATE public.library_reservations r
SET organization_id = b.organization_id
FROM public.library_books b
WHERE b.id = r.book_id
  AND b.tenant_id = r.tenant_id
  AND r.organization_id IS NULL;

ALTER TABLE public.library_reservations ALTER COLUMN book_id DROP NOT NULL;

ALTER TABLE public.library_reservations
  ADD CONSTRAINT library_reservations_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  ADD CONSTRAINT library_reservations_target_check
    CHECK (target_kind IS NULL OR target_kind IN ('COPY', 'LICENCE')),
  ADD CONSTRAINT library_reservations_shape_check CHECK (
    (target_kind IS NULL AND book_id IS NOT NULL)
    OR (
      target_kind IS NOT NULL
      AND target_id IS NOT NULL
      AND book_id IS NULL
      AND organization_id IS NOT NULL
      AND intent_id IS NOT NULL
      AND (student_id IS NOT NULL) <> (staff_id IS NOT NULL)
      AND status IS NOT NULL
      AND status IN ('active', 'cancelled', 'expired', 'fulfilled')
    )
  );
-- One live claim per copy; licence capacity is enforced by the licence version
-- compare-and-set (a count, not a stored counter).
CREATE UNIQUE INDEX library_reservations_one_active_copy
  ON public.library_reservations (tenant_id, organization_id, target_id)
  WHERE target_kind = 'COPY' AND status = 'active';
CREATE UNIQUE INDEX library_reservations_tenant_intent_key
  ON public.library_reservations (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;
CREATE INDEX library_reservations_target_idx
  ON public.library_reservations
  (tenant_id, organization_id, target_kind, target_id, status)
  WHERE target_kind IS NOT NULL;

-- ---------------------------------------------------------------------------
-- library_loans: at most one open loan per copy.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  copy_id UUID NOT NULL,
  borrower_type VARCHAR(16) NOT NULL,
  borrower_id UUID NOT NULL,
  due_on DATE NOT NULL,
  loaned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  loaned_by UUID NOT NULL,
  reservation_id UUID,
  intent_id UUID NOT NULL,
  returned_at TIMESTAMPTZ,
  returned_by UUID,
  return_intent_id UUID,
  return_condition VARCHAR(50),
  condition_disputed BOOLEAN NOT NULL DEFAULT false,
  condition_note TEXT,
  legacy_borrowing_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_loans_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_loans_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_loans_copy_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, copy_id)
    REFERENCES public.library_copies(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_loans_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT library_loans_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_loans_borrower_check
    CHECK (borrower_type IN ('student', 'staff')),
  CONSTRAINT library_loans_return_shape_check
    CHECK ((returned_at IS NULL) = (returned_by IS NULL))
);
CREATE UNIQUE INDEX library_loans_one_open_per_copy
  ON public.library_loans (tenant_id, organization_id, copy_id)
  WHERE returned_at IS NULL;
CREATE UNIQUE INDEX library_loans_legacy_borrowing_key
  ON public.library_loans (tenant_id, legacy_borrowing_id)
  WHERE legacy_borrowing_id IS NOT NULL;
CREATE UNIQUE INDEX library_loans_return_intent_key
  ON public.library_loans (tenant_id, return_intent_id)
  WHERE return_intent_id IS NOT NULL;
CREATE INDEX library_loans_borrower_idx
  ON public.library_loans
  (tenant_id, organization_id, borrower_type, borrower_id, returned_at);
CREATE INDEX library_loans_due_idx
  ON public.library_loans (tenant_id, organization_id, due_on)
  WHERE returned_at IS NULL;

-- ---------------------------------------------------------------------------
-- library_losses / library_loss_versions: a loss is a versioned custody fact.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_losses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  copy_id UUID NOT NULL,
  loan_id UUID,
  latest_version INTEGER NOT NULL DEFAULT 1,
  state VARCHAR(16) NOT NULL DEFAULT 'RECORDED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_losses_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_losses_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_losses_copy_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, copy_id)
    REFERENCES public.library_copies(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_losses_loan_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, loan_id)
    REFERENCES public.library_loans(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_losses_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_losses_state_check
    CHECK (state IN ('RECORDED', 'REVIEWED', 'CORRECTED')),
  CONSTRAINT library_losses_version_check CHECK (latest_version >= 1)
);
CREATE INDEX library_losses_copy_idx
  ON public.library_losses (tenant_id, organization_id, copy_id);

CREATE TABLE public.library_loss_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  loss_id UUID NOT NULL,
  version INTEGER NOT NULL,
  kind VARCHAR(8) NOT NULL,
  notes TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  reviewed_by UUID,
  review_decision VARCHAR(8),
  supersedes_version INTEGER,
  custody_evidence JSONB NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_loss_versions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_loss_versions_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_loss_versions_loss_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, loss_id)
    REFERENCES public.library_losses(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_loss_versions_version_key UNIQUE (loss_id, version),
  CONSTRAINT library_loss_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT library_loss_versions_kind_check
    CHECK (kind IN ('LOST', 'DAMAGED')),
  CONSTRAINT library_loss_versions_decision_check CHECK (
    review_decision IS NULL OR review_decision IN ('CONFIRM', 'CORRECT')
  ),
  CONSTRAINT library_loss_versions_reviewer_check
    CHECK (reviewed_by IS NULL OR reviewed_by <> recorded_by),
  CONSTRAINT library_loss_versions_review_pair_check
    CHECK ((reviewed_by IS NULL) = (review_decision IS NULL)),
  CONSTRAINT library_loss_versions_chain_check CHECK (
    version >= 1
    AND (
      (version = 1 AND supersedes_version IS NULL)
      OR (
        version > 1
        AND supersedes_version IS NOT NULL
        AND supersedes_version = version - 1
      )
    )
  ),
  CONSTRAINT library_loss_versions_evidence_check
    CHECK (jsonb_typeof(custody_evidence) = 'object')
);
CREATE TRIGGER library_loss_versions_append_only
BEFORE UPDATE ON public.library_loss_versions
FOR EACH ROW EXECUTE FUNCTION public.reject_library_append_only_update();

-- ---------------------------------------------------------------------------
-- Fines: policy versions are school-signed (LB-07) and immutable; an
-- obligation is exact minor units + currency bound to one policy version.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_fine_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  policy_version VARCHAR(64) NOT NULL,
  currency CHAR(3) NOT NULL,
  cap_minor INTEGER NOT NULL,
  appeal_window_days INTEGER NOT NULL,
  late_appeal_rule VARCHAR(24) NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL,
  approved_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_policy_versions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_fine_policy_versions_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_fine_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, policy_version),
  CONSTRAINT library_fine_policy_versions_currency_check
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT library_fine_policy_versions_cap_check
    CHECK (cap_minor BETWEEN 0 AND 2000000000),
  CONSTRAINT library_fine_policy_versions_window_check
    CHECK (appeal_window_days BETWEEN 0 AND 365),
  CONSTRAINT library_fine_policy_versions_rule_check
    CHECK (late_appeal_rule IN ('REFUSE', 'ACCEPT_FOR_REVIEW')),
  CONSTRAINT library_fine_policy_versions_label_check
    CHECK (length(btrim(policy_version)) > 0)
);
CREATE TRIGGER library_fine_policy_versions_immutable
BEFORE UPDATE ON public.library_fine_policy_versions
FOR EACH ROW EXECUTE FUNCTION public.reject_library_append_only_update();

CREATE TABLE public.library_fine_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  source_kind VARCHAR(8) NOT NULL,
  source_id UUID NOT NULL,
  loan_id UUID,
  borrower_type VARCHAR(16) NOT NULL,
  borrower_id UUID NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency CHAR(3) NOT NULL,
  policy_version VARCHAR(64) NOT NULL,
  ledger_ref VARCHAR(128) NOT NULL,
  state VARCHAR(16) NOT NULL DEFAULT 'ASSESSED',
  version INTEGER NOT NULL DEFAULT 1,
  assessed_by UUID NOT NULL,
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reason TEXT,
  intent_id UUID NOT NULL,
  legacy_fine_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_obligations_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_fine_obligations_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_fine_obligations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT library_fine_obligations_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT library_fine_obligations_source_check
    CHECK (source_kind IN ('LOAN', 'LOSS')),
  CONSTRAINT library_fine_obligations_borrower_check
    CHECK (borrower_type IN ('student', 'staff')),
  CONSTRAINT library_fine_obligations_amount_check
    CHECK (amount_minor BETWEEN 1 AND 2000000000),
  CONSTRAINT library_fine_obligations_currency_check
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT library_fine_obligations_state_check
    CHECK (state IN ('ASSESSED', 'DISPUTED', 'REVERSED')),
  CONSTRAINT library_fine_obligations_version_check CHECK (version >= 1)
);
CREATE INDEX library_fine_obligations_source_idx
  ON public.library_fine_obligations
  (tenant_id, organization_id, source_kind, source_id);
CREATE UNIQUE INDEX library_fine_obligations_legacy_fine_key
  ON public.library_fine_obligations (tenant_id, legacy_fine_id)
  WHERE legacy_fine_id IS NOT NULL;
CREATE INDEX library_fine_obligations_borrower_idx
  ON public.library_fine_obligations
  (tenant_id, organization_id, borrower_type, borrower_id);

CREATE TABLE public.library_fine_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  fine_id UUID NOT NULL,
  filed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  filed_by UUID NOT NULL,
  reasoning TEXT NOT NULL,
  late BOOLEAN NOT NULL DEFAULT false,
  state VARCHAR(8) NOT NULL DEFAULT 'OPEN',
  disputed_amount_minor INTEGER NOT NULL,
  currency CHAR(3) NOT NULL,
  decision VARCHAR(8),
  decision_reasoning TEXT,
  decided_by UUID,
  decided_at TIMESTAMPTZ,
  correction_ledger_ref VARCHAR(128),
  filed_intent_id UUID NOT NULL,
  decision_intent_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_appeals_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_fine_appeals_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_fine_appeals_fine_scope_fkey
    FOREIGN KEY (tenant_id, organization_id, fine_id)
    REFERENCES public.library_fine_obligations(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT library_fine_appeals_filed_intent_key
    UNIQUE (tenant_id, filed_intent_id),
  CONSTRAINT library_fine_appeals_state_check
    CHECK (state IN ('OPEN', 'DECIDED')),
  CONSTRAINT library_fine_appeals_decision_check
    CHECK (decision IS NULL OR decision IN ('UPHELD', 'REVERSED')),
  CONSTRAINT library_fine_appeals_reasoning_check
    CHECK (length(btrim(reasoning)) BETWEEN 1 AND 2000),
  CONSTRAINT library_fine_appeals_amount_check
    CHECK (disputed_amount_minor BETWEEN 1 AND 2000000000),
  CONSTRAINT library_fine_appeals_currency_check
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT library_fine_appeals_decided_shape_check CHECK (
    (state = 'OPEN' AND decision IS NULL AND decided_by IS NULL
      AND decided_at IS NULL AND decision_reasoning IS NULL
      AND decision_intent_id IS NULL)
    OR (state = 'DECIDED' AND decision IS NOT NULL AND decided_by IS NOT NULL
      AND decided_at IS NOT NULL AND decision_reasoning IS NOT NULL
      AND length(btrim(decision_reasoning)) > 0
      AND decision_intent_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX library_fine_appeals_one_open_per_fine
  ON public.library_fine_appeals (tenant_id, organization_id, fine_id)
  WHERE state = 'OPEN';
CREATE UNIQUE INDEX library_fine_appeals_decision_intent_key
  ON public.library_fine_appeals (tenant_id, decision_intent_id)
  WHERE decision_intent_id IS NOT NULL;

-- The decider is never the assessor (FR-014), enforced below the application.
CREATE FUNCTION public.reject_library_assessor_as_appeal_decider()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.decided_by IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.library_fine_obligations o
    WHERE o.tenant_id = NEW.tenant_id
      AND o.id = NEW.fine_id
      AND o.assessed_by = NEW.decided_by
  ) THEN
    RAISE EXCEPTION 'the assessor cannot decide a library fine appeal'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER library_fine_appeals_distinct_decider
BEFORE INSERT OR UPDATE ON public.library_fine_appeals
FOR EACH ROW EXECUTE FUNCTION public.reject_library_assessor_as_appeal_decider();

-- ---------------------------------------------------------------------------
-- library_intents: the durable intent ledger.  A retry with the same
-- (tenant, intent) reproduces the first effect; a different digest under the
-- same intent is rejected.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_intents (
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  operation VARCHAR(64) NOT NULL,
  actor_id UUID NOT NULL,
  digest CHAR(64) NOT NULL,
  outcome VARCHAR(12) NOT NULL DEFAULT 'PENDING',
  result_ref UUID,
  reason VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_intents_pkey PRIMARY KEY (tenant_id, intent_id),
  CONSTRAINT library_intents_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT library_intents_digest_check CHECK (digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT library_intents_outcome_check
    CHECK (outcome IN ('PENDING', 'OK', 'CONFLICT', 'DUPLICATE'))
);

-- ---------------------------------------------------------------------------
-- Backfill quarantine: a row whose school or currency cannot be resolved is
-- recorded here for review and never defaulted.  organization_id is NULL only
-- here and only to say "unresolved"; it is never a wildcard.
-- ---------------------------------------------------------------------------
CREATE TABLE public.library_backfill_quarantine (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID,
  source_table VARCHAR(64) NOT NULL,
  source_id UUID NOT NULL,
  reason VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_backfill_quarantine_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT library_backfill_quarantine_source_key
    UNIQUE (source_table, source_id)
);

-- ---------------------------------------------------------------------------
-- Backfill (rollout step 2).  Titles keep the legacy book id so existing
-- references keep resolving; copies are generated one per counted copy and
-- flagged `generated`; open borrowings become open loans on the generated copies;
-- pending legacy fines become obligations under the marker policy
-- `legacy_policy` in the tenant currency.
-- ---------------------------------------------------------------------------
INSERT INTO public.library_titles (
  id, tenant_id, organization_id, title, author, isbn, publisher,
  publication_year, edition, category, subject, language, legacy_book_id,
  created_at, updated_at
)
SELECT b.id, b.tenant_id, b.organization_id, b.title, b.author, b.isbn,
       b.publisher,
       CASE WHEN b.publication_year BETWEEN 1000 AND 2100
            THEN b.publication_year END,
       b.edition, b.category, b.subject, b.language, b.id,
       b.created_at, b.updated_at
FROM public.library_books b;

WITH open_loans AS (
  SELECT br.book_id, count(*)::integer AS open_count
  FROM public.library_borrowings br
  JOIN public.library_books ob
    ON ob.id = br.book_id AND ob.tenant_id = br.tenant_id
  WHERE br.returned_date IS NULL
  GROUP BY br.book_id
)
INSERT INTO public.library_copies (
  tenant_id, organization_id, title_id, copy_identifier, condition,
  shelf_location, custody_state, retired_at, generated, created_at, updated_at
)
SELECT b.tenant_id, b.organization_id, b.id,
       'LEGACY-' || upper(replace(b.id::text, '-', '')) || '-'
         || lpad(n::text, 10, '0'),
       coalesce(nullif(btrim(b.condition), ''), 'good'),
       b.shelf_location,
       CASE
         WHEN n <= coalesce(o.open_count, 0) THEN 'ON_LOAN'
         WHEN NOT b.is_active THEN 'RETIRED'
         ELSE 'AVAILABLE'
       END,
       CASE
         WHEN n > coalesce(o.open_count, 0) AND NOT b.is_active THEN now()
       END,
       true, b.created_at, b.updated_at
FROM public.library_books b
LEFT JOIN open_loans o ON o.book_id = b.id
CROSS JOIN LATERAL generate_series(
  1,
  CASE
    WHEN b.total_copies BETWEEN 0 AND 1000000
      THEN greatest(b.total_copies, coalesce(o.open_count, 0))
    ELSE coalesce(o.open_count, 0)
  END
) AS n;

-- The database never capped legacy total_copies (the 1,000,000 cap is an API rule
-- and the old browser-role write policies admitted any int4).  A title whose count
-- is outside 0..1000000 generates only the copies its open borrowings prove are
-- physically out, and is quarantined for review instead of exploding the backfill
-- or being silently clamped.
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT b.tenant_id, b.organization_id, 'library_books', b.id,
       'total_copies_out_of_range'
FROM public.library_books b
WHERE b.total_copies NOT BETWEEN 0 AND 1000000;

INSERT INTO public.library_loans (
  tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on,
  loaned_at, loaned_by, intent_id, legacy_borrowing_id, created_at, updated_at
)
SELECT w.tenant_id, w.organization_id, c.id, w.borrower_type, w.borrower_id,
       w.due_date, w.created_at, w.issued_by, gen_random_uuid(), w.id,
       w.created_at, w.updated_at
FROM (
  SELECT br.*, b.organization_id,
         row_number() OVER (
           PARTITION BY br.book_id
           ORDER BY br.borrowed_date, br.created_at, br.id
         ) AS rn
  FROM public.library_borrowings br
  JOIN public.library_books b
    ON b.id = br.book_id AND b.tenant_id = br.tenant_id
  WHERE br.returned_date IS NULL
) w
JOIN public.library_copies c
  ON c.tenant_id = w.tenant_id
 AND c.organization_id = w.organization_id
 AND c.title_id = w.book_id
 AND c.generated
 AND c.copy_identifier = 'LEGACY-'
   || upper(replace(w.book_id::text, '-', '')) || '-'
   || lpad(w.rn::text, 10, '0')
WHERE w.borrower_type IN ('student', 'staff');

-- An open legacy borrowing whose borrower_type is neither 'student' nor 'staff'
-- (legacy borrower_type is VARCHAR(50) with no CHECK) cannot become a loan, but
-- its copy IS physically out: the copy above is ON_LOAN (the open count includes
-- it) so it never shows as available, and the borrowing is quarantined here for
-- review instead of being dropped.  An open borrowing whose title is not in the
-- same tenant (no copy to hold) is quarantined as well.
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT br.tenant_id, b.organization_id, 'library_borrowings', br.id,
       'borrower_type_unsupported'
FROM public.library_borrowings br
JOIN public.library_books b
  ON b.id = br.book_id AND b.tenant_id = br.tenant_id
WHERE br.returned_date IS NULL
  AND br.borrower_type NOT IN ('student', 'staff');

INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT br.tenant_id, NULL, 'library_borrowings', br.id, 'title_unresolved'
FROM public.library_borrowings br
WHERE br.returned_date IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.library_books b
    WHERE b.id = br.book_id AND b.tenant_id = br.tenant_id
  );

-- Pending legacy fines whose school or currency cannot be resolved.
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT f.tenant_id, b.organization_id, 'library_fines', f.id,
       'currency_unresolved'
FROM public.library_fines f
JOIN public.library_borrowings br
  ON br.id = f.borrowing_id AND br.tenant_id = f.tenant_id
JOIN public.library_books b
  ON b.id = br.book_id AND b.tenant_id = br.tenant_id
JOIN public.tenants t ON t.id = f.tenant_id
WHERE f.status = 'pending'
  AND upper(btrim(t.currency)) !~ '^[A-Z]{3}$';

-- Pending legacy fines whose borrowing or title is missing, or sits in another
-- tenant, cannot be placed in a school: quarantined, never silently dropped.
INSERT INTO public.library_backfill_quarantine (
  tenant_id, organization_id, source_table, source_id, reason
)
SELECT f.tenant_id, NULL, 'library_fines', f.id, 'borrowing_unresolved'
FROM public.library_fines f
WHERE f.status = 'pending'
  AND NOT EXISTS (
    SELECT 1
    FROM public.library_borrowings br
    JOIN public.library_books b
      ON b.id = br.book_id AND b.tenant_id = br.tenant_id
    WHERE br.id = f.borrowing_id AND br.tenant_id = f.tenant_id
  );

-- DISPOSITION OF LEGACY FINES.  A pending legacy fine becomes an ASSESSED obligation
-- under the marker policy 'legacy_policy'.  No library_fine_policy_versions row is
-- seeded for that marker, deliberately: an appeal takes its window and its
-- late-appeal rule from the policy row, and BrightPath invents no policy value
-- (LB-07), so a legacy fine cannot be appealed (422 NO_APPROVED_POLICY_VERSION) until
-- the school signs a policy version.  The legacy pay and waive routes are removed
-- (FR-021): payment is recorded only in the finance ledger and a waiver is an appeal
-- decision, so the fine stays visible, not collectable by a role label, and open for
-- the school's decision.
-- The minor-unit amount is computed in numeric (never integer) so the scaling
-- cannot overflow; a pending fine whose amount is negative or whose minor-unit
-- amount falls outside the obligation range 1..2000000000 is recorded in
-- library_backfill_quarantine as 'amount_out_of_range' and is never truncated,
-- clamped or allowed to abort the migration.  A zero amount owes nothing and
-- creates no obligation.
WITH scaled AS (
  SELECT f.id AS fine_id, f.tenant_id, b.organization_id, br.id AS borrowing_id,
         f.student_id, f.amount, f.created_at, f.updated_at,
         upper(btrim(t.currency)) AS currency,
         round(
           f.amount * power(
             10::numeric,
             CASE
               WHEN upper(btrim(t.currency)) IN (
                 'BIF','CLP','DJF','GNF','ISK','JPY','KMF','KRW','PYG','RWF',
                 'UGX','UYI','VND','VUV','XAF','XOF','XPF'
               ) THEN 0
               WHEN upper(btrim(t.currency)) IN (
                 'BHD','IQD','JOD','KWD','LYD','OMR','TND'
               ) THEN 3
               WHEN upper(btrim(t.currency)) IN ('CLF','UYW') THEN 4
               ELSE 2
             END
           )
         )::numeric AS minor
  FROM public.library_fines f
  JOIN public.library_borrowings br
    ON br.id = f.borrowing_id AND br.tenant_id = f.tenant_id
  JOIN public.library_books b
    ON b.id = br.book_id AND b.tenant_id = br.tenant_id
  JOIN public.tenants t ON t.id = f.tenant_id
  WHERE f.status = 'pending'
    AND f.amount <> 0
    AND upper(btrim(t.currency)) ~ '^[A-Z]{3}$'
),
rejected AS (
  INSERT INTO public.library_backfill_quarantine (
    tenant_id, organization_id, source_table, source_id, reason
  )
  SELECT s.tenant_id, s.organization_id, 'library_fines', s.fine_id,
         'amount_out_of_range'
  FROM scaled s
  WHERE s.minor < 1 OR s.minor > 2000000000
  RETURNING source_id
)
INSERT INTO public.library_fine_obligations (
  tenant_id, organization_id, source_kind, source_id, borrower_type,
  borrower_id, amount_minor, currency, policy_version, ledger_ref, state,
  assessed_by, assessed_at, intent_id, legacy_fine_id, created_at, updated_at
)
SELECT s.tenant_id, s.organization_id, 'LOAN', s.borrowing_id, 'student',
       s.student_id, s.minor::integer, s.currency, 'legacy_policy',
       'legacy:' || s.fine_id::text, 'ASSESSED',
       '00000000-0000-0000-0000-000000000000'::uuid,
       s.created_at, gen_random_uuid(), s.fine_id, s.created_at, s.updated_at
FROM scaled s
WHERE s.minor BETWEEN 1 AND 2000000000;

-- Legacy tables are read-only to browser roles: custody, loans and fines are
-- owned by the backend (service_role bypasses RLS), so the tenant-only
-- INSERT / UPDATE / DELETE policies from 20260404000002_close_rls_gaps.sql are
-- dropped.  The tenant-scoped SELECT policies stay.
DROP POLICY IF EXISTS "library_books_insert_tenant" ON public.library_books;
DROP POLICY IF EXISTS "library_books_update_tenant" ON public.library_books;
DROP POLICY IF EXISTS "library_books_delete_tenant" ON public.library_books;
DROP POLICY IF EXISTS "library_borrowings_insert_tenant" ON public.library_borrowings;
DROP POLICY IF EXISTS "library_borrowings_update_tenant" ON public.library_borrowings;
DROP POLICY IF EXISTS "library_borrowings_delete_tenant" ON public.library_borrowings;
DROP POLICY IF EXISTS "library_fines_insert_tenant" ON public.library_fines;
DROP POLICY IF EXISTS "library_fines_update_tenant" ON public.library_fines;
DROP POLICY IF EXISTS "library_fines_delete_tenant" ON public.library_fines;
DROP POLICY IF EXISTS "library_reservations_insert_tenant" ON public.library_reservations;
DROP POLICY IF EXISTS "library_reservations_update_tenant" ON public.library_reservations;
DROP POLICY IF EXISTS "library_reservations_delete_tenant" ON public.library_reservations;

-- ---------------------------------------------------------------------------
-- Access: browser roles get nothing; the backend service role gets exactly the
-- verbs each table needs (append-only tables have no UPDATE or DELETE). The
-- REVOKE includes service_role so that a platform default ACL (GRANT ALL on new
-- tables) cannot widen the explicit grants below.
-- ---------------------------------------------------------------------------
ALTER TABLE public.library_titles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_licences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_custody_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_losses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_loss_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_fine_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_fine_obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_fine_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_backfill_quarantine ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.library_titles, public.library_copies, public.library_licences,
  public.library_custody_transitions, public.library_loans,
  public.library_losses, public.library_loss_versions,
  public.library_fine_policy_versions, public.library_fine_obligations,
  public.library_fine_appeals, public.library_intents,
  public.library_backfill_quarantine
FROM anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE ON TABLE
  public.library_titles, public.library_copies, public.library_licences,
  public.library_loans, public.library_losses, public.library_fine_obligations,
  public.library_fine_appeals, public.library_intents
TO service_role;
GRANT SELECT, INSERT ON TABLE
  public.library_custody_transitions, public.library_loss_versions,
  public.library_fine_policy_versions
TO service_role;
GRANT SELECT ON TABLE public.library_backfill_quarantine TO service_role;

COMMIT;

-- ===========================================================================
-- ROLLBACK (forward-recovery path; run manually, then re-apply this file).
-- Nothing in the legacy tables is dropped or rewritten, so rolling back loses
-- only data first written through the new operations.
--
-- BEGIN;
-- DROP TABLE IF EXISTS public.library_backfill_quarantine;
-- DROP TABLE IF EXISTS public.library_intents;
-- DROP TABLE IF EXISTS public.library_fine_appeals;
-- DROP FUNCTION IF EXISTS public.reject_library_assessor_as_appeal_decider();
-- DROP TABLE IF EXISTS public.library_fine_obligations;
-- DROP TABLE IF EXISTS public.library_fine_policy_versions;
-- DROP TABLE IF EXISTS public.library_loss_versions;
-- DROP TABLE IF EXISTS public.library_losses;
-- DROP TABLE IF EXISTS public.library_loans;
-- DELETE FROM public.library_reservations WHERE target_kind IS NOT NULL;
-- DROP INDEX IF EXISTS public.library_reservations_target_idx;
-- DROP INDEX IF EXISTS public.library_reservations_tenant_intent_key;
-- DROP INDEX IF EXISTS public.library_reservations_one_active_copy;
-- ALTER TABLE public.library_reservations
--   DROP CONSTRAINT IF EXISTS library_reservations_shape_check,
--   DROP CONSTRAINT IF EXISTS library_reservations_target_check,
--   DROP CONSTRAINT IF EXISTS library_reservations_tenant_organization_fkey,
--   DROP COLUMN IF EXISTS intent_id,
--   DROP COLUMN IF EXISTS target_id,
--   DROP COLUMN IF EXISTS target_kind,
--   DROP COLUMN IF EXISTS organization_id;
-- ALTER TABLE public.library_reservations ALTER COLUMN book_id SET NOT NULL;
-- DROP TABLE IF EXISTS public.library_custody_transitions;
-- DROP TABLE IF EXISTS public.library_licences;
-- DROP TABLE IF EXISTS public.library_copies;
-- DROP TABLE IF EXISTS public.library_titles;
-- DROP FUNCTION IF EXISTS public.reject_library_append_only_update();
-- COMMIT;
-- ===========================================================================
