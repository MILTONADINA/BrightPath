-- Feature 93 H-1..H-7 (PROVISIONAL), INV-MONEY-271 and INV-TENANCY-030: the only
-- two exits of a held platform payment. One platform operator drafts, another
-- approves; the decision, its money effect and the audit row share one
-- transaction. Additive: one new table and functions, no existing row changes.
-- Scope: platform_payment_held_exits is TENANT transactional (tenant_id and
-- school_id come from the immutable quote); only platform operators reach it.
-- Forward recovery: the table is append-only and never dropped once a decision
-- is stored; a later migration replaces a function, and a wrong refusal leaves
-- the payment held.
BEGIN;
CREATE TABLE public.platform_payment_held_exits (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exit_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  payment_id uuid NOT NULL,
  kind text NOT NULL CONSTRAINT platform_payment_held_exit_kind
    CHECK (kind IN ('drafted','approved','returned')),
  exit text NOT NULL CONSTRAINT platform_payment_held_exit_exit
    CHECK (exit IN ('apply','return_owed')),
  invoice_id uuid,
  actor_id uuid NOT NULL,
  reason text,
  provider_return_ref text,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exit_id, kind),
  FOREIGN KEY (payment_id, tenant_id, school_id)
    REFERENCES public.platform_payment_quotes(payment_id, tenant_id, school_id) ON DELETE RESTRICT,
  CONSTRAINT platform_payment_held_exit_shape CHECK (
    (exit = 'apply') = (invoice_id IS NOT NULL)
    AND (kind = 'returned') = (provider_return_ref IS NOT NULL)
    AND (kind <> 'returned' OR exit = 'return_owed')
    AND (kind <> 'drafted' OR COALESCE(length(btrim(reason)), 0) BETWEEN 1 AND 1000)
    AND (provider_return_ref IS NULL OR length(btrim(provider_return_ref)) BETWEEN 1 AND 128)
  )
);
CREATE UNIQUE INDEX platform_payment_one_exit_decision
  ON public.platform_payment_held_exits(payment_id) WHERE kind = 'approved';
CREATE INDEX platform_payment_held_exit_scope
  ON public.platform_payment_held_exits(tenant_id, school_id, payment_id, seq);

CREATE TRIGGER platform_payment_held_exits_no_change BEFORE UPDATE OR DELETE ON public.platform_payment_held_exits
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_held_exits_no_truncate BEFORE TRUNCATE ON public.platform_payment_held_exits
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_payment_history_immutable();

-- What a payment may be given: 'apply' (either exit), 'return_only', or NULL
-- when it is not held. H-6.
CREATE FUNCTION public.platform_payment_exit_offer(
  p_tenant uuid, p_school uuid, p_payment uuid)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT CASE
    WHEN p.status = 'completed' THEN NULL
    WHEN NOT (f.paid OR f.unequal) THEN NULL
    WHEN NOT (f.contradicted OR (f.flagged AND NOT f.plain_paid) OR (f.released AND f.paid)
      OR p.status = 'refund_required') THEN NULL
    WHEN f.paid AND NOT f.contradicted AND NOT f.unequal AND p.amount * 100 = q.amount_minor
      THEN 'apply'
    ELSE 'return_only' END
  FROM public.platform_payment_quotes q
  JOIN public.subscription_payments p ON p.id = q.payment_id AND p.tenant_id = q.tenant_id
    AND q.tenant_id = p_tenant AND q.school_id = p_school
  CROSS JOIN LATERAL (
    SELECT
      COALESCE(bool_or(j.observation_status = 'paid' OR j.reported_status = 'paid'), false) AS paid,
      COALESCE(bool_or(j.observation_status = 'paid'), false) AS plain_paid,
      COALESCE(bool_or(j.kind = 'contradicted'), false) AS contradicted,
      COALESCE(bool_or(j.kind = 'released'), false) AS released,
      COALESCE(bool_or(j.mismatch IS NOT NULL OR j.mpesa_reason IS NOT NULL), false) AS flagged,
      COALESCE(bool_or(j.mismatch IN ('amount_mismatch','currency_mismatch')
        OR j.mpesa_reason IS NOT NULL), false) AS unequal
    FROM public.platform_payment_journal j
    WHERE j.tenant_id = p_tenant AND j.school_id = p_school AND j.payment_id = p_payment
  ) f
  WHERE q.payment_id = p_payment
$$;

-- One open invoice of the same tenant, currency and exact amount due. H-2.
CREATE FUNCTION public.platform_payment_exit_invoices(
  p_tenant uuid, p_school uuid, p_payment uuid)
RETURNS TABLE (tenant_id uuid, school_id uuid, invoice_id uuid, invoice_number text,
  outstanding_minor text)
LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT q.tenant_id, q.school_id, i.id, i.invoice_number::text, ((i.total_amount - c.paid) * 100)::numeric(64,0)::text
  FROM public.platform_payment_quotes q
  JOIN public.subscription_invoices i ON i.tenant_id = q.tenant_id AND i.currency = q.currency
    AND q.tenant_id = p_tenant AND q.school_id = p_school AND i.tenant_id = p_tenant
    AND i.status IN ('pending','partial','overdue')
    -- PROVISIONAL: a plan checkout invoice is paid only by settlement, which
    -- also activates the plan; a held payment for it can only be returned.
    AND NOT COALESCE(i.line_items @> '[{"checkout_kind":"plan_upgrade_v1"}]'::jsonb, false)
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(s.amount), 0) AS paid,
      COALESCE(bool_and(s.currency IS NOT DISTINCT FROM i.currency), true) AS one_currency
    FROM public.subscription_payments s
    WHERE s.tenant_id = p_tenant AND s.invoice_id = i.id AND s.status = 'completed'
  ) c
  WHERE q.payment_id = p_payment AND c.one_currency
    AND (i.total_amount - c.paid) * 100 = q.amount_minor
  ORDER BY i.due_date, i.id
  LIMIT 20
$$;

CREATE FUNCTION public.platform_payment_held_exit_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE draft public.platform_payment_held_exits; newest bigint;
BEGIN
  -- The finance writers' tenant lock: one decision per payment, in order.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NEW.kind <> 'returned' AND EXISTS (SELECT 1 FROM public.platform_payment_held_exits
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
      AND payment_id = NEW.payment_id AND kind = 'approved')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  IF NEW.kind = 'drafted' THEN
    IF NOT COALESCE(public.platform_payment_exit_offer(NEW.tenant_id, NEW.school_id, NEW.payment_id) = 'apply'
        OR (NEW.exit = 'return_owed'
          AND public.platform_payment_exit_offer(NEW.tenant_id, NEW.school_id, NEW.payment_id) = 'return_only'), false)
      OR (NEW.exit = 'apply' AND NOT EXISTS (
        SELECT 1 FROM public.platform_payment_exit_invoices(NEW.tenant_id, NEW.school_id, NEW.payment_id) i
        WHERE i.tenant_id = NEW.tenant_id AND i.school_id = NEW.school_id
          AND i.invoice_id = NEW.invoice_id))
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO draft FROM public.platform_payment_held_exits
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
      AND exit_id = NEW.exit_id AND kind = 'drafted' AND payment_id = NEW.payment_id;
  IF draft.seq IS NULL OR draft.exit <> NEW.exit OR draft.invoice_id IS DISTINCT FROM NEW.invoice_id
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  IF NEW.kind = 'approved' THEN
    SELECT max(seq) INTO newest FROM public.platform_payment_held_exits
      WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
        AND payment_id = NEW.payment_id AND kind = 'drafted';
    IF draft.actor_id = NEW.actor_id OR draft.seq <> newest
      OR NOT COALESCE(public.platform_payment_exit_offer(NEW.tenant_id, NEW.school_id, NEW.payment_id) = 'apply'
        OR (NEW.exit = 'return_owed'
          AND public.platform_payment_exit_offer(NEW.tenant_id, NEW.school_id, NEW.payment_id) = 'return_only'), false)
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.platform_payment_held_exits
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
      AND exit_id = NEW.exit_id AND kind = 'approved')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_held_exits_binding BEFORE INSERT ON public.platform_payment_held_exits
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_held_exit_guard();

CREATE FUNCTION public.platform_payment_exit_draft(
  p_tenant uuid, p_school uuid, p_payment uuid, p_exit text, p_invoice uuid, p_reason text, p_actor uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE q public.platform_payment_quotes; new_exit uuid := gen_random_uuid();
BEGIN
  SELECT * INTO q FROM public.platform_payment_quotes
    WHERE tenant_id = p_tenant AND school_id = p_school AND payment_id = p_payment;
  IF q.payment_id IS NULL THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_NOT_FOUND'; END IF;
  INSERT INTO public.platform_payment_held_exits
    (exit_id, tenant_id, school_id, payment_id, kind, exit, invoice_id, actor_id, reason)
  VALUES (new_exit, q.tenant_id, q.school_id, p_payment, 'drafted', p_exit, p_invoice, p_actor, btrim(p_reason));
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
  VALUES (q.tenant_id, p_actor, 'platform.payment.held_exit.draft', 'platform_payment', p_payment,
    jsonb_build_object('exit_id', new_exit, 'exit', p_exit, 'invoice_id', p_invoice, 'reason', btrim(p_reason)), 'success');
  RETURN new_exit;
END $$;

-- H-7: the money effect of the approval.
CREATE FUNCTION public.platform_payment_exit_approve(
  p_tenant uuid, p_school uuid, p_exit uuid, p_actor uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE draft public.platform_payment_held_exits; held public.subscription_payments;
BEGIN
  SELECT * INTO draft FROM public.platform_payment_held_exits
    WHERE tenant_id = p_tenant AND school_id = p_school AND exit_id = p_exit AND kind = 'drafted';
  IF draft.seq IS NULL THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_NOT_FOUND'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || p_tenant::text, 0));
  SELECT * INTO held FROM public.subscription_payments
    WHERE tenant_id = p_tenant AND id = draft.payment_id FOR UPDATE;
  IF draft.exit = 'apply' THEN
    PERFORM 1 FROM public.subscription_invoices
      WHERE tenant_id = p_tenant AND id = draft.invoice_id FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM public.platform_payment_exit_invoices(p_tenant, p_school, draft.payment_id) i
      WHERE i.tenant_id = p_tenant AND i.school_id = p_school
        AND i.invoice_id = draft.invoice_id)
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  END IF;
  INSERT INTO public.platform_payment_held_exits
    (exit_id, tenant_id, school_id, payment_id, kind, exit, invoice_id, actor_id, reason)
  VALUES (p_exit, draft.tenant_id, draft.school_id, draft.payment_id, 'approved',
    draft.exit, draft.invoice_id, p_actor, draft.reason);
  IF draft.exit = 'apply' THEN
    UPDATE public.subscription_payments SET status = 'failed', processed_at = now(), updated_at = now()
      WHERE tenant_id = p_tenant AND id = draft.payment_id AND status IN ('pending','refund_required');
    INSERT INTO public.subscription_payments
      (tenant_id, invoice_id, amount, currency, payment_method, payment_reference, status, processed_at, created_at)
    VALUES (draft.tenant_id, draft.invoice_id, held.amount, held.currency, held.payment_method,
      'platform-held-exit:' || p_exit::text, 'completed', now(), now());
    UPDATE public.subscription_invoices SET status = 'paid', paid_at = now(), updated_at = now()
      WHERE tenant_id = p_tenant AND id = draft.invoice_id;
  ELSE
    UPDATE public.subscription_payments SET status = 'refund_required', processed_at = now(), updated_at = now()
      WHERE tenant_id = p_tenant AND id = draft.payment_id AND status = 'pending';
  END IF;
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
  VALUES (draft.tenant_id, p_actor, 'platform.payment.held_exit.approve', 'platform_payment', draft.payment_id,
    jsonb_build_object('exit_id', p_exit, 'exit', draft.exit, 'invoice_id', draft.invoice_id,
      'drafted_by', draft.actor_id, 'reason', draft.reason), 'success');
  RETURN draft.tenant_id;
END $$;

CREATE FUNCTION public.platform_payment_exit_return(
  p_tenant uuid, p_school uuid, p_exit uuid, p_ref text, p_actor uuid)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE decision public.platform_payment_held_exits;
BEGIN
  SELECT * INTO decision FROM public.platform_payment_held_exits
    WHERE tenant_id = p_tenant AND school_id = p_school AND exit_id = p_exit AND kind = 'approved';
  IF decision.seq IS NULL OR decision.exit <> 'return_owed'
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || p_tenant::text, 0));
  IF EXISTS (SELECT 1 FROM public.platform_payment_held_exits
    WHERE tenant_id = p_tenant AND school_id = p_school AND exit_id = p_exit AND kind = 'returned')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXIT_REFUSED'; END IF;
  INSERT INTO public.platform_payment_held_exits
    (exit_id, tenant_id, school_id, payment_id, kind, exit, actor_id, provider_return_ref)
  VALUES (p_exit, decision.tenant_id, decision.school_id, decision.payment_id, 'returned',
    'return_owed', p_actor, btrim(p_ref));
  INSERT INTO public.audit_logs(tenant_id, user_id, action, resource_type, resource_id, changes, status)
  VALUES (decision.tenant_id, p_actor, 'platform.payment.held_exit.return', 'platform_payment', decision.payment_id,
    jsonb_build_object('exit_id', p_exit, 'provider_return_ref', btrim(p_ref)), 'success');
END $$;

ALTER TABLE public.platform_payment_held_exits ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_payment_held_exits_service_read ON public.platform_payment_held_exits
  FOR SELECT TO service_role USING (true);
CREATE POLICY platform_payment_held_exits_service_append ON public.platform_payment_held_exits
  FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY platform_payment_held_exits_deny_client ON public.platform_payment_held_exits
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.platform_payment_held_exits FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_payment_held_exits TO service_role;
REVOKE ALL ON FUNCTION public.platform_payment_exit_offer(uuid, uuid, uuid),
  public.platform_payment_exit_invoices(uuid, uuid, uuid), public.platform_payment_held_exit_guard(),
  public.platform_payment_exit_draft(uuid, uuid, uuid, text, uuid, text, uuid),
  public.platform_payment_exit_approve(uuid, uuid, uuid, uuid),
  public.platform_payment_exit_return(uuid, uuid, uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_payment_exit_offer(uuid, uuid, uuid),
  public.platform_payment_exit_invoices(uuid, uuid, uuid),
  public.platform_payment_exit_draft(uuid, uuid, uuid, text, uuid, text, uuid),
  public.platform_payment_exit_approve(uuid, uuid, uuid, uuid),
  public.platform_payment_exit_return(uuid, uuid, uuid, text, uuid) TO service_role;
COMMENT ON TABLE public.platform_payment_held_exits IS 'TENANT transactional append-only draft, decision and return facts of a held platform payment';
COMMIT;
