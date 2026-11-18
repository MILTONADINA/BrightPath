-- op-rls (2026-11-18), CTO ruling on feature 40: ux_evidence_records is written
-- only by the pinned release-evidence writer role bp_release_evidence_writer
-- (20261110124440; INV-TENANCY-010 PINNED_ROLES). The backend only reads it
-- (common/guards/release-evidence-reader.provider.ts; no backend writer
-- exists), so service_role loses Supabase's default ALL and keeps SELECT only.
-- Reversal: GRANT INSERT ON TABLE public.ux_evidence_records TO service_role;
BEGIN;

REVOKE ALL ON TABLE public.ux_evidence_records FROM service_role;
GRANT SELECT ON TABLE public.ux_evidence_records TO service_role;

COMMIT;
