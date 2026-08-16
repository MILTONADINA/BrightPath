BEGIN;

-- Preserve an administrator's delete when the historical resurrection bug has
-- already produced multiple rows for one object. Keep the oldest metadata row;
-- if any copy is a tombstone, the surviving path remains tombstoned.
CREATE TEMP TABLE file_record_path_survivors ON COMMIT DROP AS
SELECT
  tenant_id,
  path,
  (array_agg(id ORDER BY created_at, id))[1] AS survivor_id,
  min(deleted_at) FILTER (WHERE deleted_at IS NOT NULL) AS first_deleted_at
FROM public.file_records
GROUP BY tenant_id, path
HAVING count(*) > 1;

UPDATE public.file_records AS records
SET deleted_at = survivors.first_deleted_at
FROM file_record_path_survivors AS survivors
WHERE records.id = survivors.survivor_id
  AND survivors.first_deleted_at IS NOT NULL;

DELETE FROM public.file_records AS records
USING file_record_path_survivors AS survivors
WHERE records.tenant_id = survivors.tenant_id
  AND records.path = survivors.path
  AND records.id <> survivors.survivor_id;

ALTER TABLE public.file_records
  ADD CONSTRAINT file_records_tenant_path_uniq UNIQUE (tenant_id, path);

CREATE TABLE public.file_upload_intents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  path         text NOT NULL,
  requested_by uuid NOT NULL,
  category     text NOT NULL,
  file_name    text NOT NULL,
  mime_type    text NOT NULL,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  expires_at   timestamptz NOT NULL,
  consumed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_upload_intents_tenant_path_uniq UNIQUE (tenant_id, path)
);

CREATE INDEX idx_file_upload_intents_expiry
  ON public.file_upload_intents(expires_at);

ALTER TABLE public.file_upload_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.file_upload_intents FROM anon, authenticated;

COMMIT;
