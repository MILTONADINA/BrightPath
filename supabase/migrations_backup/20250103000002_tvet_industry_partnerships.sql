-- TVET Industry Partnerships and Attachment System Migration
-- Creates tables for TVET-specific features

-- Trade Departments (TVET-specific departments)
CREATE TABLE IF NOT EXISTS trade_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    hod_id UUID REFERENCES users(id), -- Head of Trade
    trade_category TEXT, -- e.g., 'automotive', 'electrical', 'culinary', 'ict'
    certification_body TEXT,
    equipment_requirements TEXT,
    workshop_location TEXT,
    max_capacity INTEGER DEFAULT 30,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, code)
);

-- Industry Partners
CREATE TABLE IF NOT EXISTS industry_partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    industry_sector TEXT,
    contact_person TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    address TEXT,
    city TEXT,
    country TEXT DEFAULT 'Kenya',
    website TEXT,
    partnership_type TEXT DEFAULT 'attachment' CHECK (partnership_type IN ('attachment', 'sponsorship', 'equipment', 'training', 'employment', 'mou')),
    partnership_start_date DATE,
    partnership_end_date DATE,
    mou_document_url TEXT,
    max_attachment_slots INTEGER DEFAULT 5,
    current_attachments INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    rating NUMERIC(2,1), -- 1-5 rating
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Partner Contacts (Multiple contacts per partner)
CREATE TABLE IF NOT EXISTS partner_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_id UUID NOT NULL REFERENCES industry_partners(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    title TEXT,
    email TEXT,
    phone TEXT,
    is_primary BOOLEAN DEFAULT false,
    role TEXT, -- 'hr', 'supervisor', 'manager', 'training_coordinator'
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Industrial Attachments (Extended from existing)
CREATE TABLE IF NOT EXISTS attachment_placements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    partner_id UUID NOT NULL REFERENCES industry_partners(id),
    trade_department_id UUID REFERENCES trade_departments(id),
    
    -- Placement details
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    duration_weeks INTEGER,
    
    -- Supervision
    institution_supervisor_id UUID REFERENCES users(id), -- Instructor from institution
    industry_supervisor_name TEXT,
    industry_supervisor_phone TEXT,
    industry_supervisor_email TEXT,
    
    -- Status tracking
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'active', 'completed', 'extended', 'terminated', 'cancelled')),
    approval_date DATE,
    approved_by UUID REFERENCES users(id),
    
    -- Location
    work_location TEXT,
    department_assigned TEXT,
    
    -- Evaluation
    institution_evaluation_score NUMERIC(5,2),
    industry_evaluation_score NUMERIC(5,2),
    final_grade TEXT,
    
    -- Documentation
    acceptance_letter_url TEXT,
    completion_certificate_url TEXT,
    
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Logbook Entries (Daily records during attachment)
CREATE TABLE IF NOT EXISTS logbook_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    placement_id UUID NOT NULL REFERENCES attachment_placements(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    entry_date DATE NOT NULL,
    week_number INTEGER,
    day_of_week TEXT,
    
    -- Work details
    arrival_time TIME,
    departure_time TIME,
    hours_worked NUMERIC(4,2),
    
    -- Activities
    tasks_performed TEXT NOT NULL,
    skills_learned TEXT,
    challenges_faced TEXT,
    observations TEXT,
    
    -- Attachments
    photos JSONB DEFAULT '[]', -- Array of photo URLs
    documents JSONB DEFAULT '[]',
    
    -- Supervisor verification
    supervisor_verified BOOLEAN DEFAULT false,
    supervisor_comments TEXT,
    supervisor_verified_at TIMESTAMPTZ,
    
    -- Institution verification
    instructor_verified BOOLEAN DEFAULT false,
    instructor_comments TEXT,
    instructor_verified_at TIMESTAMPTZ,
    
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'supervisor_approved', 'instructor_approved', 'revision_required')),
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(placement_id, entry_date)
);

-- Supervisor Evaluations (Industry supervisor feedback)
CREATE TABLE IF NOT EXISTS supervisor_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    placement_id UUID NOT NULL REFERENCES attachment_placements(id) ON DELETE CASCADE,
    
    evaluation_type TEXT NOT NULL CHECK (evaluation_type IN ('weekly', 'midterm', 'final')),
    evaluation_date DATE NOT NULL,
    evaluator_name TEXT,
    evaluator_role TEXT,
    
    -- Competency ratings (1-5)
    punctuality_rating INTEGER CHECK (punctuality_rating BETWEEN 1 AND 5),
    attendance_rating INTEGER CHECK (attendance_rating BETWEEN 1 AND 5),
    technical_skills_rating INTEGER CHECK (technical_skills_rating BETWEEN 1 AND 5),
    work_quality_rating INTEGER CHECK (work_quality_rating BETWEEN 1 AND 5),
    teamwork_rating INTEGER CHECK (teamwork_rating BETWEEN 1 AND 5),
    communication_rating INTEGER CHECK (communication_rating BETWEEN 1 AND 5),
    initiative_rating INTEGER CHECK (initiative_rating BETWEEN 1 AND 5),
    safety_compliance_rating INTEGER CHECK (safety_compliance_rating BETWEEN 1 AND 5),
    
    overall_rating NUMERIC(3,2),
    
    -- Feedback
    strengths TEXT,
    areas_for_improvement TEXT,
    additional_comments TEXT,
    recommendation TEXT CHECK (recommendation IN ('excellent', 'good', 'satisfactory', 'needs_improvement', 'unsatisfactory')),
    
    -- Signature
    supervisor_signature_url TEXT,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Workshop Equipment Inventory
CREATE TABLE IF NOT EXISTS workshop_equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    trade_department_id UUID REFERENCES trade_departments(id),
    
    name TEXT NOT NULL,
    equipment_code TEXT,
    category TEXT, -- 'machinery', 'tools', 'safety', 'consumables'
    description TEXT,
    brand TEXT,
    model TEXT,
    serial_number TEXT,
    
    -- Acquisition
    purchase_date DATE,
    purchase_price NUMERIC(12,2),
    supplier TEXT,
    warranty_expiry DATE,
    
    -- Status
    status TEXT DEFAULT 'available' CHECK (status IN ('available', 'in_use', 'maintenance', 'repair', 'retired', 'lost')),
    condition TEXT DEFAULT 'good' CHECK (condition IN ('excellent', 'good', 'fair', 'poor', 'non_functional')),
    location TEXT,
    
    -- Maintenance
    last_maintenance_date DATE,
    next_maintenance_date DATE,
    maintenance_notes TEXT,
    
    -- Usage
    usage_count INTEGER DEFAULT 0,
    
    photo_url TEXT,
    manual_url TEXT,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Equipment Usage Log
CREATE TABLE IF NOT EXISTS equipment_usage_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    equipment_id UUID NOT NULL REFERENCES workshop_equipment(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    student_id UUID REFERENCES students(id),
    
    checkout_time TIMESTAMPTZ NOT NULL,
    return_time TIMESTAMPTZ,
    
    purpose TEXT,
    condition_on_checkout TEXT,
    condition_on_return TEXT,
    
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Instructor Unit Assignments
CREATE TABLE IF NOT EXISTS instructor_unit_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    instructor_id UUID NOT NULL REFERENCES users(id),
    competency_unit_id UUID NOT NULL, -- References existing competency_units table
    academic_year_id UUID REFERENCES academic_years(id),
    
    assigned_date DATE DEFAULT CURRENT_DATE,
    is_primary BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(instructor_id, competency_unit_id, academic_year_id)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_trade_departments_tenant ON trade_departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_industry_partners_tenant ON industry_partners(tenant_id);
CREATE INDEX IF NOT EXISTS idx_industry_partners_active ON industry_partners(tenant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_attachment_placements_student ON attachment_placements(student_id);
CREATE INDEX IF NOT EXISTS idx_attachment_placements_partner ON attachment_placements(partner_id);
CREATE INDEX IF NOT EXISTS idx_attachment_placements_status ON attachment_placements(status);
CREATE INDEX IF NOT EXISTS idx_logbook_entries_placement ON logbook_entries(placement_id);
CREATE INDEX IF NOT EXISTS idx_logbook_entries_date ON logbook_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_supervisor_evaluations_placement ON supervisor_evaluations(placement_id);
CREATE INDEX IF NOT EXISTS idx_workshop_equipment_dept ON workshop_equipment(trade_department_id);
CREATE INDEX IF NOT EXISTS idx_workshop_equipment_status ON workshop_equipment(status);

-- Enable RLS
ALTER TABLE trade_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE industry_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachment_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE logbook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE supervisor_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment_usage_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE instructor_unit_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "tenant_access_trade_departments" ON trade_departments FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_industry_partners" ON industry_partners FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_attachment_placements" ON attachment_placements FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_logbook_entries" ON logbook_entries FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_supervisor_evaluations" ON supervisor_evaluations FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_workshop_equipment" ON workshop_equipment FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_instructor_unit_assignments" ON instructor_unit_assignments FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
