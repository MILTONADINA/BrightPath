-- =====================================================
-- Add class_sections table (frontend expects this name)
-- =====================================================
-- The frontend types and hooks reference 'class_sections' table
-- This creates the table to match the expected schema
-- =====================================================

-- Create class_sections table
CREATE TABLE IF NOT EXISTS public.class_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50),
    program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
    academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE CASCADE,
    capacity INTEGER DEFAULT 40 CHECK (capacity > 0),
    room_number VARCHAR(50),
    class_teacher_id UUID, -- References profiles for class teacher
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, name, academic_year_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_class_sections_tenant ON public.class_sections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_program ON public.class_sections(program_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_academic_year ON public.class_sections(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_active ON public.class_sections(tenant_id, is_active) WHERE is_active = TRUE;

-- Enable RLS
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policy for SELECT
CREATE POLICY "class_sections_select_tenant"
    ON public.class_sections FOR SELECT
    USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Tenant isolation policy for INSERT
CREATE POLICY "class_sections_insert_tenant"
    ON public.class_sections FOR INSERT
    WITH CHECK (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Tenant isolation policy for UPDATE
CREATE POLICY "class_sections_update_tenant"
    ON public.class_sections FOR UPDATE
    USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Tenant isolation policy for DELETE
CREATE POLICY "class_sections_delete_tenant"
    ON public.class_sections FOR DELETE
    USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Updated_at trigger
CREATE TRIGGER update_class_sections_updated_at
    BEFORE UPDATE ON public.class_sections
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.class_sections IS 'Class sections/streams within programs for organizing students';
