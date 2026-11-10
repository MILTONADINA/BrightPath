-- BP-BOARDING-PLACE-001 / FR-012 (INV-CONC-001, INV-CONC-002, INV-CONC-008).
--
-- Expand-only. A bed placement declares ZERO_OR_ONE effect cardinality and is
-- bound to its intent: intent_id (unique per tenant), an effect digest over the
-- payload, and the actor that made it. A replay of the same intent returns the
-- one stored placement; the database refuses a second effect under the same
-- intent. Legacy rows keep NULL intent columns and are not rewritten.
--
-- Occupancy is a guarded counter: dormitory_rooms.occupied_count is maintained
-- by a trigger from the live (status = 'occupied') bed rows, so it always equals
-- the count of recorded occupants, and a room whose live occupants exceed its
-- capacity cannot be written (backstop for the serializable placement path).

BEGIN;

ALTER TABLE public.bed_allocations
  ADD COLUMN IF NOT EXISTS intent_id UUID,
  ADD COLUMN IF NOT EXISTS effect_digest VARCHAR(64),
  ADD COLUMN IF NOT EXISTS effect_cardinality VARCHAR(20),
  ADD COLUMN IF NOT EXISTS allocated_by UUID;

ALTER TABLE public.bed_allocations
  DROP CONSTRAINT IF EXISTS bed_allocations_effect_cardinality_check,
  ADD CONSTRAINT bed_allocations_effect_cardinality_check
    CHECK (effect_cardinality IS NULL OR effect_cardinality = 'ZERO_OR_ONE'),
  DROP CONSTRAINT IF EXISTS bed_allocations_intent_binding_check,
  ADD CONSTRAINT bed_allocations_intent_binding_check
    CHECK (
      intent_id IS NULL
      OR (
        effect_digest IS NOT NULL
        AND effect_cardinality = 'ZERO_OR_ONE'
        AND allocated_by IS NOT NULL
      )
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_tenant_intent
  ON public.bed_allocations (tenant_id, intent_id);

ALTER TABLE public.dormitory_rooms
  ADD COLUMN IF NOT EXISTS occupied_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.dormitory_rooms
  DROP CONSTRAINT IF EXISTS dormitory_rooms_occupied_count_check,
  ADD CONSTRAINT dormitory_rooms_occupied_count_check
    CHECK (occupied_count >= 0);

UPDATE public.dormitory_rooms r
SET occupied_count = (
  SELECT COUNT(*)::integer
  FROM public.bed_allocations b
  WHERE b.dormitory_room_id = r.id
    AND b.status = 'occupied'
);

CREATE OR REPLACE FUNCTION public.boarding_room_occupancy_sync()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  affected UUID[] := ARRAY[]::UUID[];
  room_id UUID;
  occupied integer;
  room_capacity integer;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    affected := array_append(affected, OLD.dormitory_room_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    affected := array_append(affected, NEW.dormitory_room_id);
  END IF;

  FOR room_id IN SELECT DISTINCT x FROM unnest(affected) AS x LOOP
    SELECT r.capacity INTO room_capacity
    FROM public.dormitory_rooms r
    WHERE r.id = room_id
    FOR UPDATE;

    SELECT COUNT(*)::integer INTO occupied
    FROM public.bed_allocations b
    WHERE b.dormitory_room_id = room_id
      AND b.status = 'occupied';

    IF room_capacity IS NOT NULL AND occupied > room_capacity THEN
      RAISE EXCEPTION 'Room capacity exceeded by live bed placements'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.dormitory_rooms
    SET occupied_count = occupied
    WHERE id = room_id;
  END LOOP;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_boarding_room_occupancy_sync
  ON public.bed_allocations;
CREATE TRIGGER trg_boarding_room_occupancy_sync
AFTER INSERT OR UPDATE OR DELETE ON public.bed_allocations
FOR EACH ROW EXECUTE FUNCTION public.boarding_room_occupancy_sync();

COMMIT;
