-- Add 'owner' role to app_role enum (super admin above tenant level)
-- This must be in a separate transaction
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'owner';