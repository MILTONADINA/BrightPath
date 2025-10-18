-- Update user b29e328a-0037-4407-8d96-c71a256ea7ab to be Platform Admin (vendor role)
UPDATE public.user_roles
SET role = 'vendor'::app_role
WHERE user_id = 'b29e328a-0037-4407-8d96-c71a256ea7ab'
  AND role = 'owner'::app_role;