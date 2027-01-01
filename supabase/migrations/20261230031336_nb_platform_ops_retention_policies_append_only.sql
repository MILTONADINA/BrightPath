-- Feature 55 GR-06 (audit J198, J202): a published retention version is never
-- changed. The two policy tables had no writer before this; existing rows are
-- neither rewritten nor imported, and no period is seeded.
--
-- Forward recovery: additive (two triggers per table, no data change). A wrong
-- period is corrected by publishing the next version. Reversal is a new
-- migration that drops the four triggers.
BEGIN;

CREATE TRIGGER webhook_retention_policies_append_only
  BEFORE UPDATE OR DELETE ON public.webhook_retention_policies
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER webhook_retention_policies_no_truncate
  BEFORE TRUNCATE ON public.webhook_retention_policies
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER job_retention_policies_append_only
  BEFORE UPDATE OR DELETE ON public.job_retention_policies
  FOR EACH ROW EXECUTE FUNCTION public.bp_governed_record_append_only();
CREATE TRIGGER job_retention_policies_no_truncate
  BEFORE TRUNCATE ON public.job_retention_policies
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_governed_record_append_only();

COMMIT;
