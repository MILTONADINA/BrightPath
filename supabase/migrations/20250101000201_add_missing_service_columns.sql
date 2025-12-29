-- Migration: Add missing fields for service alignment
-- Date: 2025-12-23
-- Description: Add missing columns to support backend service operations

-- =====================================================
-- 1. HOUSE_POINTS: Add academic_year_id for leaderboard filtering
-- =====================================================
ALTER TABLE public.house_points
ADD COLUMN IF NOT EXISTS academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE SET NULL;

-- Add index for academic year filtering
CREATE INDEX IF NOT EXISTS idx_house_points_academic_year 
ON public.house_points(academic_year_id);

-- =====================================================
-- 2. STUDENT_HOUSE_ASSIGNMENTS: Add is_active, start_date, end_date
-- =====================================================
ALTER TABLE public.student_house_assignments
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS start_date DATE DEFAULT CURRENT_DATE,
ADD COLUMN IF NOT EXISTS end_date DATE;

-- Add index for active assignments
CREATE INDEX IF NOT EXISTS idx_student_house_assignments_active 
ON public.student_house_assignments(is_active) WHERE is_active = TRUE;

-- =====================================================
-- 3. ALUMNI: Add status, full_name, last_class_id for service compatibility
-- =====================================================
ALTER TABLE public.alumni
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'deceased')),
ADD COLUMN IF NOT EXISTS full_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS last_class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL;

-- Add index for status filtering
CREATE INDEX IF NOT EXISTS idx_alumni_status ON public.alumni(status);

-- =====================================================
-- 4. DORMITORY_ROOMS: Add tenant_id for direct filtering
-- =====================================================
-- Note: dormitory_rooms gets tenant through dormitories relation
-- Adding direct tenant_id for service convenience
ALTER TABLE public.dormitory_rooms
ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;

-- Backfill tenant_id from parent dormitory
UPDATE public.dormitory_rooms dr
SET tenant_id = d.tenant_id
FROM public.dormitories d
WHERE dr.dormitory_id = d.id AND dr.tenant_id IS NULL;

-- =====================================================
-- 5. Grant permissions (if RLS is enabled)
-- =====================================================
-- These tables likely already have RLS, just ensure new columns are accessible
