-- INV-MONEY-043 / INV-CONC-001: aid, legacy paid and ledger reservations share
-- ONE obligation. Keep the existing settlement checks and append-only guards.
-- Roll forward only: removing these triggers reopens cross-writer over-crediting.
BEGIN;

CREATE INDEX idx_aid_credits_obligation_headroom
  ON public.aid_credits (tenant_id, obligation_id, organization_id);

CREATE FUNCTION public.finance_assert_obligation_headroom(p_tenant uuid, p_invoice uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice record;
  v_used numeric;
  v_aid numeric := 0;
  v_row record;
  v_exponent integer;
BEGIN
  SELECT i.total_amount, COALESCE(i.amount_paid, 0) AS paid, i.currency,
         s.organization_id
    INTO v_invoice
    FROM public.invoices i
    JOIN public.students s ON s.id = i.student_id AND s.tenant_id = i.tenant_id
   WHERE i.id = p_invoice AND i.tenant_id = p_tenant
   FOR UPDATE OF i;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'obligation scope unavailable' USING ERRCODE = '23514';
  END IF;

  -- Exact NUMERIC throughout: a three-decimal aid fact must not be rounded to
  -- the two-decimal invoice column scale. No floating-point or default exponent.
  FOR v_row IN
    SELECT currency, organization_id, sum(amount_minor)::numeric AS minor
      FROM public.aid_credits
     WHERE tenant_id = p_tenant AND obligation_id = p_invoice
     GROUP BY currency, organization_id
  LOOP
    IF v_row.currency IS DISTINCT FROM v_invoice.currency
       OR v_row.organization_id IS DISTINCT FROM v_invoice.organization_id THEN
      RAISE EXCEPTION 'aid differs from the obligation scope or currency' USING ERRCODE = '23514';
    END IF;
    -- Mirrors ISO_4217_MINOR_EXPONENT in finance-adjustments-money.helper.ts.
    v_exponent := CASE
      WHEN v_row.currency IN ('BIF','DJF','GNF','KMF','RWF','UGX','XAF','XOF') THEN 0
      WHEN v_row.currency IN ('LYD','TND') THEN 3
      WHEN v_row.currency IN (
        'AOA','BWP','CDF','CVE','DZD','EGP','ERN','ETB','EUR','GBP','GHS','GMD',
        'KES','LRD','LSL','MAD','MGA','MRU','MUR','MWK','MZN','NAD','NGN','SCR',
        'SDG','SLE','SOS','SSP','STN','SZL','TZS','USD','ZAR','ZMW','ZWG'
      ) THEN 2
      ELSE NULL END;
    IF v_exponent IS NULL THEN
      RAISE EXCEPTION 'aid currency has no approved minor-unit exponent' USING ERRCODE = '23514';
    END IF;
    v_aid := v_aid + v_row.minor / power(10::numeric, v_exponent);
  END LOOP;

  SELECT v_invoice.paid + v_aid
    + COALESCE((SELECT sum(CASE WHEN a.kind = 'allocate' THEN a.amount ELSE -a.amount END)
        FROM public.ledger_allocations a
       WHERE a.tenant_id = p_tenant AND a.organization_id = v_invoice.organization_id
         AND a.obligation_id = p_invoice), 0)
    + COALESCE((SELECT sum(j.amount) FROM public.ledger_adjustments j
       WHERE j.tenant_id = p_tenant AND j.organization_id = v_invoice.organization_id
         AND j.obligation_id = p_invoice AND j.kind IN ('credit', 'waiver')
         AND j.status IN ('requested', 'applied')), 0)
    + COALESCE((SELECT sum(w.amount) FROM public.finance_waivers w
       WHERE w.tenant_id = p_tenant AND w.organization_id = v_invoice.organization_id
         AND w.invoice_id = p_invoice AND w.status IN ('requested', 'applied')), 0)
    INTO v_used;
  IF v_used > v_invoice.total_amount THEN
    RAISE EXCEPTION 'obligation headroom exceeded' USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE FUNCTION public.finance_serialize_obligation_writer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice uuid;
BEGIN
  IF TG_TABLE_NAME = 'finance_waivers' THEN
    v_invoice := NEW.invoice_id;
  ELSE
    v_invoice := NEW.obligation_id;
  END IF;
  IF v_invoice IS NOT NULL THEN
    -- Every child writer contends with ordinary invoice UPDATEs, even if its
    -- caller never takes the Nest tenant advisory lock. A no-value-change UPDATE
    -- also creates an MVCC fence: REPEATABLE READ/SERIALIZABLE stale snapshots
    -- must fail with 40001 instead of missing a concurrently committed aid row.
    -- Invoice total, paid and balance values are not changed by aid.
    UPDATE public.invoices SET amount_paid = amount_paid
     WHERE id = v_invoice AND tenant_id = NEW.tenant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'obligation scope unavailable' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.finance_assert_touched_obligation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice uuid;
BEGIN
  IF TG_TABLE_NAME = 'invoices' THEN
    v_invoice := NEW.id;
  ELSIF TG_TABLE_NAME = 'finance_waivers' THEN
    v_invoice := NEW.invoice_id;
  ELSE
    v_invoice := NEW.obligation_id;
  END IF;
  IF v_invoice IS NOT NULL THEN
    PERFORM public.finance_assert_obligation_headroom(NEW.tenant_id, v_invoice);
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER aid_credits_serialize_obligation
  BEFORE INSERT ON public.aid_credits
  FOR EACH ROW EXECUTE FUNCTION public.finance_serialize_obligation_writer();
CREATE TRIGGER ledger_allocations_serialize_obligation
  BEFORE INSERT ON public.ledger_allocations
  FOR EACH ROW EXECUTE FUNCTION public.finance_serialize_obligation_writer();
CREATE TRIGGER ledger_adjustments_serialize_obligation
  BEFORE INSERT OR UPDATE ON public.ledger_adjustments
  FOR EACH ROW EXECUTE FUNCTION public.finance_serialize_obligation_writer();
CREATE TRIGGER finance_waivers_serialize_obligation
  BEFORE INSERT OR UPDATE ON public.finance_waivers
  FOR EACH ROW EXECUTE FUNCTION public.finance_serialize_obligation_writer();

-- Deferred checks retain atomic reversal/unwind and reservation transitions.
-- The serialization above is immediate and lasts until commit/rollback.
CREATE CONSTRAINT TRIGGER aid_credits_obligation_headroom
  AFTER INSERT ON public.aid_credits DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.finance_assert_touched_obligation();
CREATE CONSTRAINT TRIGGER ledger_allocations_obligation_headroom
  AFTER INSERT ON public.ledger_allocations DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.finance_assert_touched_obligation();
CREATE CONSTRAINT TRIGGER ledger_adjustments_obligation_headroom
  AFTER INSERT OR UPDATE ON public.ledger_adjustments DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.finance_assert_touched_obligation();
CREATE CONSTRAINT TRIGGER finance_waivers_obligation_headroom
  AFTER INSERT OR UPDATE ON public.finance_waivers DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.finance_assert_touched_obligation();
CREATE CONSTRAINT TRIGGER invoices_obligation_headroom
  AFTER INSERT OR UPDATE ON public.invoices DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.finance_assert_touched_obligation();

REVOKE ALL ON FUNCTION public.finance_assert_obligation_headroom(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finance_serialize_obligation_writer() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finance_assert_touched_obligation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finance_assert_obligation_headroom(uuid, uuid) TO service_role;
COMMIT;
