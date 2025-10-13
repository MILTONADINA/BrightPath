-- Update existing role records to use new naming
UPDATE user_roles SET role = 'platform_admin'::app_role WHERE role = 'vendor'::app_role;
UPDATE user_roles SET role = 'school_admin'::app_role WHERE role = 'owner'::app_role;