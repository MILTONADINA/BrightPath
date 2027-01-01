-- FR-031.a. The existing supplier is the approved projection. No historic
-- supplier gains purchasing authority by being marked active in the old UI.
ALTER TABLE public.suppliers
  ADD COLUMN revision integer,
  ADD COLUMN approved_revision integer,
  ADD COLUMN pending_tax_id varchar(100),
  ADD COLUMN ended_at timestamptz,
  ADD UNIQUE (tenant_id,organization_id,id),
  ADD FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT NOT VALID,
  ADD CHECK (revision IS NULL OR (organization_id IS NOT NULL AND revision > 0 AND
    (is_active IS FALSE OR (approved_revision IS NOT NULL AND ended_at IS NULL)) AND
    (approved_revision IS NULL OR approved_revision BETWEEN 1 AND revision)));
CREATE UNIQUE INDEX procurement_tax_current ON public.suppliers(tenant_id,organization_id,upper(trim(tax_id)))
  WHERE revision IS NOT NULL AND ended_at IS NULL AND trim(tax_id) <> '';
CREATE UNIQUE INDEX procurement_tax_pending ON public.suppliers(tenant_id,organization_id,upper(trim(pending_tax_id)))
  WHERE ended_at IS NULL AND pending_tax_id IS NOT NULL;
REVOKE ALL ON public.suppliers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.suppliers TO service_role;

-- The two unique indexes cover same-column races; serialize a proposed value
-- against the other column too. An ended projection is never reopened.
CREATE FUNCTION public.procurement_reserve_tax() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'supplier ended';
  END IF;
  IF NEW.ended_at IS NOT NULL OR NEW.organization_id IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('supplier:' || NEW.organization_id::text, 0));
  IF EXISTS (SELECT FROM public.suppliers s WHERE s.tenant_id=NEW.tenant_id
    AND s.organization_id=NEW.organization_id AND s.id<>NEW.id AND s.ended_at IS NULL
    AND ARRAY[nullif(upper(trim(s.tax_id)),''),upper(trim(s.pending_tax_id))] &&
        ARRAY[nullif(upper(trim(NEW.tax_id)),''),upper(trim(NEW.pending_tax_id))]) THEN
    RAISE EXCEPTION 'duplicate supplier tax id' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reserve_tax BEFORE INSERT OR UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.procurement_reserve_tax();

CREATE TABLE public.procurement_supplier_events (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision>0),
  action varchar(10) NOT NULL CHECK (action IN ('CREATE','CORRECT','APPROVE','END')),
  name varchar(255), tax_id varchar(100), payment_terms varchar(100),
  reason varchar(500) NOT NULL CHECK (trim(reason)<>''),
  actor_id uuid NOT NULL, intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,organization_id,supplier_id,revision),
  CONSTRAINT supplier_event_intent_key UNIQUE (tenant_id,organization_id,intent_id),
  FOREIGN KEY (tenant_id,organization_id,supplier_id) REFERENCES public.suppliers(tenant_id,organization_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CHECK ((action='CREATE')=(revision=1)),
  CHECK ((action IN ('CREATE','CORRECT'))=(name IS NOT NULL))
);
ALTER TABLE public.procurement_supplier_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_supplier_backend ON public.procurement_supplier_events
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_supplier_events FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT ON public.procurement_supplier_events TO service_role;

-- New published versions authorize purchases only. Do not create or change a
-- ledger adjustment threshold as a side effect of choosing a currency.
CREATE TABLE public.procurement_currencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  proposal_id uuid,
  reason varchar(500) NOT NULL CHECK (trim(reason)<>''),
  actor_id uuid NOT NULL, intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,organization_id,id,currency),
  UNIQUE (tenant_id,organization_id,intent_id),
  UNIQUE (tenant_id,organization_id,proposal_id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (tenant_id,organization_id,proposal_id,currency)
    REFERENCES public.procurement_currencies(tenant_id,organization_id,id,currency)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE public.procurement_currencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_currency_backend ON public.procurement_currencies
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_currencies FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT ON public.procurement_currencies TO service_role;

CREATE FUNCTION public.procurement_publication() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME='procurement_currencies' THEN
    IF NEW.proposal_id IS NOT NULL AND NOT EXISTS (
      SELECT FROM public.procurement_currencies p WHERE p.id=NEW.proposal_id AND p.proposal_id IS NULL
      AND p.tenant_id=NEW.tenant_id AND p.organization_id=NEW.organization_id AND p.actor_id<>NEW.actor_id
    ) THEN RAISE EXCEPTION 'independent publication required'; END IF;
  ELSIF NEW.action='APPROVE' AND NOT EXISTS (
    SELECT FROM public.procurement_supplier_events e WHERE e.tenant_id=NEW.tenant_id
      AND e.organization_id=NEW.organization_id AND e.supplier_id=NEW.supplier_id
      AND e.revision=NEW.revision-1 AND e.action IN ('CREATE','CORRECT') AND e.actor_id<>NEW.actor_id
  ) THEN RAISE EXCEPTION 'independent supplier approval required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER publication_check BEFORE INSERT ON public.procurement_currencies
  FOR EACH ROW EXECUTE FUNCTION public.procurement_publication();
CREATE TRIGGER supplier_approval_check BEFORE INSERT ON public.procurement_supplier_events
  FOR EACH ROW EXECUTE FUNCTION public.procurement_publication();

ALTER TABLE public.finance_approval_policies ADD CONSTRAINT finance_purchase_currency_key
  UNIQUE (tenant_id, organization_id, id, currency);
ALTER TABLE public.procurement_requests
  ALTER COLUMN policy_id DROP NOT NULL,
  ADD COLUMN purchasing_policy_id uuid,
  ADD CHECK (num_nonnulls(policy_id,purchasing_policy_id)=1),
  ADD FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD FOREIGN KEY (tenant_id,organization_id,policy_id,currency)
    REFERENCES public.finance_approval_policies(tenant_id,organization_id,id,currency)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD FOREIGN KEY (tenant_id,organization_id,purchasing_policy_id,currency)
    REFERENCES public.procurement_currencies(tenant_id,organization_id,id,currency)
    ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE public.procurement_lines ADD FOREIGN KEY (tenant_id,organization_id,supplier_id)
  REFERENCES public.suppliers(tenant_id,organization_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE FUNCTION public.procurement_policy_check() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.purchasing_policy_id IS NOT NULL AND NOT EXISTS (
    SELECT FROM public.procurement_currencies c WHERE c.tenant_id=NEW.tenant_id AND c.organization_id=NEW.organization_id
    AND c.id=NEW.purchasing_policy_id AND c.proposal_id IS NOT NULL
  ) THEN RAISE EXCEPTION 'unpublished currency'; END IF;
  IF NEW.policy_id IS NOT NULL AND NOT EXISTS (
    SELECT FROM public.finance_approval_policies p JOIN public.finance_approval_policy_approvals a
      ON a.policy_id=p.id AND a.tenant_id=p.tenant_id AND a.organization_id=p.organization_id
    WHERE p.tenant_id=NEW.tenant_id AND p.organization_id=NEW.organization_id AND p.id=NEW.policy_id AND p.effective_from<=now()
  ) THEN RAISE EXCEPTION 'unpublished policy'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER policy_check BEFORE INSERT ON public.procurement_requests
  FOR EACH ROW EXECUTE FUNCTION public.procurement_policy_check();
REVOKE ALL ON FUNCTION public.procurement_policy_check(), public.procurement_publication(), public.procurement_reserve_tax() FROM PUBLIC,anon,authenticated;
