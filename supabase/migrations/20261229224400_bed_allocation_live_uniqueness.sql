-- BM-232: a vacated bed can be filled again in the same academic year.
-- W011 meant only live rows to reserve a bed but dropped two other index names,
-- so the baseline unique index still counted vacated and rejected rows.
-- Safe on existing rows: the index dropped is stricter than the one created.
CREATE UNIQUE INDEX IF NOT EXISTS uq_bed_allocations_held_bed
  ON public.bed_allocations
    (dormitory_room_id, bed_number, academic_year_id)
  WHERE status IN ('pending', 'occupied', 'active');

DROP INDEX IF EXISTS
  public."bed_allocations_dormitory_room_id_bed_number_academic_year__key";
