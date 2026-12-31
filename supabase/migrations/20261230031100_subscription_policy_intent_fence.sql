-- J201 FR-015: both immutable draft stores share one intent namespace.
-- The lock serializes inserts; the volatile trigger's following query must
-- see the preceding commit, not an older transaction-wide snapshot.
CREATE FUNCTION public.fence_subscription_policy_intent() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
      RAISE EXCEPTION 'policy drafts require read committed' USING ERRCODE = '40001';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('subscription-policy:' || NEW.intent_id::text, 0));
  END IF;
  -- Also fence publication of either half of a pre-migration collision.
  IF (TG_TABLE_NAME = 'subscription_policy_drafts' AND EXISTS (
        SELECT 1 FROM public.platform_default_subscription_policy_drafts WHERE intent_id = NEW.intent_id
      )) OR (TG_TABLE_NAME = 'platform_default_subscription_policy_drafts' AND EXISTS (
        SELECT 1 FROM public.subscription_policy_drafts WHERE intent_id = NEW.intent_id
      )) THEN
    RAISE unique_violation USING MESSAGE = 'LIFECYCLE.INTENT.CONFLICT',
      CONSTRAINT = 'subscription_policy_drafts_intent_key', DETAIL = 'Key (intent_id) already exists.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fence_subscription_policy_intent() FROM PUBLIC;
CREATE TRIGGER fence_policy_intent BEFORE INSERT OR UPDATE ON public.subscription_policy_drafts
FOR EACH ROW EXECUTE FUNCTION public.fence_subscription_policy_intent();
CREATE TRIGGER fence_policy_intent BEFORE INSERT OR UPDATE ON public.platform_default_subscription_policy_drafts
FOR EACH ROW EXECUTE FUNCTION public.fence_subscription_policy_intent();
