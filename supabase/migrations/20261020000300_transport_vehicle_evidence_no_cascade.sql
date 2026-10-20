-- Vehicle safety evidence (insurance, inspection, ...) is a retained record and
-- must not vanish silently when its vehicle row is deleted. The original FK was
-- ON DELETE CASCADE; make it NO ACTION so a vehicle that still has evidence
-- cannot be deleted (the backend guard refuses it with a typed 409 first).
BEGIN;

ALTER TABLE public.transport_vehicle_evidence
  DROP CONSTRAINT transport_vehicle_evidence_vehicle_fkey;
ALTER TABLE public.transport_vehicle_evidence
  ADD CONSTRAINT transport_vehicle_evidence_vehicle_fkey
  FOREIGN KEY (tenant_id, organization_id, vehicle_id)
  REFERENCES public.transport_vehicles(tenant_id, organization_id, id)
  ON DELETE NO ACTION;

COMMIT;
