-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-004).
--
-- 1. recruitment_offer_deliveries: one row per notification attempt for an
--    issued offer. Delivery is a separate record from the offer state and terms
--    (FR-004): a failed delivery never changes the decision or the accepted
--    terms. `delivered` requires a provider receipt; a result without one is
--    recorded as `failed`.
-- 2. recruitment_offer_operation_intents: the offer intent check gains
--    `offer.deliver`, so a retried delivery-result write replays the same row.
--    The constraint is dropped and re-added; no existing row is rewritten.
--
-- Every table is tenant- and school-scoped with composite same-scope foreign
-- keys and RLS enabled. No provider call is made here; the result is recorded
-- from the adapter or sandbox outcome only.

ALTER TABLE public.recruitment_offer_operation_intents
  DROP CONSTRAINT IF EXISTS recruitment_offer_operation_intents_operation_check;

ALTER TABLE public.recruitment_offer_operation_intents
  ADD CONSTRAINT recruitment_offer_operation_intents_operation_check CHECK (operation IN (
    'offer.issue', 'offer.accept', 'offer.reject', 'offer.withdraw', 'offer.deliver',
    'conversion.complete', 'conversion.abandon'
  ));

CREATE TABLE IF NOT EXISTS public.recruitment_offer_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL,
  channel text NOT NULL CHECK (length(channel) BETWEEN 1 AND 64),
  state text NOT NULL CHECK (state IN ('delivered', 'failed')),
  receipt_id text CHECK (receipt_id IS NULL OR length(receipt_id) BETWEEN 1 AND 255),
  intent_id uuid NOT NULL,
  digest text NOT NULL CHECK (length(digest) = 64),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_offer_deliveries_delivered_receipt CHECK (state <> 'delivered' OR receipt_id IS NOT NULL),
  CONSTRAINT recruitment_offer_deliveries_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_offer_deliveries_offer_scope FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.recruitment_offers (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_offer_deliveries_tenant ON public.recruitment_offer_deliveries (tenant_id);

ALTER TABLE public.recruitment_offer_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_offer_deliveries_select_tenant" ON public.recruitment_offer_deliveries;
CREATE POLICY "recruitment_offer_deliveries_select_tenant" ON public.recruitment_offer_deliveries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_offer_deliveries_insert_tenant" ON public.recruitment_offer_deliveries;
CREATE POLICY "recruitment_offer_deliveries_insert_tenant" ON public.recruitment_offer_deliveries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
