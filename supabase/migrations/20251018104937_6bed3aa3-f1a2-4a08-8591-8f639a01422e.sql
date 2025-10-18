-- Add missing roles to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'owner';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'hod';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'parent';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'student';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'vendor';