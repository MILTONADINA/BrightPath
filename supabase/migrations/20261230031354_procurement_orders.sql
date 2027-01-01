-- FR-031.a. Legacy purchase_orders has a tenant-wide number, a two-place
-- total and an unrelated requisition FK. Preserve it as historical data.
CREATE TABLE public.procurement_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  request_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  supplier_name varchar(255) NOT NULL,
  number integer NOT NULL CHECK (number>0),
  currency char(3) NOT NULL,
  total numeric(20,4) NOT NULL CHECK (total>0 AND total<>'NaN'::numeric),
  issuer_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,organization_id,number),
  UNIQUE (tenant_id,organization_id,request_id),
  CONSTRAINT procurement_order_currency_key UNIQUE (tenant_id,organization_id,request_id,currency),
  CONSTRAINT ordered_request_key UNIQUE (tenant_id,organization_id,request_id,id),
  FOREIGN KEY (tenant_id,organization_id,supplier_id) REFERENCES public.suppliers(tenant_id,organization_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,request_id,currency)
    REFERENCES public.procurement_requests(tenant_id,organization_id,id,currency) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE public.procurement_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_order_backend ON public.procurement_orders
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_orders FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT ON public.procurement_orders TO service_role;

CREATE TABLE public.procurement_order_lines (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  request_id uuid NOT NULL,
  order_id uuid NOT NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 49),
  description varchar(160) NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 9999),
  amount numeric(14,4) NOT NULL CHECK (amount>0 AND amount<>'NaN'::numeric),
  PRIMARY KEY (tenant_id,organization_id,order_id,position),
  FOREIGN KEY (tenant_id,organization_id,request_id,order_id)
    REFERENCES public.procurement_orders(tenant_id,organization_id,request_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE public.procurement_order_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_order_lines_backend ON public.procurement_order_lines
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_order_lines FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT ON public.procurement_order_lines TO service_role;

-- Replace only the old blanket actor restrictions. A requester may issue or
-- withdraw, and an approver may confirm another person's cancellation.
DO $$
DECLARE actor_unique text; actor_check text;
BEGIN
  SELECT conname INTO STRICT actor_unique FROM pg_constraint
    WHERE conrelid='public.procurement_decisions'::regclass AND contype='u'
      AND pg_get_constraintdef(oid)='UNIQUE (tenant_id, organization_id, request_id, actor_id)';
  SELECT conname INTO STRICT actor_check FROM pg_constraint
    WHERE conrelid='public.procurement_decisions'::regclass AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%actor_id <> requester_id%';
  EXECUTE format('ALTER TABLE public.procurement_decisions DROP CONSTRAINT %I, DROP CONSTRAINT %I',actor_unique,actor_check);
END $$;
ALTER TABLE public.procurement_decisions
  DROP CONSTRAINT procurement_decisions_action_check,
  ALTER COLUMN action TYPE varchar(16),
  ADD COLUMN order_id uuid,
  ADD CONSTRAINT procurement_order_decision_fk FOREIGN KEY (tenant_id,organization_id,request_id,order_id)
    REFERENCES public.procurement_orders(tenant_id,organization_id,request_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CHECK (action IN ('APPROVE','REJECT','WITHDRAW','ISSUE','RECEIVE','CANCEL_REQUEST','CANCEL')),
  ADD CHECK (action NOT IN ('APPROVE','REJECT','RECEIVE','CANCEL') OR actor_id<>requester_id),
  ADD CHECK (action<>'WITHDRAW' OR actor_id=requester_id),
  ADD CHECK ((action IN ('ISSUE','RECEIVE','CANCEL_REQUEST','CANCEL'))=(order_id IS NOT NULL)) NOT VALID;
CREATE UNIQUE INDEX procurement_one_decision ON public.procurement_decisions(tenant_id,organization_id,request_id)
  WHERE action IN ('APPROVE','REJECT','WITHDRAW');
CREATE UNIQUE INDEX procurement_one_outcome ON public.procurement_decisions(tenant_id,organization_id,request_id)
  WHERE action IN ('RECEIVE','CANCEL_REQUEST');

CREATE FUNCTION public.procurement_stage_check() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE approver uuid; issuer uuid; proposer uuid; last_number integer;
BEGIN
  -- Serializes statement snapshots across line insertion, approval and issue.
  PERFORM pg_advisory_xact_lock(hashtextextended('procurement:' || NEW.organization_id::text,0));
  IF TG_TABLE_NAME='procurement_lines' THEN
    IF EXISTS (SELECT FROM public.procurement_decisions d WHERE d.tenant_id=NEW.tenant_id
      AND d.organization_id=NEW.organization_id AND d.request_id=NEW.request_id)
      OR NOT EXISTS (SELECT FROM public.suppliers s WHERE s.tenant_id=NEW.tenant_id
        AND s.organization_id=NEW.organization_id AND s.id=NEW.supplier_id AND s.name=NEW.supplier_name
        AND s.is_active AND s.approved_revision IS NOT NULL AND s.ended_at IS NULL)
    THEN RAISE EXCEPTION 'sealed request or unavailable supplier'; END IF;
    RETURN NEW;
  END IF;
  SELECT d.actor_id INTO approver FROM public.procurement_decisions d WHERE d.tenant_id=NEW.tenant_id
    AND d.organization_id=NEW.organization_id AND d.request_id=NEW.request_id AND d.action='APPROVE';
  IF TG_TABLE_NAME='procurement_orders' THEN
    SELECT coalesce(max(o.number),0) INTO last_number FROM public.procurement_orders o
      WHERE o.tenant_id=NEW.tenant_id AND o.organization_id=NEW.organization_id;
    IF approver IS NULL OR approver=NEW.issuer_id OR NEW.number<>last_number+1 OR NOT EXISTS (
      SELECT FROM public.procurement_lines l WHERE l.tenant_id=NEW.tenant_id AND l.organization_id=NEW.organization_id
        AND l.request_id=NEW.request_id HAVING sum(l.amount*l.quantity)=NEW.total
        AND bool_and(l.supplier_id=NEW.supplier_id AND l.supplier_name=NEW.supplier_name)
    ) OR EXISTS (SELECT FROM public.procurement_decisions d WHERE d.tenant_id=NEW.tenant_id AND d.organization_id=NEW.organization_id
      AND d.request_id=NEW.request_id AND d.action<>'APPROVE') THEN RAISE EXCEPTION 'invalid purchase order'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.order_id IS NOT NULL THEN
    SELECT o.issuer_id INTO STRICT issuer FROM public.procurement_orders o WHERE o.tenant_id=NEW.tenant_id
      AND o.organization_id=NEW.organization_id AND o.request_id=NEW.request_id AND o.id=NEW.order_id;
    IF approver IS NULL OR (NEW.action='ISSUE' AND issuer<>NEW.actor_id)
      OR (NEW.action='RECEIVE' AND NEW.actor_id IN (approver,issuer))
      OR (NEW.action<>'ISSUE' AND NOT EXISTS (SELECT FROM public.procurement_decisions d
        WHERE d.tenant_id=NEW.tenant_id AND d.organization_id=NEW.organization_id AND d.order_id=NEW.order_id AND d.action='ISSUE'))
    THEN RAISE EXCEPTION 'invalid order decision'; END IF;
    IF NEW.action='CANCEL' THEN
      SELECT d.actor_id INTO STRICT proposer FROM public.procurement_decisions d WHERE d.tenant_id=NEW.tenant_id
        AND d.organization_id=NEW.organization_id AND d.order_id=NEW.order_id AND d.action='CANCEL_REQUEST';
      IF NEW.actor_id IN (proposer,issuer) THEN RAISE EXCEPTION 'independent cancellation required'; END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER seal_request BEFORE INSERT ON public.procurement_lines FOR EACH ROW EXECUTE FUNCTION public.procurement_stage_check();
CREATE TRIGGER decision_check BEFORE INSERT ON public.procurement_decisions FOR EACH ROW EXECUTE FUNCTION public.procurement_stage_check();
CREATE TRIGGER order_check BEFORE INSERT ON public.procurement_orders FOR EACH ROW EXECUTE FUNCTION public.procurement_stage_check();

-- Copy from the sealed version inside the order insert. No standalone line
-- inserts: every copied position is unique and must match the original.
CREATE FUNCTION public.procurement_copy_lines() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME='procurement_orders' THEN
    INSERT INTO public.procurement_order_lines(tenant_id,organization_id,request_id,order_id,position,description,quantity,amount)
      SELECT l.tenant_id,l.organization_id,l.request_id,NEW.id,l.position,l.description,l.quantity,l.amount
      FROM public.procurement_lines l WHERE l.tenant_id=NEW.tenant_id AND l.organization_id=NEW.organization_id AND l.request_id=NEW.request_id;
  ELSIF NOT EXISTS (SELECT FROM public.procurement_lines l WHERE l.tenant_id=NEW.tenant_id AND l.organization_id=NEW.organization_id
    AND l.request_id=NEW.request_id AND l.position=NEW.position AND l.description=NEW.description
    AND l.quantity=NEW.quantity AND l.amount=NEW.amount) THEN RAISE EXCEPTION 'invalid order line'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER order_lines AFTER INSERT ON public.procurement_orders FOR EACH ROW EXECUTE FUNCTION public.procurement_copy_lines();
CREATE TRIGGER copied_line BEFORE INSERT ON public.procurement_order_lines FOR EACH ROW EXECUTE FUNCTION public.procurement_copy_lines();
REVOKE ALL ON FUNCTION public.procurement_stage_check(), public.procurement_copy_lines() FROM PUBLIC,anon,authenticated;
