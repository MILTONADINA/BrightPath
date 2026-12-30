-- SETUP-EXISTING-SUBJECT / OWNER-INVITE-002: no contact-derived recovery.
-- Additive only. Existing invitation RLS/grants are unchanged; no backfill.
ALTER TABLE public.identity_invitations
  ADD COLUMN setup_claim_subject_id uuid,
  ADD COLUMN setup_claimed_at timestamptz,
  ADD COLUMN reissued_from uuid REFERENCES public.identity_invitations(id) ON DELETE RESTRICT;

COMMENT ON COLUMN public.identity_invitations.setup_claim_subject_id IS
  'Server-reserved provider subject id for this setup claim; never filled by contact lookup. Reissue copies this reference only from its predecessor.';
COMMENT ON COLUMN public.identity_invitations.setup_claimed_at IS
  'Time the server durably reserved this invitation setup claim, before provider creation.';
COMMENT ON COLUMN public.identity_invitations.reissued_from IS
  'Explicit invitation replacement lineage, not a contact-based subject association.';
