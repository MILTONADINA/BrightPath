-- BPB-ALUMNI-JOBS-COMMUNITY (features/feature-47-alumni-jobs-community.md)
-- FR-001..FR-009 / US-47.1..US-47.6.
--
-- Postings, destination validations, moderation decisions, abuse reports and
-- hand-off evidence (no CV or application column exists); purpose consents,
-- quiet-hours policies, cost-owner approvals, newsletters, items and durable
-- dispatches; external community links and their reports. No forum or
-- gallery table is created (FR-008: those bind to the accepted moderated
-- service and media grants).
--
-- Every row carries tenant_id and the ADR-006 leaf organization_id with
-- same-tenant composite foreign keys. RLS is enabled per table with a static
-- deny-direct policy: clients never reach these tables; the backend
-- (service_role) is the only path and predicates tenant + school itself.
--
-- Reversal: DROP TABLE the thirteen tables in reverse order (no existing table
-- or column is changed).

-- ============================================================
-- alumni_job_destination_validations
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_job_destination_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  normalized_url varchar(2048) NOT NULL,
  scheme varchar(20) NOT NULL,
  host varchar(255) NOT NULL,
  result varchar(20) NOT NULL,
  reason varchar(40),
  validator_user_id uuid NOT NULL,
  validated_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_job_dst_val_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_job_dst_val_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_job_dst_val_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_job_dst_val_c0 CHECK (result IN ('VALID','DENIED'))
);

CREATE INDEX IF NOT EXISTS a_job_dst_val_i0 ON public.alumni_job_destination_validations (tenant_id, organization_id, validated_at);

ALTER TABLE public.alumni_job_destination_validations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_job_destination_validations FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_job_destination_validations_deny_direct ON public.alumni_job_destination_validations;
CREATE POLICY alumni_job_destination_validations_deny_direct ON public.alumni_job_destination_validations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_job_postings
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  poster_user_id uuid NOT NULL,
  poster_verified boolean NOT NULL DEFAULT false,
  title varchar(200) NOT NULL,
  company varchar(200) NOT NULL,
  description varchar(5000) NOT NULL,
  destination_url varchar(2048) NOT NULL,
  destination_validation_id uuid NOT NULL,
  destination_result varchar(20) NOT NULL DEFAULT 'VALID',
  audience_graduation_years integer[] NOT NULL DEFAULT '{}'::integer[],
  audience_programme_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  expires_at timestamptz NOT NULL,
  moderation_state varchar(20) NOT NULL DEFAULT 'PENDING',
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_job_postings_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_job_postings_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_job_postings_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_job_postings_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_job_postings_c0 CHECK (moderation_state IN ('PENDING','APPROVED','REJECTED','WITHDRAWN','FLAGGED')),
  CONSTRAINT a_job_postings_c1 CHECK (destination_result IN ('VALID','DENIED')),
  CONSTRAINT a_job_postings_c2 CHECK (char_length(title) >= 3),
  CONSTRAINT a_job_postings_c3 CHECK (char_length(description) >= 20),
  CONSTRAINT a_job_postings_destination_validation_id_fk FOREIGN KEY (destination_validation_id, tenant_id) REFERENCES public.alumni_job_destination_validations(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_job_postings_i0 ON public.alumni_job_postings (tenant_id, organization_id, moderation_state, expires_at);

ALTER TABLE public.alumni_job_postings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_job_postings FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_job_postings_deny_direct ON public.alumni_job_postings;
CREATE POLICY alumni_job_postings_deny_direct ON public.alumni_job_postings
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_job_moderation_decisions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_job_moderation_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  posting_id uuid NOT NULL,
  moderator_user_id uuid NOT NULL,
  decision varchar(20) NOT NULL,
  reason varchar(1000) NOT NULL,
  posting_version integer NOT NULL,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_job_moderation_decisions_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_job_moderation_decisions_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_job_moderation_decisions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_job_moderation_decisions_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_job_moderation_decisions_c0 CHECK (decision IN ('APPROVED','REJECTED','WITHDRAWN')),
  CONSTRAINT a_job_moderation_decisions_posting_id_fk FOREIGN KEY (posting_id, tenant_id) REFERENCES public.alumni_job_postings(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_job_moderation_decisions_i0 ON public.alumni_job_moderation_decisions (tenant_id, organization_id, posting_id);

ALTER TABLE public.alumni_job_moderation_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_job_moderation_decisions FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_job_moderation_decisions_deny_direct ON public.alumni_job_moderation_decisions;
CREATE POLICY alumni_job_moderation_decisions_deny_direct ON public.alumni_job_moderation_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_job_reports
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_job_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  posting_id uuid NOT NULL,
  reporter_user_id uuid NOT NULL,
  reason varchar(1000) NOT NULL,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_job_reports_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_job_reports_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_job_reports_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_job_reports_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_job_reports_posting_id_fk FOREIGN KEY (posting_id, tenant_id) REFERENCES public.alumni_job_postings(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_job_reports_i0 ON public.alumni_job_reports (tenant_id, organization_id, posting_id);

ALTER TABLE public.alumni_job_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_job_reports FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_job_reports_deny_direct ON public.alumni_job_reports;
CREATE POLICY alumni_job_reports_deny_direct ON public.alumni_job_reports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_job_handoffs
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_job_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  posting_id uuid NOT NULL,
  viewer_user_id uuid NOT NULL,
  token_hash varchar(64) NOT NULL,
  notice_version varchar(40) NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_job_handoffs_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_job_handoffs_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_job_handoffs_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_job_handoffs_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_job_handoffs_u1 UNIQUE (token_hash),
  CONSTRAINT a_job_handoffs_posting_id_fk FOREIGN KEY (posting_id, tenant_id) REFERENCES public.alumni_job_postings(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_job_handoffs_i0 ON public.alumni_job_handoffs (tenant_id, organization_id, posting_id);

ALTER TABLE public.alumni_job_handoffs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_job_handoffs FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_job_handoffs_deny_direct ON public.alumni_job_handoffs;
CREATE POLICY alumni_job_handoffs_deny_direct ON public.alumni_job_handoffs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_purpose_consents
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_purpose_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  alumni_id uuid NOT NULL,
  purpose varchar(20) NOT NULL,
  channel varchar(20) NOT NULL,
  max_per_period integer NOT NULL,
  period varchar(10) NOT NULL,
  receipt_id uuid NOT NULL,
  granted_at timestamptz NOT NULL,
  withdrawn_at timestamptz,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_purpose_consents_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_purpose_consents_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_purpose_consents_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_purpose_consents_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_purpose_consents_c0 CHECK (purpose IN ('NEWSLETTER','EVENT_REMINDER','EMERGENCY','FUNDRAISING')),
  CONSTRAINT a_purpose_consents_c1 CHECK (channel IN ('EMAIL','SMS','WHATSAPP')),
  CONSTRAINT a_purpose_consents_c2 CHECK (period IN ('WEEK','MONTH','QUARTER')),
  CONSTRAINT a_purpose_consents_c3 CHECK (max_per_period > 0),
  CONSTRAINT a_purpose_consents_alumni_id_fk FOREIGN KEY (alumni_id) REFERENCES public.alumni(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_purpose_consents_i0 ON public.alumni_purpose_consents (tenant_id, organization_id, alumni_id, purpose, channel);
CREATE UNIQUE INDEX IF NOT EXISTS alumni_purpose_consents_one_active ON public.alumni_purpose_consents (tenant_id, alumni_id, purpose, channel) WHERE withdrawn_at IS NULL;

ALTER TABLE public.alumni_purpose_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_purpose_consents FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_purpose_consents_deny_direct ON public.alumni_purpose_consents;
CREATE POLICY alumni_purpose_consents_deny_direct ON public.alumni_purpose_consents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_quiet_hours_policies
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_quiet_hours_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  timezone varchar(64) NOT NULL,
  start_minute integer NOT NULL,
  end_minute integer NOT NULL,
  approved_by_user_id uuid NOT NULL,
  effective_from timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_quiet_hours_policies_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_quiet_hours_policies_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_quiet_hours_policies_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_quiet_hours_policies_c0 CHECK (start_minute BETWEEN 0 AND 1439),
  CONSTRAINT a_quiet_hours_policies_c1 CHECK (end_minute BETWEEN 0 AND 1439)
);

CREATE INDEX IF NOT EXISTS a_quiet_hours_policies_i0 ON public.alumni_quiet_hours_policies (tenant_id, organization_id, effective_from);

ALTER TABLE public.alumni_quiet_hours_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_quiet_hours_policies FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_quiet_hours_policies_deny_direct ON public.alumni_quiet_hours_policies;
CREATE POLICY alumni_quiet_hours_policies_deny_direct ON public.alumni_quiet_hours_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_cost_owner_approvals
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_cost_owner_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  purpose varchar(20) NOT NULL,
  channel varchar(20) NOT NULL,
  owner_user_id uuid NOT NULL,
  budget_reference varchar(200) NOT NULL,
  approved_at timestamptz NOT NULL,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_cost_owner_approvals_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_cost_owner_approvals_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_cost_owner_approvals_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_cost_owner_approvals_c0 CHECK (purpose IN ('NEWSLETTER','EVENT_REMINDER','EMERGENCY','FUNDRAISING')),
  CONSTRAINT a_cost_owner_approvals_c1 CHECK (channel IN ('EMAIL','SMS','WHATSAPP'))
);

CREATE INDEX IF NOT EXISTS a_cost_owner_approvals_i0 ON public.alumni_cost_owner_approvals (tenant_id, organization_id, purpose, channel);

ALTER TABLE public.alumni_cost_owner_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_cost_owner_approvals FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_cost_owner_approvals_deny_direct ON public.alumni_cost_owner_approvals;
CREATE POLICY alumni_cost_owner_approvals_deny_direct ON public.alumni_cost_owner_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_newsletters
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_newsletters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  title varchar(200) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'DRAFT',
  composed_by_user_id uuid NOT NULL,
  approved_by_user_id uuid,
  approved_at timestamptz,
  approve_intent_id uuid,
  approve_intent_digest varchar(64),
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_nls_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_nls_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_nls_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_nls_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_nls_c0 CHECK (status IN ('DRAFT','APPROVED'))
);

CREATE INDEX IF NOT EXISTS a_nls_i0 ON public.alumni_newsletters (tenant_id, organization_id, status);

ALTER TABLE public.alumni_newsletters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_newsletters FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_newsletters_deny_direct ON public.alumni_newsletters;
CREATE POLICY alumni_newsletters_deny_direct ON public.alumni_newsletters
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_newsletter_items
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_newsletter_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  newsletter_id uuid NOT NULL,
  kind varchar(30) NOT NULL,
  body varchar(5000) NOT NULL,
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_nl_items_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_nl_items_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_nl_items_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_nl_items_c0 CHECK (kind IN ('INSTITUTION_UPDATE','EVENT','ACHIEVEMENT')),
  CONSTRAINT a_nl_items_newsletter_id_fk FOREIGN KEY (newsletter_id, tenant_id) REFERENCES public.alumni_newsletters(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_nl_items_i0 ON public.alumni_newsletter_items (tenant_id, organization_id, newsletter_id);

ALTER TABLE public.alumni_newsletter_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_newsletter_items FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_newsletter_items_deny_direct ON public.alumni_newsletter_items;
CREATE POLICY alumni_newsletter_items_deny_direct ON public.alumni_newsletter_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_newsletter_dispatches
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_newsletter_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  newsletter_id uuid,
  alumni_id uuid NOT NULL,
  consent_id uuid,
  purpose varchar(20) NOT NULL,
  channel varchar(20) NOT NULL,
  urgent boolean NOT NULL DEFAULT false,
  emergency_authorized_by uuid,
  status varchar(20) NOT NULL DEFAULT 'QUEUED',
  dropped_reason varchar(40),
  job_key varchar(300) NOT NULL,
  enqueued_at timestamptz NOT NULL,
  decided_at timestamptz,
  CONSTRAINT a_nl_dsp_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_nl_dsp_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_nl_dsp_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_nl_dsp_u0 UNIQUE (tenant_id, job_key),
  CONSTRAINT a_nl_dsp_c0 CHECK (status IN ('QUEUED','SENDING','SENT','DROPPED','INDETERMINATE')),
  CONSTRAINT a_nl_dsp_c1 CHECK (purpose IN ('NEWSLETTER','EVENT_REMINDER','EMERGENCY','FUNDRAISING')),
  CONSTRAINT a_nl_dsp_c2 CHECK (channel IN ('EMAIL','SMS','WHATSAPP')),
  CONSTRAINT a_nl_dsp_c3 CHECK ((urgent = false) OR (purpose = 'EMERGENCY' AND emergency_authorized_by IS NOT NULL)),
  CONSTRAINT a_nl_dsp_newsletter_id_fk FOREIGN KEY (newsletter_id, tenant_id) REFERENCES public.alumni_newsletters(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT a_nl_dsp_alumni_id_fk FOREIGN KEY (alumni_id) REFERENCES public.alumni(id) ON DELETE RESTRICT,
  CONSTRAINT a_nl_dsp_consent_id_fk FOREIGN KEY (consent_id, tenant_id) REFERENCES public.alumni_purpose_consents(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_nl_dsp_i0 ON public.alumni_newsletter_dispatches (tenant_id, organization_id, status, enqueued_at);
CREATE INDEX IF NOT EXISTS a_nl_dsp_i1 ON public.alumni_newsletter_dispatches (tenant_id, organization_id, alumni_id, purpose, channel, status);

ALTER TABLE public.alumni_newsletter_dispatches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_newsletter_dispatches FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_newsletter_dispatches_deny_direct ON public.alumni_newsletter_dispatches;
CREATE POLICY alumni_newsletter_dispatches_deny_direct ON public.alumni_newsletter_dispatches
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_community_links
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_community_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  provider_label varchar(50) NOT NULL,
  title varchar(200) NOT NULL,
  url varchar(2048) NOT NULL,
  owner_principal_id uuid NOT NULL,
  privacy_notice_ref varchar(500) NOT NULL,
  moderation_notice_ref varchar(500) NOT NULL,
  exit_path varchar(1000) NOT NULL,
  state varchar(20) NOT NULL DEFAULT 'PUBLISHED',
  published_by_user_id uuid NOT NULL,
  withdraw_intent_id uuid,
  withdraw_intent_digest varchar(64),
  withdrawn_reason varchar(1000),
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_cm_links_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_cm_links_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_cm_links_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_cm_links_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_cm_links_c0 CHECK (state IN ('PUBLISHED','HIDDEN','WITHDRAWN')),
  CONSTRAINT a_cm_links_c1 CHECK (char_length(btrim(privacy_notice_ref)) > 0),
  CONSTRAINT a_cm_links_c2 CHECK (char_length(btrim(moderation_notice_ref)) > 0),
  CONSTRAINT a_cm_links_c3 CHECK (char_length(btrim(exit_path)) > 0),
  CONSTRAINT a_cm_links_c4 CHECK (url LIKE 'https://%')
);

CREATE INDEX IF NOT EXISTS a_cm_links_i0 ON public.alumni_community_links (tenant_id, organization_id, state);

ALTER TABLE public.alumni_community_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_community_links FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_community_links_deny_direct ON public.alumni_community_links;
CREATE POLICY alumni_community_links_deny_direct ON public.alumni_community_links
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ============================================================
-- alumni_community_link_reports
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_community_link_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  link_id uuid NOT NULL,
  reporter_user_id uuid NOT NULL,
  reason varchar(1000) NOT NULL,
  intent_id uuid NOT NULL,
  intent_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CONSTRAINT a_cm_link_reports_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_cm_link_reports_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_cm_link_reports_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT a_cm_link_reports_u0 UNIQUE (tenant_id, intent_id),
  CONSTRAINT a_cm_link_reports_link_id_fk FOREIGN KEY (link_id, tenant_id) REFERENCES public.alumni_community_links(id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS a_cm_link_reports_i0 ON public.alumni_community_link_reports (tenant_id, organization_id, link_id, resolved_at);

ALTER TABLE public.alumni_community_link_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_community_link_reports FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_community_link_reports_deny_direct ON public.alumni_community_link_reports;
CREATE POLICY alumni_community_link_reports_deny_direct ON public.alumni_community_link_reports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
