-- BPB-RESEARCH-SUPERVISION FR-014 / US-77.7 - defence record and reasoned decision.
--
-- Expand-only. Adds:
--   decision_vocabularies        programme decision vocabulary, versioned. labels is a
--                                non-empty text array with NO default: a programme that
--                                has not configured a vocabulary cannot record a decision
--                                (RESEARCH.RULE.NOT_CONFIGURED). UNIQUE (tenant, programme,
--                                version).
--   research_defence_records     one defence record per attempt: the school-local interval
--                                (a research_calendar_intervals row of kind 'defence'),
--                                attendance kept separate from the schedule, the
--                                accommodation text and the vocabulary version it binds to.
--                                UNIQUE (tenant, intent_id) makes a replay return the row.
--   research_examination_decisions  reasoned decision issued by the appointed examiner,
--                                bound to a defence record and a vocabulary version.
--                                UNIQUE (tenant, intent_id) makes a replay return the row.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key. RLS is enabled and anon/authenticated are
-- revoked; the backend (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.decision_vocabularies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version TEXT NOT NULL,
  labels TEXT[] NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT decision_vocabularies_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT decision_vocabularies_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT decision_vocabularies_version_check CHECK (length(btrim(version)) > 0),
  CONSTRAINT decision_vocabularies_labels_check
    CHECK (cardinality(labels) > 0),
  CONSTRAINT decision_vocabularies_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT decision_vocabularies_version_key UNIQUE (tenant_id, programme_id, version)
);

CREATE TABLE public.research_defence_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  calendar_interval_id UUID NOT NULL REFERENCES public.research_calendar_intervals(id) ON DELETE NO ACTION,
  attendance TEXT NOT NULL,
  accommodation TEXT NOT NULL,
  vocabulary_version TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_defence_records_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_defence_records_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_defence_records_attendance_check
    CHECK (attendance IN ('attended', 'absent', 'not_recorded')),
  CONSTRAINT research_defence_records_accommodation_check
    CHECK (length(btrim(accommodation)) > 0),
  CONSTRAINT research_defence_records_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_defence_records_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.research_examination_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  defence_record_id UUID NOT NULL REFERENCES public.research_defence_records(id) ON DELETE NO ACTION,
  label TEXT NOT NULL,
  vocabulary_version TEXT NOT NULL,
  reasons JSONB NOT NULL,
  issued_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_examination_decisions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_examination_decisions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_examination_decisions_label_check
    CHECK (length(btrim(label)) > 0),
  CONSTRAINT research_examination_decisions_reasons_check
    CHECK (jsonb_typeof(reasons) = 'array' AND jsonb_array_length(reasons) > 0),
  CONSTRAINT research_examination_decisions_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_examination_decisions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.decision_vocabularies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_defence_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_examination_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.decision_vocabularies FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_defence_records FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_examination_decisions FROM anon, authenticated;
CREATE POLICY decision_vocabularies_deny_direct ON public.decision_vocabularies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY research_defence_records_deny_direct ON public.research_defence_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY research_examination_decisions_deny_direct ON public.research_examination_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
