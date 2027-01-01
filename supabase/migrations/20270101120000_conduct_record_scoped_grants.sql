-- Feature 60 FR-032 (PROVISIONAL, renumbered at landing): a purpose grant may
-- name one conduct record (a behaviour incident). Empty keeps the meaning of a
-- grant over the whole school.
ALTER TABLE public.conduct_purpose_grants
  ADD COLUMN behavior_incident_id uuid,
  ADD CONSTRAINT conduct_purpose_grants_incident_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents(id, tenant_id);
CREATE INDEX conduct_purpose_grants_incident_idx
  ON public.conduct_purpose_grants (tenant_id, behavior_incident_id)
  WHERE behavior_incident_id IS NOT NULL;

ALTER TABLE public.conduct_assignment_proposals
  ADD COLUMN behavior_incident_id uuid,
  ADD CONSTRAINT conduct_assignment_proposals_incident_kind
    CHECK (behavior_incident_id IS NULL OR kind = 'PURPOSE'),
  ADD CONSTRAINT conduct_assignment_proposals_incident_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents(id, tenant_id);
CREATE INDEX conduct_assignment_proposals_incident_idx
  ON public.conduct_assignment_proposals (tenant_id, behavior_incident_id)
  WHERE behavior_incident_id IS NOT NULL;
