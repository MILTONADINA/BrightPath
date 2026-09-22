-- INV-CONC-036 / BP-ARCH-002: a bulk import is a durable, bounded workflow.
-- The browser submits intent once; Vercel cron workers checkpoint every row.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

CREATE TABLE public.bulk_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  created_by UUID NOT NULL,
  entity_type VARCHAR(16) NOT NULL,
  idempotency_key CHAR(64) NOT NULL,
  request_fingerprint CHAR(64) NOT NULL,
  file_name VARCHAR(255),
  mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
  rows JSONB NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  total_rows INTEGER NOT NULL,
  next_row INTEGER NOT NULL DEFAULT 0,
  processed_rows INTEGER NOT NULL DEFAULT 0,
  created_rows INTEGER NOT NULL DEFAULT 0,
  failed_rows INTEGER NOT NULL DEFAULT 0,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  run_after TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ,
  owner_token UUID,
  current_row_started_at TIMESTAMPTZ,
  cancel_requested_at TIMESTAMPTZ,
  last_error TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bulk_import_jobs_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT bulk_import_jobs_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT bulk_import_jobs_entity_check
    CHECK (entity_type IN ('students', 'staff')),
  CONSTRAINT bulk_import_jobs_status_check CHECK (status IN (
    'pending', 'processing', 'cancel_requested', 'cancelled',
    'completed', 'completed_with_errors', 'failed',
    'reconciliation_required'
  )),
  CONSTRAINT bulk_import_jobs_mapping_object_check
    CHECK (jsonb_typeof(mapping) = 'object'),
  CONSTRAINT bulk_import_jobs_rows_array_check
    CHECK (jsonb_typeof(rows) = 'array'),
  CONSTRAINT bulk_import_jobs_errors_array_check
    CHECK (jsonb_typeof(errors) = 'array'),
  CONSTRAINT bulk_import_jobs_counts_check CHECK (
    total_rows BETWEEN 1 AND 500
    AND next_row BETWEEN 0 AND total_rows
    AND processed_rows = next_row
    AND created_rows >= 0 AND failed_rows >= 0
    AND created_rows + failed_rows = processed_rows
    AND attempts >= 0 AND max_attempts BETWEEN 1 AND 20
  ),
  CONSTRAINT bulk_import_jobs_payload_count_check
    CHECK (
      jsonb_array_length(rows) = total_rows
      OR (
        status IN ('cancelled', 'completed', 'completed_with_errors')
        AND jsonb_array_length(rows) = 0
      )
    ),
  CONSTRAINT bulk_import_jobs_actor_idempotency_key
    UNIQUE (tenant_id, created_by, idempotency_key),
  CONSTRAINT bulk_import_jobs_tenant_id_key UNIQUE (tenant_id, id)
);

CREATE INDEX bulk_import_jobs_due_idx
  ON public.bulk_import_jobs (status, run_after, created_at);
CREATE INDEX bulk_import_jobs_owner_idx
  ON public.bulk_import_jobs (tenant_id, created_by, created_at DESC);
CREATE UNIQUE INDEX bulk_import_jobs_active_scope_key
  ON public.bulk_import_jobs (tenant_id, organization_id, entity_type)
  WHERE status IN (
    'pending', 'processing', 'cancel_requested', 'reconciliation_required'
  );

-- A receipt is the only admissible proof that a recovered row created an
-- effect. The complete prepared intent is represented by its SHA-256 digest;
-- source PII remains only in the job payload and is purged on terminalization.
CREATE TABLE public.bulk_import_row_effects (
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  job_id UUID NOT NULL,
  row_index INTEGER NOT NULL,
  source_row INTEGER NOT NULL,
  entity_type VARCHAR(16) NOT NULL,
  intent_fingerprint CHAR(64) NOT NULL,
  effect_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bulk_import_row_effects_pkey
    PRIMARY KEY (tenant_id, job_id, row_index),
  CONSTRAINT bulk_import_row_effects_effect_key
    UNIQUE (tenant_id, entity_type, effect_id),
  CONSTRAINT bulk_import_row_effects_job_fkey
    FOREIGN KEY (tenant_id, job_id)
    REFERENCES public.bulk_import_jobs(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT bulk_import_row_effects_tenant_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT bulk_import_row_effects_entity_check
    CHECK (entity_type IN ('students', 'staff')),
  CONSTRAINT bulk_import_row_effects_row_check
    CHECK (row_index >= 0 AND source_row >= 2),
  CONSTRAINT bulk_import_row_effects_fingerprint_check
    CHECK (intent_fingerprint ~ '^[0-9a-f]{64}$')
);

CREATE INDEX bulk_import_row_effects_tenant_id_organization_id_idx
  ON public.bulk_import_row_effects (tenant_id, organization_id);
CREATE INDEX bulk_import_row_effects_tenant_id_effect_id_idx
  ON public.bulk_import_row_effects (tenant_id, effect_id);

CREATE FUNCTION public.reject_bulk_import_effect_receipt_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'bulk import effect receipts are immutable'
    USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER bulk_import_row_effects_immutable
BEFORE UPDATE ON public.bulk_import_row_effects
FOR EACH ROW EXECUTE FUNCTION public.reject_bulk_import_effect_receipt_update();

ALTER TABLE public.bulk_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bulk_import_row_effects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bulk_import_jobs FROM anon, authenticated;
REVOKE ALL ON TABLE public.bulk_import_row_effects FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bulk_import_jobs TO service_role;
GRANT SELECT, INSERT ON TABLE public.bulk_import_row_effects TO service_role;

COMMIT;
