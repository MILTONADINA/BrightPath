-- BPA-COUNSELING (features/feature-10-counseling.md FR-003): the recipient
-- projection. A disclosure's recipient is recorded as text (the spec's
-- `recipient`); to let an authorized recipient see an accepted disclosure that is
-- addressed to them, a request may also name the recipient principal. The column
-- is nullable: a disclosure addressed only by name has no principal and is never
-- projected to anyone (fail closed). No value is defaulted or backfilled.
-- The decided-row guard from 20261110151701_counseling_disclosure.sql already
-- keeps an approved or rejected disclosure immutable, this column included.
BEGIN;

ALTER TABLE public.counseling_disclosures
  ADD COLUMN recipient_principal_id UUID;

-- Serves the recipient's list: approved disclosures addressed to one principal in
-- one school of one tenant, in id order for the keyset cursor.
CREATE INDEX counseling_disclosures_recipient_idx
  ON public.counseling_disclosures (tenant_id, organization_id, recipient_principal_id, id)
  WHERE recipient_principal_id IS NOT NULL AND state = 'APPROVED';

COMMIT;
