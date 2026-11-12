-- BPA-COUNSELING (features/feature-10-counseling.md, FR-004 data model): a referral
-- must name a learner of its own school. counseling_referrals.learner_id gets a
-- composite foreign key onto students (tenant_id, organization_id, id), so the
-- database refuses a referral whose learner is in another school or another
-- tenant. The referenced key is idx_students_tenant_org_identity, a plain unique
-- index created by 20260902090000_boarding_organization_ownership.sql; no new
-- students key is added here. The service predicates tenant and school on every
-- read as well; this key is the backstop. Earlier columns come from
-- 20261110151134_counseling_referral_minimum.sql.
BEGIN;

ALTER TABLE public.counseling_referrals
  ADD CONSTRAINT counseling_referrals_learner_fkey
    FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE NO ACTION;

COMMIT;
