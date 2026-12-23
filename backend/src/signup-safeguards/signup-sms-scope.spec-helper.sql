-- Trial SMS spending is tenant/school transactional data, not a platform wildcard.
-- Add explicit scope and independently bind it to the exact trial receipt.
BEGIN;
ALTER TABLE public.signup_safeguard_trial_claims
  ADD CONSTRAINT signup_trial_claim_scope UNIQUE (id, tenant_id, school_id);
ALTER TABLE public.signup_safeguard_sms_spends
  ADD COLUMN tenant_id uuid,
  ADD COLUMN school_id uuid;
UPDATE public.signup_safeguard_sms_spends AS spend
SET tenant_id = claim.tenant_id, school_id = claim.school_id
FROM public.signup_safeguard_trial_claims AS claim WHERE claim.id = spend.claim_id;
ALTER TABLE public.signup_safeguard_sms_spends
  ALTER COLUMN tenant_id SET NOT NULL,
  ALTER COLUMN school_id SET NOT NULL,
  ADD CONSTRAINT signup_sms_claim_scope FOREIGN KEY (claim_id, tenant_id, school_id)
    REFERENCES public.signup_safeguard_trial_claims(id, tenant_id, school_id);
CREATE INDEX signup_sms_tenant_school ON public.signup_safeguard_sms_spends(tenant_id, school_id);
COMMIT;
