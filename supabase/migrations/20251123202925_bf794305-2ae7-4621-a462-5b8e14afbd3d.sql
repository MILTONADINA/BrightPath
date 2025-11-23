-- Batch 16: Add extensive missing columns (Part 5) - Department and organizational tables

-- Add more department columns
ALTER TABLE public.departments
ADD COLUMN IF NOT EXISTS parent_department_id UUID REFERENCES public.departments(id),
ADD COLUMN IF NOT EXISTS level INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS color TEXT,
ADD COLUMN IF NOT EXISTS icon TEXT,
ADD COLUMN IF NOT EXISTS mission_statement TEXT,
ADD COLUMN IF NOT EXISTS vision_statement TEXT,
ADD COLUMN IF NOT EXISTS staff_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS student_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true;

-- Add more organization columns
ALTER TABLE public.organizations
ADD COLUMN IF NOT EXISTS tax_id TEXT,
ADD COLUMN IF NOT EXISTS registration_number TEXT,
ADD COLUMN IF NOT EXISTS registration_date DATE,
ADD COLUMN IF NOT EXISTS parent_organization_id UUID,
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC',
ADD COLUMN IF NOT EXISTS default_language TEXT DEFAULT 'en',
ADD COLUMN IF NOT EXISTS fiscal_year_start INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS business_hours JSONB,
ADD COLUMN IF NOT EXISTS social_media JSONB,
ADD COLUMN IF NOT EXISTS contact_person TEXT,
ADD COLUMN IF NOT EXISTS contact_person_phone TEXT,
ADD COLUMN IF NOT EXISTS contact_person_email TEXT;

-- Add more school columns
ALTER TABLE public.schools
ADD COLUMN IF NOT EXISTS registration_number TEXT,
ADD COLUMN IF NOT EXISTS accreditation_body TEXT,
ADD COLUMN IF NOT EXISTS accreditation_number TEXT,
ADD COLUMN IF NOT EXISTS accreditation_expiry DATE,
ADD COLUMN IF NOT EXISTS affiliation TEXT,
ADD COLUMN IF NOT EXISTS board TEXT,
ADD COLUMN IF NOT EXISTS curriculum TEXT[],
ADD COLUMN IF NOT EXISTS languages TEXT[],
ADD COLUMN IF NOT EXISTS facilities TEXT[],
ADD COLUMN IF NOT EXISTS campus_size_acres DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS established_year INTEGER,
ADD COLUMN IF NOT EXISTS coeducational BOOLEAN DEFAULT true;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_departments_parent ON public.departments(parent_department_id);
CREATE INDEX IF NOT EXISTS idx_departments_active ON public.departments(active);
CREATE INDEX IF NOT EXISTS idx_organizations_parent ON public.organizations(parent_organization_id);
CREATE INDEX IF NOT EXISTS idx_schools_registration_number ON public.schools(registration_number);
CREATE INDEX IF NOT EXISTS idx_schools_accreditation_body ON public.schools(accreditation_body);