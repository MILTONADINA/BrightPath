-- feature-40 (BPA-UX-ACCESSIBILITY) US-40.4 / FR-005 / FR-014: UX evidence records.
--
-- Records the four evidence kinds a release owner needs before a UX journey can be
-- claimed complete: wireflow review, usability session, deployed-journey synthetic
-- and observation window. Design approval alone never closes release acceptance;
-- this table is where the gate reads the missing evidence from.
--
-- Scope (CTO decision 4, 2026-11-10): tenant-scoped. Every row carries tenant_id
-- and RLS is enabled. No school/organization column: evidence describes a journey
-- release, not a school resource.
--
-- Access: no tenant-facing policy is created, so anon and authenticated roles see
-- nothing (RLS deny-by-default). Writes come only from the release-evidence tooling
-- role; the NestJS request path does not write this table. Rows are append-only:
-- an UPDATE or DELETE raises, so an evidence claim cannot be rewritten after the
-- fact.
--
-- Contains no personal data: no learner data, no session recordings, no notes.

CREATE TABLE IF NOT EXISTS public.ux_evidence_records (
  id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  tenant_id       uuid        NOT NULL,
  journey_id      text        NOT NULL,
  kind            text        NOT NULL,
  artifact_digest text        NOT NULL,
  device          text        NOT NULL,
  locale          text        NOT NULL,
  result          text        NOT NULL,
  recorded_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ux_evidence_records_pkey PRIMARY KEY (id),
  CONSTRAINT ux_evidence_records_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE RESTRICT,
  CONSTRAINT ux_evidence_records_journey_id_check
    CHECK (journey_id ~ '^[A-Za-z0-9._-]{1,64}$'),
  CONSTRAINT ux_evidence_records_kind_check
    CHECK (kind IN ('WIREFLOW_REVIEW', 'USABILITY_SESSION', 'DEPLOYED_SYNTHETIC', 'OBSERVATION_WINDOW')),
  CONSTRAINT ux_evidence_records_artifact_digest_check
    CHECK (artifact_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT ux_evidence_records_result_check
    CHECK (result IN ('PASS', 'FAIL', 'PARTIAL')),
  CONSTRAINT ux_evidence_records_device_check
    CHECK (char_length(device) BETWEEN 1 AND 120),
  CONSTRAINT ux_evidence_records_locale_check
    CHECK (char_length(locale) BETWEEN 1 AND 35)
);

CREATE INDEX IF NOT EXISTS idx_ux_evidence_records_tenant_journey
  ON public.ux_evidence_records (tenant_id, journey_id, recorded_at DESC);

ALTER TABLE public.ux_evidence_records ENABLE ROW LEVEL SECURITY;

-- Deny-by-default for client roles: no grant and no policy for anon/authenticated.
REVOKE ALL ON public.ux_evidence_records FROM anon, authenticated;

-- Append-only: an evidence record is a fact and is never updated or deleted.
CREATE OR REPLACE FUNCTION public.ux_evidence_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'ux_evidence_records is append-only'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS ux_evidence_records_no_update_delete ON public.ux_evidence_records;
CREATE TRIGGER ux_evidence_records_no_update_delete
  BEFORE UPDATE OR DELETE ON public.ux_evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.ux_evidence_records_append_only();
