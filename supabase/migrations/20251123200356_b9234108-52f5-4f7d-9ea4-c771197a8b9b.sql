-- Create missing tables that code references

-- Create student_guardians table
CREATE TABLE IF NOT EXISTS student_guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  relationship TEXT,
  is_primary BOOLEAN DEFAULT false,
  can_pickup BOOLEAN DEFAULT true,
  emergency_contact BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(student_id, guardian_id)
);

-- Create staff_qualifications table
CREATE TABLE IF NOT EXISTS staff_qualifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  qualification_type TEXT NOT NULL,
  institution TEXT NOT NULL,
  year_obtained INTEGER,
  certificate_url TEXT,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create timetable_templates table
CREATE TABLE IF NOT EXISTS timetable_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  template_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create grade_scale_definitions table
CREATE TABLE IF NOT EXISTS grade_scale_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  grade_letter TEXT NOT NULL,
  min_score NUMERIC NOT NULL,
  max_score NUMERIC NOT NULL,
  gpa_value NUMERIC,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create exam_papers table
CREATE TABLE IF NOT EXISTS exam_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  paper_number TEXT,
  title TEXT NOT NULL,
  instructions TEXT,
  file_path TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create student_documents table
CREATE TABLE IF NOT EXISTS student_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  uploaded_by UUID REFERENCES profiles(id),
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES profiles(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create staff_documents table
CREATE TABLE IF NOT EXISTS staff_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  uploaded_by UUID REFERENCES profiles(id),
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES profiles(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE student_guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_qualifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_scale_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_documents ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users view student guardians in tenant"
  ON student_guardians FOR SELECT
  USING (
    student_id IN (
      SELECT s.id FROM students s
      JOIN profiles p ON s.profile_id = p.id
      WHERE p.tenant_id = get_user_tenant(auth.uid())
    )
  );

CREATE POLICY "Staff manage qualifications in tenant"
  ON staff_qualifications FOR ALL
  USING (
    staff_id IN (
      SELECT s.id FROM staff s
      JOIN profiles p ON s.profile_id = p.id
      WHERE p.tenant_id = get_user_tenant(auth.uid())
    )
  );

CREATE POLICY "Staff view timetable templates"
  ON timetable_templates FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage timetable templates"
  ON timetable_templates FOR ALL
  USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Staff view grade scales"
  ON grade_scale_definitions FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage grade scales"
  ON grade_scale_definitions FOR ALL
  USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Staff view exam papers"
  ON exam_papers FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Teachers manage exam papers"
  ON exam_papers FOR ALL
  USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'teacher'::app_role));

CREATE POLICY "Users view student documents in tenant"
  ON student_documents FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Staff manage student documents"
  ON student_documents FOR ALL
  USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users view staff documents in tenant"
  ON staff_documents FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage staff documents"
  ON staff_documents FOR ALL
  USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_student_guardians_tenant ON student_guardians(guardian_id, student_id);
CREATE INDEX IF NOT EXISTS idx_staff_qualifications_staff ON staff_qualifications(staff_id);
CREATE INDEX IF NOT EXISTS idx_timetable_templates_tenant ON timetable_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_grade_scale_defs_tenant ON grade_scale_definitions(tenant_id, school_id);
CREATE INDEX IF NOT EXISTS idx_exam_papers_assessment ON exam_papers(assessment_id);
CREATE INDEX IF NOT EXISTS idx_student_documents_student ON student_documents(student_id);
CREATE INDEX IF NOT EXISTS idx_staff_documents_staff ON staff_documents(staff_id);