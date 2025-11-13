-- Create the institution_level ENUM type
CREATE TYPE public.institution_level AS ENUM (
  'preschool',
  'primary',
  'secondary',
  'tertiary',
  'vocational'
);

-- Alter the tenants table to use the new type
-- This ensures data integrity and consistency
ALTER TABLE public.tenants
ADD COLUMN IF NOT EXISTS institution_level public.institution_level;
