-- BP-LEAD-001 / BP-LEAD-CAPTURE-001 / BP-LEAD-FOLLOWUP-001 / BP-LEAD-CONVERSION-IDENTITY-001
-- (FR-012 to FR-015, features/feature-04-admissions.md). Lead capture is a control
-- prerequisite, not tenant registration, an account, marketing consent or an
-- application. Four tables keep the facts distinct:
--
--   admission_lead_policies      versioned lead purpose/basis/retention. NO DEFAULT and
--                                no seed row: until counsel sets one (LB-08), the
--                                intake operation refuses (a school-policy value).
--   admission_leads              one pending lead per (school, purpose, channel, contact
--                                digest). Retained state (lead_state) is separate from
--                                follow-up outcome (admission_lead_followups).
--   admission_lead_followups     append-only contact attempts and dispositions.
--   admission_lead_conversions   at most one application lineage per lead.
--
-- Leads reference only admission tables, tenants and organizations (FR-001): no
-- account, guardian, payer or enrolment link exists to be inferred from an email or
-- phone number.

-- A converted lead is an application that no applicant has submitted yet: DRAFT. It is
-- not in any reviewable, requestable or correctable state, so no review, decision or
-- offer can run on it until the applicant submission (feature 05) moves it on.
ALTER TABLE public.admission_applications DROP CONSTRAINT IF EXISTS admission_applications_state_check;
ALTER TABLE public.admission_applications ADD CONSTRAINT admission_applications_state_check
  CHECK (state IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'DECIDED', 'OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'));

CREATE TABLE IF NOT EXISTS public.admission_lead_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  purpose varchar(80) NOT NULL CHECK (length(btrim(purpose)) > 0),
  version integer NOT NULL CHECK (version > 0),
  allowed_channels text[] NOT NULL CHECK (cardinality(allowed_channels) > 0),
  notice_version varchar(60) NOT NULL CHECK (length(btrim(notice_version)) > 0),
  lawful_basis_ref varchar(120) NOT NULL CHECK (length(btrim(lawful_basis_ref)) > 0),
  retention_days integer NOT NULL CHECK (retention_days > 0),
  max_pending_leads integer NOT NULL CHECK (max_pending_leads > 0),
  published_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, purpose, version),
  UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.admission_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  policy_id uuid NOT NULL,
  policy_version integer NOT NULL CHECK (policy_version > 0),
  purpose varchar(80) NOT NULL,
  channel varchar(20) NOT NULL CHECK (channel IN ('EMAIL', 'PHONE', 'SMS', 'WHATSAPP')),
  contact_name varchar(120) NOT NULL CHECK (length(btrim(contact_name)) > 0),
  contact_value varchar(254) NOT NULL CHECK (length(btrim(contact_value)) > 0),
  intake_digest char(64) NOT NULL,
  lead_state varchar(20) NOT NULL DEFAULT 'PENDING_FOLLOW_UP'
    CHECK (lead_state IN ('PENDING_FOLLOW_UP', 'CONVERTED', 'CLOSED')),
  received_at timestamptz NOT NULL DEFAULT now(),
  retention_expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (retention_expires_at > received_at),
  UNIQUE (tenant_id, organization_id, intake_digest),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id, policy_id)
    REFERENCES public.admission_lead_policies (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_leads_inbox
  ON public.admission_leads (tenant_id, organization_id, lead_state, received_at, id);

CREATE TABLE IF NOT EXISTS public.admission_lead_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  assigned_owner_id uuid NOT NULL,
  recorded_by uuid NOT NULL,
  purpose varchar(80) NOT NULL,
  channel varchar(20) NOT NULL CHECK (channel IN ('EMAIL', 'PHONE', 'SMS', 'WHATSAPP')),
  disposition varchar(40) NOT NULL CHECK (disposition IN (
    'CONTACTED', 'NO_ANSWER', 'PROVIDER_TIMEOUT', 'WRONG_RECIPIENT', 'OPT_OUT',
    'APPROVED_FOR_APPLICATION', 'NOT_PURSUED'
  )),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, lead_id)
    REFERENCES public.admission_leads (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_admission_lead_followups_lead
  ON public.admission_lead_followups (tenant_id, organization_id, lead_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.admission_lead_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  application_id uuid NOT NULL,
  converted_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, lead_id),
  UNIQUE (tenant_id, application_id),
  UNIQUE (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, lead_id)
    REFERENCES public.admission_leads (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- Policies are append-only: a new version is a new row.
CREATE OR REPLACE FUNCTION public.admission_lead_policies_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission lead policy versions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_lead_policies_guard_trigger ON public.admission_lead_policies;
CREATE TRIGGER admission_lead_policies_guard_trigger
  BEFORE UPDATE OR DELETE ON public.admission_lead_policies
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_policies_guard();

-- A lead keeps its captured fields. Only the retained state may change, and a row
-- may be deleted only after its retention period has ended (purpose-bound retention).
CREATE OR REPLACE FUNCTION public.admission_leads_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.retention_expires_at > now() THEN
      RAISE EXCEPTION 'an admission lead cannot be deleted before its retention period ends';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.lead_state <> 'PENDING_FOLLOW_UP' THEN
    RAISE EXCEPTION 'a converted or closed admission lead cannot change state';
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.policy_id, NEW.policy_version,
      NEW.purpose, NEW.channel, NEW.contact_name, NEW.contact_value, NEW.intake_digest,
      NEW.received_at, NEW.retention_expires_at)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.policy_id, OLD.policy_version,
      OLD.purpose, OLD.channel, OLD.contact_name, OLD.contact_value, OLD.intake_digest,
      OLD.received_at, OLD.retention_expires_at) THEN
    RAISE EXCEPTION 'the captured fields of an admission lead are immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_leads_guard_trigger ON public.admission_leads;
CREATE TRIGGER admission_leads_guard_trigger
  BEFORE UPDATE OR DELETE ON public.admission_leads
  FOR EACH ROW EXECUTE FUNCTION public.admission_leads_guard();

-- Follow-ups are append-only. A row may disappear only with its lead, once the lead
-- itself has been deleted at the end of retention (the cascade runs after the parent
-- row is gone).
CREATE OR REPLACE FUNCTION public.admission_lead_followups_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (
    SELECT 1 FROM public.admission_leads l
    WHERE l.tenant_id = OLD.tenant_id AND l.organization_id = OLD.organization_id AND l.id = OLD.lead_id
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'admission lead follow-ups are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_lead_followups_guard_trigger ON public.admission_lead_followups;
CREATE TRIGGER admission_lead_followups_guard_trigger
  BEFORE UPDATE OR DELETE ON public.admission_lead_followups
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_followups_guard();

CREATE OR REPLACE FUNCTION public.admission_lead_conversions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission lead conversions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_lead_conversions_guard_trigger ON public.admission_lead_conversions;
CREATE TRIGGER admission_lead_conversions_guard_trigger
  BEFORE UPDATE OR DELETE ON public.admission_lead_conversions
  FOR EACH ROW EXECUTE FUNCTION public.admission_lead_conversions_guard();

ALTER TABLE public.admission_lead_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_lead_policies_select_tenant" ON public.admission_lead_policies
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_lead_policies_insert_tenant" ON public.admission_lead_policies
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.admission_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_leads_select_tenant" ON public.admission_leads
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_leads_insert_tenant" ON public.admission_leads
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_leads_update_tenant" ON public.admission_leads
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.admission_lead_followups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_lead_followups_select_tenant" ON public.admission_lead_followups
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_lead_followups_insert_tenant" ON public.admission_lead_followups
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.admission_lead_conversions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_lead_conversions_select_tenant" ON public.admission_lead_conversions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_lead_conversions_insert_tenant" ON public.admission_lead_conversions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
