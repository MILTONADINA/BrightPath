-- Add new role values to enums (must be done in separate transactions from usage)
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'platform_admin';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'school_admin';
ALTER TYPE org_role ADD VALUE IF NOT EXISTS 'school_admin';