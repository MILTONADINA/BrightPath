-- INV-CONTRACT-013 / INV-AUTHZ-003
--
-- A retired repository utility could create this SECURITY DEFINER function
-- outside the migration chain and grant it to every authenticated user. Its
-- caller-supplied tenant UUID was not tied to auth.uid(), so remove the exact
-- legacy signature if an operator ever ran that utility.
DROP FUNCTION IF EXISTS public.get_imported_staff_without_auth(uuid);
