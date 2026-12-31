-- FR-007: a remark version keeps the client intent that wrote it and, for a
-- correction, its reason. Additive only: nothing is rewritten or backfilled.
-- Forward recovery: additive columns; a wrong remark is superseded by the next version.
BEGIN;
ALTER TABLE public.attendance_remarks
  ADD COLUMN intent_id text,
  ADD COLUMN correction_reason text;
-- NOT VALID: enforced for every new row; an earlier development row is left as it is.
ALTER TABLE public.attendance_remarks ADD CONSTRAINT attendance_remarks_intent_required
  CHECK (intent_id IS NOT NULL AND length(btrim(intent_id)) > 0) NOT VALID;
ALTER TABLE public.attendance_remarks ADD CONSTRAINT attendance_remarks_reason_required
  CHECK (version = 1 OR (correction_reason IS NOT NULL AND length(btrim(correction_reason)) > 0)) NOT VALID;
ALTER TABLE public.attendance_remarks ADD CONSTRAINT attendance_remarks_intent_key
  UNIQUE (tenant_id, organization_id, record_id, intent_id);
COMMIT;
