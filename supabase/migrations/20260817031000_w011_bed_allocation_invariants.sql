-- W011: retain vacated history while allowing a bed/student to be allocated
-- again in the same year. Only live occupied rows reserve either identity.
ALTER TABLE public.bed_allocations
  DROP CONSTRAINT IF EXISTS bed_allocations_dormitory_room_id_bed_number_academic_year_id_key,
  DROP CONSTRAINT IF EXISTS bed_allocations_dormitory_room_id_bed_number_academic_year_key,
  DROP CONSTRAINT IF EXISTS bed_allocations_student_id_academic_year_id_key;

DROP INDEX IF EXISTS public.bed_allocations_dormitory_room_id_bed_number_academic_year_id_key;
DROP INDEX IF EXISTS public.bed_allocations_dormitory_room_id_bed_number_academic_year_key;
DROP INDEX IF EXISTS public.bed_allocations_student_id_academic_year_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_live_bed
  ON public.bed_allocations
    (dormitory_room_id, bed_number, academic_year_id)
  WHERE status = 'occupied';

CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_live_student
  ON public.bed_allocations (student_id, academic_year_id)
  WHERE status = 'occupied';

ALTER TABLE public.bed_allocations
  DROP CONSTRAINT IF EXISTS chk_bed_allocation_date_order,
  ADD CONSTRAINT chk_bed_allocation_date_order
    CHECK (
      deallocation_date IS NULL OR deallocation_date >= allocation_date
    );

-- Allocation locks the room and dormitory. Make a capacity reduction validate
-- after it obtains that same row lock, so it cannot commit an overfull room.
CREATE OR REPLACE FUNCTION public.enforce_dormitory_room_capacity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  occupied_count integer;
BEGIN
  IF NEW.capacity IS DISTINCT FROM OLD.capacity THEN
    SELECT COUNT(*) INTO occupied_count
    FROM public.bed_allocations
    WHERE dormitory_room_id = OLD.id
      AND status = 'occupied';
    IF NEW.capacity < occupied_count THEN
      RAISE EXCEPTION 'Room capacity cannot be lower than occupied beds'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_dormitory_room_capacity
  ON public.dormitory_rooms;
CREATE TRIGGER trg_enforce_dormitory_room_capacity
BEFORE UPDATE OF capacity ON public.dormitory_rooms
FOR EACH ROW EXECUTE FUNCTION public.enforce_dormitory_room_capacity();

-- Never cascade-delete historical/current allocation rows. A racing delete
-- either wins before the allocation lock (allocation sees no room) or waits and
-- then fails on these references after the allocation commits.
ALTER TABLE public.bed_allocations
  DROP CONSTRAINT IF EXISTS bed_allocations_dormitory_room_id_fkey,
  ADD CONSTRAINT bed_allocations_dormitory_room_id_fkey
    FOREIGN KEY (dormitory_room_id)
    REFERENCES public.dormitory_rooms(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION,
  DROP CONSTRAINT IF EXISTS bed_allocations_dormitory_id_fkey,
  ADD CONSTRAINT bed_allocations_dormitory_id_fkey
    FOREIGN KEY (dormitory_id)
    REFERENCES public.dormitories(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION;
