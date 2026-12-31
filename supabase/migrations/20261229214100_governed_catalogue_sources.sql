-- Reviewed authoritative import sources for J138/J192/J193/J194/J195/J197.
-- Every value code or SQL decides from is a typed column. Platform families and
-- school families (tenant AND school on every row) live in separate tables.
-- Commercial terms cannot enter this store: their authority remains the price-list port.
-- Forward recovery: stop the internal publisher; append a revocation or a fresh source version. Never rewrite history.
-- Scope classes (scripts/check-migration-review.mjs):
--   governed_catalogue_sources CONTROL_PLANE  owner: platform catalogue publication
--   governed_catalogue_source_decisions CONTROL_PLANE  owner: platform catalogue publication
--   governed_school_catalogue_sources SCHOOL  owner: school catalogue publication
--   governed_school_catalogue_source_decisions SCHOOL  owner: school catalogue publication
-- history: governed_catalogue_sources, governed_catalogue_source_decisions, governed_school_catalogue_sources, governed_school_catalogue_source_decisions
BEGIN;
CREATE TABLE public.governed_catalogue_sources (
  family text NOT NULL CHECK (family IN (
    'provider_operation_contracts', 'exchange_connections', 'exchange_schema_versions', 'webhook_event_types')),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  source_version integer NOT NULL CHECK (source_version > 0),
  author_id uuid NOT NULL,
  catalogue_key text NOT NULL CHECK (btrim(catalogue_key) <> ''),
  publication_version integer NOT NULL CHECK (publication_version > 0),
  provenance_ref text NOT NULL,
  reason text NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  effective_to timestamptz(6) NOT NULL,
  supersedes_id uuid,
  provider_operation text,
  contract_version integer,
  callback_class text,
  algorithm text,
  replay_window_seconds integer,
  payload_max_bytes integer,
  connection text,
  connection_kind text,
  legal_owner text,
  certification_ref text,
  schema_authority_ref text,
  correction_contract_ref text,
  disclosure_contract_ref text,
  evidence_authoritative_schema_version text,
  evidence_effective_date text,
  evidence_legal_owner text,
  evidence_identifier_provenance_mapping text,
  evidence_correction_rejection_semantics text,
  evidence_minimum_disclosure text,
  evidence_signing_encryption text,
  evidence_sandbox_certification text,
  evidence_mixed_version_migration text,
  evidence_reconciliation text,
  connection_publication_id uuid REFERENCES public.governed_catalogue_publications(id) ON DELETE RESTRICT,
  schema_version text,
  schema_effective_from date,
  schema_effective_to date,
  certification_status text,
  event_type text,
  payload_contract_ref text,
  allowed_fields text[],
  data_classes text[],
  max_payload_bytes integer,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (family, source_ref, source_version),
  CONSTRAINT governed_catalogue_sources_author_scope UNIQUE (family, source_ref, source_version, author_id),
  CONSTRAINT governed_catalogue_sources_provider_contract_shape CHECK (family <> 'provider_operation_contracts' OR (
    provider_operation IS NOT NULL AND contract_version IS NOT NULL AND callback_class IS NOT NULL AND
    algorithm IS NOT NULL AND replay_window_seconds IS NOT NULL AND payload_max_bytes IS NOT NULL AND
    connection IS NULL AND connection_kind IS NULL AND legal_owner IS NULL AND certification_ref IS NULL AND
    schema_authority_ref IS NULL AND correction_contract_ref IS NULL AND disclosure_contract_ref IS NULL AND
    connection_publication_id IS NULL AND schema_version IS NULL AND schema_effective_from IS NULL AND
    schema_effective_to IS NULL AND certification_status IS NULL AND event_type IS NULL AND
    payload_contract_ref IS NULL AND allowed_fields IS NULL AND data_classes IS NULL AND max_payload_bytes IS NULL)),
  CONSTRAINT governed_catalogue_sources_connection_shape CHECK (family <> 'exchange_connections' OR (
    connection IS NOT NULL AND connection_kind IS NOT NULL AND legal_owner IS NOT NULL AND
    certification_ref IS NOT NULL AND schema_authority_ref IS NOT NULL AND
    correction_contract_ref IS NOT NULL AND disclosure_contract_ref IS NOT NULL AND
    provider_operation IS NULL AND contract_version IS NULL AND callback_class IS NULL AND algorithm IS NULL AND
    replay_window_seconds IS NULL AND payload_max_bytes IS NULL AND connection_publication_id IS NULL AND
    schema_version IS NULL AND schema_effective_from IS NULL AND schema_effective_to IS NULL AND
    certification_status IS NULL AND event_type IS NULL AND payload_contract_ref IS NULL AND
    allowed_fields IS NULL AND data_classes IS NULL AND max_payload_bytes IS NULL)),
  CONSTRAINT governed_catalogue_sources_evidence_family CHECK (family = 'exchange_connections' OR (
    evidence_authoritative_schema_version IS NULL AND
    evidence_effective_date IS NULL AND
    evidence_legal_owner IS NULL AND
    evidence_identifier_provenance_mapping IS NULL AND
    evidence_correction_rejection_semantics IS NULL AND
    evidence_minimum_disclosure IS NULL AND
    evidence_signing_encryption IS NULL AND
    evidence_sandbox_certification IS NULL AND
    evidence_mixed_version_migration IS NULL AND
    evidence_reconciliation IS NULL)),
  CONSTRAINT governed_catalogue_sources_schema_shape CHECK (family <> 'exchange_schema_versions' OR (
    connection IS NOT NULL AND legal_owner IS NOT NULL AND connection_publication_id IS NOT NULL AND
    schema_version IS NOT NULL AND schema_effective_from IS NOT NULL AND certification_status IS NOT NULL AND
    provider_operation IS NULL AND contract_version IS NULL AND callback_class IS NULL AND algorithm IS NULL AND
    replay_window_seconds IS NULL AND payload_max_bytes IS NULL AND connection_kind IS NULL AND
    certification_ref IS NULL AND schema_authority_ref IS NULL AND correction_contract_ref IS NULL AND
    disclosure_contract_ref IS NULL AND event_type IS NULL AND payload_contract_ref IS NULL AND
    allowed_fields IS NULL AND data_classes IS NULL AND max_payload_bytes IS NULL)),
  CONSTRAINT governed_catalogue_sources_webhook_shape CHECK (family <> 'webhook_event_types' OR (
    event_type IS NOT NULL AND schema_version IS NOT NULL AND payload_contract_ref IS NOT NULL AND
    allowed_fields IS NOT NULL AND data_classes IS NOT NULL AND max_payload_bytes IS NOT NULL AND
    provider_operation IS NULL AND contract_version IS NULL AND callback_class IS NULL AND algorithm IS NULL AND
    replay_window_seconds IS NULL AND payload_max_bytes IS NULL AND connection IS NULL AND
    connection_kind IS NULL AND legal_owner IS NULL AND certification_ref IS NULL AND
    schema_authority_ref IS NULL AND correction_contract_ref IS NULL AND disclosure_contract_ref IS NULL AND
    connection_publication_id IS NULL AND schema_effective_from IS NULL AND schema_effective_to IS NULL AND
    certification_status IS NULL))
);
CREATE TABLE public.governed_catalogue_source_decisions (
  family text NOT NULL,
  source_ref text NOT NULL,
  source_version integer NOT NULL,
  author_id uuid NOT NULL,
  decision_version integer NOT NULL CHECK (decision_version > 0),
  decision text NOT NULL CHECK (decision IN ('reviewed', 'revoked')),
  actor_id uuid NOT NULL CHECK (actor_id <> author_id),
  review_ref text NOT NULL CHECK (btrim(review_ref) <> ''),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  decided_at timestamptz(6) NOT NULL,
  PRIMARY KEY (family, source_ref, source_version, decision_version),
  CONSTRAINT governed_catalogue_source_decisions_source_fk FOREIGN KEY (family, source_ref, source_version, author_id)
    REFERENCES public.governed_catalogue_sources(family, source_ref, source_version, author_id) ON DELETE RESTRICT
);
CREATE TABLE public.governed_school_catalogue_sources (
  family text NOT NULL CHECK (family IN (
    'lms_video_provider_profiles', 'identifier_mappings')),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  source_version integer NOT NULL CHECK (source_version > 0),
  author_id uuid NOT NULL,
  catalogue_key text NOT NULL CHECK (btrim(catalogue_key) <> ''),
  publication_version integer NOT NULL CHECK (publication_version > 0),
  provenance_ref text NOT NULL,
  reason text NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  effective_to timestamptz(6) NOT NULL,
  supersedes_id uuid,
  operation text,
  profile_version integer,
  kill_switch_tripped boolean,
  provider_ref text,
  account_ref text,
  country_code text,
  age_policy_ref text,
  privacy_evidence_ref text,
  accessibility_evidence_ref text,
  custody_ref text,
  webhook_reconciliation_ref text,
  outage_ref text,
  residency_retention_ref text,
  cost_owner_ref text,
  kill_switch_ref text,
  connection text,
  internal_id uuid,
  external_id text,
  mapping_effective_from date,
  mapping_effective_to date,
  provenance text,
  verified_evidence_ref text,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, family, source_ref, source_version),
  CONSTRAINT governed_school_catalogue_src_author_scope UNIQUE (tenant_id, organization_id, family, source_ref, source_version, author_id),
  CONSTRAINT governed_school_catalogue_src_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT governed_school_catalogue_src_video_shape CHECK (family <> 'lms_video_provider_profiles' OR (
    operation IS NOT NULL AND profile_version IS NOT NULL AND kill_switch_tripped IS NOT NULL AND
    connection IS NULL AND internal_id IS NULL AND external_id IS NULL AND mapping_effective_from IS NULL AND
    mapping_effective_to IS NULL AND provenance IS NULL AND verified_evidence_ref IS NULL)),
  CONSTRAINT governed_school_catalogue_src_identifier_shape CHECK (family <> 'identifier_mappings' OR (
    connection IS NOT NULL AND internal_id IS NOT NULL AND external_id IS NOT NULL AND
    mapping_effective_from IS NOT NULL AND provenance IS NOT NULL AND verified_evidence_ref IS NOT NULL AND
    operation IS NULL AND profile_version IS NULL AND kill_switch_tripped IS NULL AND provider_ref IS NULL AND
    account_ref IS NULL AND country_code IS NULL AND age_policy_ref IS NULL AND privacy_evidence_ref IS NULL AND
    accessibility_evidence_ref IS NULL AND custody_ref IS NULL AND webhook_reconciliation_ref IS NULL AND
    outage_ref IS NULL AND residency_retention_ref IS NULL AND cost_owner_ref IS NULL AND kill_switch_ref IS NULL))
);
CREATE TABLE public.governed_school_catalogue_source_decisions (
  family text NOT NULL,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  source_ref text NOT NULL,
  source_version integer NOT NULL,
  author_id uuid NOT NULL,
  decision_version integer NOT NULL CHECK (decision_version > 0),
  decision text NOT NULL CHECK (decision IN ('reviewed', 'revoked')),
  actor_id uuid NOT NULL CHECK (actor_id <> author_id),
  review_ref text NOT NULL CHECK (btrim(review_ref) <> ''),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  decided_at timestamptz(6) NOT NULL,
  PRIMARY KEY (tenant_id, organization_id, family, source_ref, source_version, decision_version),
  CONSTRAINT governed_school_catalogue_dec_source_fk FOREIGN KEY (tenant_id, organization_id, family, source_ref, source_version, author_id)
    REFERENCES public.governed_school_catalogue_sources(tenant_id, organization_id, family, source_ref, source_version, author_id) ON DELETE RESTRICT
);
CREATE INDEX governed_school_catalogue_sources_scope_idx
  ON public.governed_school_catalogue_sources(tenant_id, organization_id, family);
CREATE INDEX governed_school_catalogue_source_decisions_scope_idx
  ON public.governed_school_catalogue_source_decisions(tenant_id, organization_id, family);
ALTER TABLE public.governed_catalogue_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_catalogue_sources_deny_direct ON public.governed_catalogue_sources
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_catalogue_sources FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_catalogue_sources TO service_role;
ALTER TABLE public.governed_catalogue_source_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_catalogue_source_decisions_deny_direct ON public.governed_catalogue_source_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_catalogue_source_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_catalogue_source_decisions TO service_role;
ALTER TABLE public.governed_school_catalogue_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_school_catalogue_sources_deny_direct ON public.governed_school_catalogue_sources
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_school_catalogue_sources FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_school_catalogue_sources TO service_role;
ALTER TABLE public.governed_school_catalogue_source_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_school_catalogue_source_decisions_deny_direct ON public.governed_school_catalogue_source_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_school_catalogue_source_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_school_catalogue_source_decisions TO service_role;
CREATE TRIGGER governed_catalogue_sources_append_only
  BEFORE UPDATE OR DELETE ON public.governed_catalogue_sources
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_sources_no_truncate
  BEFORE TRUNCATE ON public.governed_catalogue_sources
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_source_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.governed_catalogue_source_decisions
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_source_decisions_no_truncate
  BEFORE TRUNCATE ON public.governed_catalogue_source_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_school_catalogue_sources_append_only
  BEFORE UPDATE OR DELETE ON public.governed_school_catalogue_sources
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_school_catalogue_sources_no_truncate
  BEFORE TRUNCATE ON public.governed_school_catalogue_sources
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_school_catalogue_source_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.governed_school_catalogue_source_decisions
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_school_catalogue_source_decisions_no_truncate
  BEFORE TRUNCATE ON public.governed_school_catalogue_source_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
COMMIT;
