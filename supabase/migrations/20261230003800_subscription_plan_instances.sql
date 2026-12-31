-- J108. A school offer carries a price-list version, not a legacy monthly/yearly
-- definition. Keep the two identities distinct: legacy invoice code must never
-- interpret a contracted period as a monthly plan or derive a replacement price.
ALTER TABLE public.plan_instances
  ADD COLUMN school_id uuid REFERENCES public.schools(id),
  ADD COLUMN activation_terms_id uuid UNIQUE REFERENCES public.tenant_subscription_terms(id),
  ADD COLUMN price_list_version_id uuid REFERENCES public.platform_price_list_versions(id),
  ADD COLUMN subscription_id uuid,
  ADD CONSTRAINT plan_instance_subscription_fk FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES public.tenant_subscription(tenant_id, id),
  ADD CONSTRAINT contracted_plan_provenance CHECK (
    num_nonnulls(school_id, activation_terms_id, price_list_version_id, subscription_id) = 0 OR
    (num_nonnulls(school_id, activation_terms_id, price_list_version_id, subscription_id) = 4
     AND plan_definition_id IS NULL AND started_at IS NOT NULL AND expires_at IS NOT NULL
     AND status IS NOT NULL AND status IN ('contracted','cancelled')));
CREATE INDEX plan_instance_school_scope ON public.plan_instances(tenant_id, school_id, subscription_id);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.plan_instances FROM PUBLIC, anon, authenticated, service_role;

-- Both immediate and reconciled activation write the terms before setting the
-- subscription window. Defer until that row exists; a renewal, trial or manual
-- subscription update alone cannot fire this trigger.
CREATE FUNCTION public.issue_contracted_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.state <> 'pending_evidence' THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT FROM public.platform_school_offers l
      WHERE l.tenant_id = NEW.tenant_id AND l.offer_id = NEW.offer_id) THEN RETURN NEW; END IF;
  -- Authority is checked when the terms are issued and approved. A verified
  -- payment (pending_evidence to active) only fulfils them, once.
  IF TG_OP = 'INSERT' AND NOT public.plan_operator_live(NEW.activated_by) THEN
    RAISE EXCEPTION 'SAAS.PLAN.ACTIVATION_NOT_GRANTED' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.plan_instances(tenant_id, school_id, subscription_id, activation_terms_id,
      price_list_version_id, plan_definition_id, status, started_at, expires_at, billing_cycle, next_billing_date)
    SELECT NEW.tenant_id, s.id, sub.id, t.id, l.price_list_version_id, NULL, 'contracted',
           t.activated_at, o.entitlement_ends_at, o.billing_period, NULL
    FROM public.tenant_subscription_terms t
    JOIN public.tenant_subscription sub ON sub.tenant_id = t.tenant_id AND sub.status = 'active'
    JOIN public.commercial_offers o ON o.tenant_id = t.tenant_id AND o.id = t.offer_id AND o.version = t.offer_version
    JOIN public.platform_school_offers l ON l.tenant_id = t.tenant_id AND l.offer_id = o.id
    JOIN public.platform_school_offer_approvals a ON a.tenant_id = l.tenant_id AND a.offer_id = l.offer_id
    JOIN public.schools s ON s.tenant_id = l.tenant_id AND s.id = l.school_id AND s.archived_at IS NULL
    JOIN public.platform_price_approvals p ON p.kind = 'price_list' AND p.version_id = l.price_list_version_id
    WHERE t.tenant_id = NEW.tenant_id AND t.id = NEW.id AND t.state = 'active'
      AND t.activated_at = sub.current_period_start AND t.activated_by = NEW.activated_by
      AND o.state = 'approved' AND o.approved_by = a.approved_by AND o.authored_by = l.drafted_by
      AND a.approved_by <> l.drafted_by AND o.entitlement_ends_at = sub.current_period_end
      AND o.entitlement_ends_at > t.activated_at AND o.price_amount > 0 AND t.evidence_ref IS NOT NULL
      AND o.currency = l.currency AND o.price_amount * 100 = l.amount_minor
      AND NOT EXISTS (SELECT FROM public.schools other WHERE other.tenant_id = NEW.tenant_id
        AND other.id <> s.id AND other.archived_at IS NULL);
  IF NOT FOUND THEN RAISE EXCEPTION 'SAAS.PLAN.APPROVED_TERMS_REQUIRED'; END IF;
  RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER issue_contracted_plan AFTER INSERT OR UPDATE ON public.tenant_subscription_terms
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.state = 'active') EXECUTE FUNCTION public.issue_contracted_plan();

-- A cancellation fact, not a user-entered status, shortens the stored window.
CREATE FUNCTION public.end_contracted_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE instance public.plan_instances;
BEGIN
  FOR instance IN SELECT i.* FROM public.plan_instances i
    JOIN public.tenant_subscription s ON s.tenant_id = i.tenant_id AND s.id = i.subscription_id
    WHERE i.tenant_id = NEW.tenant_id AND i.subscription_id = NEW.subscription_id
      AND i.status = 'contracted' AND i.activation_terms_id IS NOT NULL
      AND s.status = 'cancelled' AND s.current_period_end = NEW.effective_at
    FOR UPDATE OF i
  LOOP
    IF NOT EXISTS (SELECT FROM public.schools s JOIN public.access_grants g
        ON g.tenant_id = s.tenant_id AND g.organization_id = s.organization_id
      WHERE s.tenant_id = NEW.tenant_id AND s.id = instance.school_id AND s.archived_at IS NULL
        AND g.principal_id = NEW.actor_user_id AND g.scope_kind = 'SCHOOL' AND g.status = 'ACTIVE'
        AND 'saas.subscription.cancel' = ANY(g.operations) AND g.effective_from <= clock_timestamp()
        AND (g.effective_to IS NULL OR g.effective_to > clock_timestamp())
        AND NOT EXISTS (SELECT FROM public.access_grant_revocations r
          WHERE r.tenant_id = NEW.tenant_id AND r.grant_id = g.id)) THEN
      RAISE EXCEPTION 'SAAS.PLAN.CANCELLATION_NOT_GRANTED' USING ERRCODE = '42501';
    END IF;
    UPDATE public.plan_instances SET status = 'cancelled', updated_at = clock_timestamp(),
        expires_at = least(expires_at, NEW.effective_at)
      WHERE tenant_id = NEW.tenant_id AND school_id = instance.school_id
        AND subscription_id = NEW.subscription_id AND id = instance.id;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER end_contracted_plan AFTER INSERT ON public.subscription_cancellations
  FOR EACH ROW EXECUTE FUNCTION public.end_contracted_plan();
REVOKE ALL ON FUNCTION public.issue_contracted_plan(), public.end_contracted_plan()
  FROM PUBLIC, anon, authenticated, service_role;
