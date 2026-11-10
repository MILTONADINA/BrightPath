-- BPB-RESEARCH-SUPERVISION FR-019 / US-77.11 - due-work reminder rules, recipient
-- consent ledger and durable reminder records.
--
-- Expand-only. A reminder rule is a programme-approved, versioned record per due-
-- work kind. It has NO default cadence: a programme without a rule has no row and
-- the service refuses a reminder with RESEARCH.RULE.NOT_CONFIGURED. Consent is an
-- append-only ledger; the latest row for a recipient and purpose decides whether
-- dispatch is allowed. A reminder keeps the exact rule version it was dispatched
-- under and its delivery state. Delivery states never create academic findings.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with composite same-tenant
-- school foreign keys. RLS on; anon/authenticated revoked; the backend predicates
-- tenant and school on every query.

BEGIN;

CREATE TABLE public.research_reminder_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  due_work TEXT NOT NULL,
  version INTEGER NOT NULL,
  lead_days INTEGER NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_reminder_rules_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_reminder_rules_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_reminder_rules_due_work_check CHECK (
    due_work IN ('progress_report', 'thesis_draft', 'thesis_submission', 'examiner_review')
  ),
  CONSTRAINT research_reminder_rules_version_check CHECK (version >= 1),
  CONSTRAINT research_reminder_rules_lead_check CHECK (lead_days BETWEEN 0 AND 366),
  CONSTRAINT research_reminder_rules_version_key
    UNIQUE (tenant_id, programme_id, due_work, version),
  CONSTRAINT research_reminder_rules_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.research_reminder_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  recipient_user_id UUID NOT NULL,
  purpose TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_reminder_consents_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_reminder_consents_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_reminder_consents_purpose_check
    CHECK (purpose IN ('reminder', 'other')),
  CONSTRAINT research_reminder_consents_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.research_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  due_work TEXT NOT NULL,
  rule_id UUID NOT NULL REFERENCES public.research_reminder_rules(id) ON DELETE NO ACTION,
  rule_version INTEGER NOT NULL,
  recipient_user_id UUID NOT NULL,
  delivery_state TEXT NOT NULL DEFAULT 'queued',
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_reminders_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_reminders_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_reminders_due_work_check CHECK (
    due_work IN ('progress_report', 'thesis_draft', 'thesis_submission', 'examiner_review')
  ),
  CONSTRAINT research_reminders_delivery_state_check CHECK (
    delivery_state IN ('queued', 'delivered', 'delivery_failed')
  ),
  CONSTRAINT research_reminders_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX research_reminder_rules_programme_idx
  ON public.research_reminder_rules (tenant_id, programme_id, due_work, version DESC);
CREATE INDEX research_reminder_consents_recipient_idx
  ON public.research_reminder_consents (tenant_id, recipient_user_id, purpose, recorded_at DESC);
CREATE INDEX research_reminders_project_idx
  ON public.research_reminders (tenant_id, project_id, created_at DESC);

ALTER TABLE public.research_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_reminder_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_reminder_rules FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_reminder_consents FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_reminders FROM anon, authenticated;

COMMIT;
