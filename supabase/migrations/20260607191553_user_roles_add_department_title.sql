-- Role-context fields: a user_role can carry an optional department + title
-- (e.g. "hod" role with department='Mathematics', title='Head of Department').
-- The roles-contexts endpoints (CreateRoleContextDto/UpdateRoleContextDto) and
-- the portal role-context UI expect these; they were previously referenced in
-- code but never existed in the table, breaking create/update at runtime and
-- the backend type-check build. Nullable + additive (no backfill needed).
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS title text;
