-- Feature 58 (BPB-ASSET-STOCK-JOURNEYS): staged acquisition, single-reservation
-- handover, maintenance acceptance, disposal chain, advisories, class
-- activation inputs and typed offline scan intents.
--
-- Every table carries tenant_id + school-leaf organization_id with same-scope
-- foreign keys, RLS enabled and a deny-direct policy: the backend (service_role)
-- is the only writer and predicates tenant + school explicitly. Money is
-- numeric(18,4) + char(3); quantities numeric(18,6) + unit.

-- Shared custody/condition versions on assets (Feature 59 declares the same
-- custody_version column; IF NOT EXISTS keeps both migrations replayable).
ALTER TABLE public.assets ADD COLUMN IF NOT EXISTS custody_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.assets ADD COLUMN IF NOT EXISTS condition_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.assets ADD COLUMN IF NOT EXISTS purchase_currency char(3);
ALTER TABLE public.assets DROP CONSTRAINT IF EXISTS assets_purchase_currency_iso;
ALTER TABLE public.assets ADD CONSTRAINT assets_purchase_currency_iso
  CHECK (purchase_currency IS NULL OR purchase_currency ~ '^[A-Z]{3}$');
CREATE UNIQUE INDEX IF NOT EXISTS assets_id_tenant_org_key
  ON public.assets (id, tenant_id, organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS organizations_id_tenant_key
  ON public.organizations (id, tenant_id);

-- ---------------------------------------------------------------- acquisition
CREATE TABLE public.purchase_commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  requisition_id uuid NOT NULL REFERENCES public.purchase_requisitions(id) ON DELETE RESTRICT,
  line_ref varchar(100) NOT NULL,
  order_ref varchar(100) NOT NULL,
  quantity numeric(18,6) NOT NULL CHECK (quantity > 0),
  unit varchar(20) NOT NULL,
  amount numeric(18,4) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  approved_by uuid NOT NULL,
  recorded_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT purchase_commitments_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT purchase_commitments_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT purchase_commitments_line_key UNIQUE (tenant_id, organization_id, requisition_id, line_ref),
  CONSTRAINT purchase_commitments_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX purchase_commitments_scope_idx ON public.purchase_commitments (tenant_id, organization_id);

CREATE TABLE public.asset_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  commitment_id uuid NOT NULL,
  delivery_ref varchar(100) NOT NULL,
  order_ref varchar(100) NOT NULL,
  inspected_by uuid NOT NULL,
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  received_at timestamptz(6) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_receipts_commitment_fk FOREIGN KEY (commitment_id, tenant_id, organization_id)
    REFERENCES public.purchase_commitments (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_receipts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_receipts_delivery_key UNIQUE (tenant_id, commitment_id, delivery_ref),
  CONSTRAINT asset_receipts_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX asset_receipts_scope_idx ON public.asset_receipts (tenant_id, organization_id);

CREATE TABLE public.asset_receipt_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  receipt_id uuid NOT NULL,
  line_kind varchar(20) NOT NULL CHECK (line_kind IN ('ACCEPTED', 'REFUSED', 'ACCEPTED_EXCESS')),
  quantity numeric(18,6) NOT NULL CHECK (quantity > 0),
  unit varchar(20) NOT NULL,
  reason varchar(500),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_receipt_lines_receipt_fk FOREIGN KEY (receipt_id, tenant_id, organization_id)
    REFERENCES public.asset_receipts (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_receipt_lines_excess_reason CHECK (line_kind <> 'ACCEPTED_EXCESS' OR reason IS NOT NULL)
);
CREATE INDEX asset_receipt_lines_receipt_idx ON public.asset_receipt_lines (tenant_id, organization_id, receipt_id);

-- --------------------------------------------------------- assignment/handover
CREATE TABLE public.asset_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  base_custody_version integer NOT NULL CHECK (base_custody_version >= 1),
  recipient_id uuid NOT NULL,
  state varchar(20) NOT NULL CHECK (state IN ('RESERVED', 'HANDED_OVER', 'ACKNOWLEDGED', 'RELEASED', 'EXPIRED')),
  state_version integer NOT NULL DEFAULT 1,
  reserved_by uuid NOT NULL,
  approved_by uuid,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_reservations_asset_fk FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_reservations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_reservations_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
-- Exactly one active reservation per asset (FR-003; SC-003).
CREATE UNIQUE INDEX asset_reservations_single_active
  ON public.asset_reservations (asset_id)
  WHERE state IN ('RESERVED', 'HANDED_OVER', 'ACKNOWLEDGED');
CREATE INDEX asset_reservations_scope_idx ON public.asset_reservations (tenant_id, organization_id, asset_id);

CREATE TABLE public.asset_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  handover_id uuid NOT NULL,
  reservation_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  state varchar(30) NOT NULL CHECK (state IN ('AWAITING_ACK', 'ACKNOWLEDGED', 'EXPIRED', 'CONFLICT')),
  expires_at timestamptz(6) NOT NULL,
  created_by uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_handovers_reservation_fk FOREIGN KEY (reservation_id, tenant_id, organization_id)
    REFERENCES public.asset_reservations (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_handovers_handover_key UNIQUE (tenant_id, handover_id),
  CONSTRAINT asset_handovers_reservation_key UNIQUE (tenant_id, reservation_id),
  CONSTRAINT asset_handovers_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX asset_handovers_scope_idx ON public.asset_handovers (tenant_id, organization_id, asset_id);

CREATE TABLE public.asset_handover_acks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  handover_id uuid NOT NULL,
  acknowledged_by uuid NOT NULL,
  custody_version integer NOT NULL,
  intent_id uuid NOT NULL,
  acknowledged_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_handover_acks_handover_fk FOREIGN KEY (handover_id, tenant_id, organization_id)
    REFERENCES public.asset_handovers (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_handover_acks_handover_key UNIQUE (tenant_id, handover_id)
);

CREATE TABLE public.asset_assignment_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('REVOKE', 'LOST', 'RETURN', 'REASSIGN')),
  outcome varchar(20) NOT NULL CHECK (outcome IN ('APPLIED', 'PENDING', 'CONFLICT')),
  base_custody_version integer NOT NULL,
  from_holder_id uuid,
  to_holder_id uuid,
  reason varchar(500) NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_assignment_transitions_asset_fk FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_assignment_transitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_assignment_transitions_reassign_holder CHECK (kind <> 'REASSIGN' OR to_holder_id IS NOT NULL)
);
CREATE INDEX asset_assignment_transitions_scope_idx ON public.asset_assignment_transitions (tenant_id, organization_id, asset_id);

-- ------------------------------------------------------------------ maintenance
CREATE TABLE public.maintenance_faults (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  risk varchar(20) NOT NULL CHECK (risk IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  description varchar(2000) NOT NULL,
  reported_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_faults_asset_fk FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT maintenance_faults_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT maintenance_faults_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX maintenance_faults_scope_idx ON public.maintenance_faults (tenant_id, organization_id, asset_id);

CREATE TABLE public.maintenance_work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  fault_id uuid NOT NULL,
  issued_by uuid NOT NULL,
  performer_id uuid NOT NULL,
  parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  cost_amount numeric(18,4) NOT NULL CHECK (cost_amount >= 0),
  cost_currency char(3) NOT NULL CHECK (cost_currency ~ '^[A-Z]{3}$'),
  evidence_ref varchar(200) NOT NULL,
  resolution varchar(2000),
  state varchar(20) NOT NULL CHECK (state IN ('ISSUED', 'ACCEPTED')),
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_work_orders_fault_fk FOREIGN KEY (fault_id, tenant_id, organization_id)
    REFERENCES public.maintenance_faults (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT maintenance_work_orders_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT maintenance_work_orders_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX maintenance_work_orders_scope_idx ON public.maintenance_work_orders (tenant_id, organization_id, asset_id);

CREATE TABLE public.maintenance_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  work_order_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  inspector_id uuid NOT NULL,
  safety_inspection_ref varchar(200) NOT NULL CHECK (length(btrim(safety_inspection_ref)) > 0),
  condition varchar(50) NOT NULL,
  condition_version integer NOT NULL,
  custody_version integer NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_acceptances_work_order_fk FOREIGN KEY (work_order_id, tenant_id, organization_id)
    REFERENCES public.maintenance_work_orders (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT maintenance_acceptances_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT maintenance_acceptances_work_order_key UNIQUE (tenant_id, work_order_id),
  CONSTRAINT maintenance_acceptances_id_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE public.maintenance_out_of_service (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  fault_id uuid NOT NULL,
  state varchar(20) NOT NULL CHECK (state IN ('ACTIVE', 'RELEASED')),
  released_by_acceptance_id uuid,
  released_at timestamptz(6),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT maintenance_out_of_service_fault_fk FOREIGN KEY (fault_id, tenant_id, organization_id)
    REFERENCES public.maintenance_faults (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT maintenance_out_of_service_acceptance_fk FOREIGN KEY (released_by_acceptance_id, tenant_id, organization_id)
    REFERENCES public.maintenance_acceptances (id, tenant_id, organization_id) ON DELETE RESTRICT,
  -- Return to service requires an acceptance (FR-005/FR-006).
  CONSTRAINT maintenance_out_of_service_release_needs_acceptance
    CHECK (state = 'ACTIVE' OR (released_by_acceptance_id IS NOT NULL AND released_at IS NOT NULL))
);
CREATE UNIQUE INDEX maintenance_out_of_service_single_active
  ON public.maintenance_out_of_service (asset_id) WHERE state = 'ACTIVE';
CREATE INDEX maintenance_out_of_service_scope_idx ON public.maintenance_out_of_service (tenant_id, organization_id, asset_id);

-- --------------------------------------------------------------------- disposal
CREATE TABLE public.asset_disposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  method varchar(20) NOT NULL CHECK (method IN ('TRANSFER', 'SALE', 'DONATION', 'DESTRUCTION')),
  state varchar(20) NOT NULL CHECK (state IN ('REVIEWED', 'APPROVED', 'REFUSED', 'DISPOSED', 'REVERSED')),
  requested_by uuid NOT NULL,
  reason varchar(1000) NOT NULL,
  valuation_reviewed boolean NOT NULL DEFAULT false,
  data_reviewed boolean NOT NULL DEFAULT false,
  safety_reviewed boolean NOT NULL DEFAULT false,
  reviewed_by uuid,
  base_custody_version integer NOT NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_disposals_asset_fk FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_disposals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_disposals_id_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT asset_disposals_reviewed CHECK (valuation_reviewed AND data_reviewed AND safety_reviewed)
);
CREATE INDEX asset_disposals_scope_idx ON public.asset_disposals (tenant_id, organization_id, asset_id);

CREATE TABLE public.asset_disposal_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  disposal_id uuid NOT NULL,
  approver_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  decision varchar(20) NOT NULL CHECK (decision IN ('APPROVE', 'REFUSE')),
  intent_id uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_disposal_approvals_disposal_fk FOREIGN KEY (disposal_id, tenant_id, organization_id)
    REFERENCES public.asset_disposals (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_disposal_approvals_intent_key UNIQUE (tenant_id, intent_id),
  -- Separation of duties (FR-007).
  CONSTRAINT asset_disposal_approvals_sod CHECK (approver_id <> requested_by)
);
CREATE INDEX asset_disposal_approvals_scope_idx ON public.asset_disposal_approvals (tenant_id, organization_id, disposal_id);

CREATE TABLE public.asset_disposal_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  disposal_id uuid NOT NULL,
  evidence_kind varchar(20) NOT NULL CHECK (evidence_kind IN ('TRANSFER', 'SALE', 'DONATION', 'DESTRUCTION')),
  evidence_ref varchar(200) NOT NULL,
  proceeds_amount numeric(18,4) CHECK (proceeds_amount IS NULL OR proceeds_amount >= 0),
  proceeds_currency char(3) CHECK (proceeds_currency IS NULL OR proceeds_currency ~ '^[A-Z]{3}$'),
  accounting_ref varchar(200) NOT NULL,
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_disposal_evidence_disposal_fk FOREIGN KEY (disposal_id, tenant_id, organization_id)
    REFERENCES public.asset_disposals (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_disposal_evidence_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_disposal_evidence_disposal_key UNIQUE (tenant_id, disposal_id),
  CONSTRAINT asset_disposal_evidence_proceeds_currency CHECK ((proceeds_amount IS NULL) = (proceeds_currency IS NULL))
);

CREATE TABLE public.asset_disposal_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  disposal_id uuid NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('REVERSAL', 'FORWARD')),
  classification varchar(20),
  value_amount numeric(18,4),
  value_currency char(3) CHECK (value_currency IS NULL OR value_currency ~ '^[A-Z]{3}$'),
  accounting_ref varchar(200) NOT NULL,
  reason varchar(1000) NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_disposal_corrections_disposal_fk FOREIGN KEY (disposal_id, tenant_id, organization_id)
    REFERENCES public.asset_disposals (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_disposal_corrections_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_disposal_corrections_value_currency CHECK ((value_amount IS NULL) = (value_currency IS NULL))
);
CREATE INDEX asset_disposal_corrections_scope_idx ON public.asset_disposal_corrections (tenant_id, organization_id, disposal_id);

-- ------------------------------------------------- advisories, classes, scans
CREATE TABLE public.stock_advisories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  item_id uuid NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  threshold numeric(18,6) NOT NULL,
  observed numeric(18,6) NOT NULL,
  unit varchar(50) NOT NULL,
  source_version varchar(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT stock_advisories_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT stock_advisories_source_key UNIQUE (tenant_id, item_id, source_version)
);
CREATE INDEX stock_advisories_scope_idx ON public.stock_advisories (tenant_id, organization_id, created_at);

CREATE TABLE public.asset_class_activation_inputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  asset_category_id uuid NOT NULL REFERENCES public.asset_categories(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  device_network varchar(200) NOT NULL,
  part_lead_time_days integer NOT NULL CHECK (part_lead_time_days >= 0),
  maintenance_lead_time_days integer NOT NULL CHECK (maintenance_lead_time_days >= 0),
  power_environment varchar(200) NOT NULL,
  scanner_available boolean NOT NULL,
  local_unit varchar(20) NOT NULL,
  local_currency char(3) NOT NULL CHECK (local_currency ~ '^[A-Z]{3}$'),
  procurement_accounting_ref varchar(200) NOT NULL,
  specialist_safety_ref varchar(200) NOT NULL,
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_class_activation_inputs_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT asset_class_activation_inputs_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_class_activation_inputs_version_key UNIQUE (tenant_id, organization_id, asset_category_id, version)
);

CREATE TABLE public.asset_scan_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  device_id varchar(100) NOT NULL,
  device_sequence bigint NOT NULL CHECK (device_sequence >= 0),
  principal_id uuid NOT NULL,
  asset_id uuid,
  identity_hint varchar(255) NOT NULL,
  base_version integer NOT NULL,
  quantity numeric(18,6) NOT NULL CHECK (quantity > 0),
  unit varchar(20) NOT NULL,
  captured_at timestamptz(6) NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_scan_intents_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT asset_scan_intents_asset_fk FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT asset_scan_intents_device_key UNIQUE (tenant_id, device_id, device_sequence),
  CONSTRAINT asset_scan_intents_id_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX asset_scan_intents_scope_idx ON public.asset_scan_intents (tenant_id, organization_id);

CREATE TABLE public.asset_scan_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  scan_intent_id uuid NOT NULL,
  result varchar(30) NOT NULL CHECK (result IN ('APPLIED', 'DUPLICATE', 'CONFLICT', 'STALE_CUSTODY', 'UNSUPPORTED_VERSION')),
  reason varchar(100),
  current_version integer,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT asset_scan_results_intent_fk FOREIGN KEY (scan_intent_id, tenant_id, organization_id)
    REFERENCES public.asset_scan_intents (id, tenant_id, organization_id) ON DELETE RESTRICT
);
CREATE INDEX asset_scan_results_scope_idx ON public.asset_scan_results (tenant_id, organization_id, scan_intent_id);

-- ------------------------------------------------- append-only history tables
CREATE OR REPLACE FUNCTION public.asset_journey_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'P0001';
END;
$$;

CREATE TRIGGER asset_assignment_transitions_append_only BEFORE UPDATE OR DELETE ON public.asset_assignment_transitions
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_handover_acks_append_only BEFORE UPDATE OR DELETE ON public.asset_handover_acks
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER maintenance_faults_append_only BEFORE UPDATE OR DELETE ON public.maintenance_faults
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER maintenance_acceptances_append_only BEFORE UPDATE OR DELETE ON public.maintenance_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_disposal_approvals_append_only BEFORE UPDATE OR DELETE ON public.asset_disposal_approvals
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_disposal_evidence_append_only BEFORE UPDATE OR DELETE ON public.asset_disposal_evidence
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_disposal_corrections_append_only BEFORE UPDATE OR DELETE ON public.asset_disposal_corrections
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_receipt_lines_append_only BEFORE UPDATE OR DELETE ON public.asset_receipt_lines
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();
CREATE TRIGGER asset_scan_results_append_only BEFORE UPDATE OR DELETE ON public.asset_scan_results
  FOR EACH ROW EXECUTE FUNCTION public.asset_journey_append_only();

-- SC-004: a disposed asset never becomes available again, except through an
-- appended authorized REVERSAL of a reversible-method disposal (FR-008).
CREATE OR REPLACE FUNCTION public.asset_disposed_is_terminal()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'disposed' AND NEW.status IS DISTINCT FROM 'disposed' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.asset_disposals d
      JOIN public.asset_disposal_corrections c
        ON c.disposal_id = d.id AND c.tenant_id = d.tenant_id AND c.kind = 'REVERSAL'
      WHERE d.asset_id = OLD.id
        AND d.tenant_id = OLD.tenant_id
        AND d.state = 'REVERSED'
        AND d.method IN ('TRANSFER', 'DONATION')
    ) THEN
      RAISE EXCEPTION 'asset % is disposed; only an authorized reversal can change it', OLD.id
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER assets_disposed_is_terminal BEFORE UPDATE OF status ON public.assets
  FOR EACH ROW EXECUTE FUNCTION public.asset_disposed_is_terminal();

-- ------------------------------------------------------- RLS: deny direct access
ALTER TABLE public.purchase_commitments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_receipt_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_handover_acks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_assignment_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_faults ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_out_of_service ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_disposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_disposal_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_disposal_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_disposal_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_advisories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_class_activation_inputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_scan_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_scan_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY purchase_commitments_deny_direct ON public.purchase_commitments AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_receipts_deny_direct ON public.asset_receipts AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_receipt_lines_deny_direct ON public.asset_receipt_lines AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_reservations_deny_direct ON public.asset_reservations AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_handovers_deny_direct ON public.asset_handovers AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_handover_acks_deny_direct ON public.asset_handover_acks AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_assignment_transitions_deny_direct ON public.asset_assignment_transitions AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY maintenance_faults_deny_direct ON public.maintenance_faults AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY maintenance_out_of_service_deny_direct ON public.maintenance_out_of_service AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY maintenance_work_orders_deny_direct ON public.maintenance_work_orders AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY maintenance_acceptances_deny_direct ON public.maintenance_acceptances AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_disposals_deny_direct ON public.asset_disposals AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_disposal_approvals_deny_direct ON public.asset_disposal_approvals AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_disposal_evidence_deny_direct ON public.asset_disposal_evidence AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_disposal_corrections_deny_direct ON public.asset_disposal_corrections AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY stock_advisories_deny_direct ON public.stock_advisories AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_class_activation_inputs_deny_direct ON public.asset_class_activation_inputs AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_scan_intents_deny_direct ON public.asset_scan_intents AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_scan_results_deny_direct ON public.asset_scan_results AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.purchase_commitments, public.asset_receipts, public.asset_receipt_lines,
  public.asset_reservations, public.asset_handovers, public.asset_handover_acks,
  public.asset_assignment_transitions, public.maintenance_faults, public.maintenance_out_of_service,
  public.maintenance_work_orders, public.maintenance_acceptances, public.asset_disposals,
  public.asset_disposal_approvals, public.asset_disposal_evidence, public.asset_disposal_corrections,
  public.stock_advisories, public.asset_class_activation_inputs, public.asset_scan_intents,
  public.asset_scan_results
  FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.asset_journey_append_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.asset_disposed_is_terminal() FROM PUBLIC, anon, authenticated;
