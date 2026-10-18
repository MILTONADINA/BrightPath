-- Bind each immutable assignment intent to its own consent payload. A seat's
-- consent can change on reassignment, so it cannot backfill historical receipts.
-- Legacy NULL receipts fail closed as intent conflicts; new writes supply consent.
ALTER TABLE public.transport_trip_assignment_intents
  ADD COLUMN consent_ref VARCHAR(100);
