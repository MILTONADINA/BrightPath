-- University Faculty Structure Migration
-- Creates tables for university organizational hierarchy

-- Faculties/Colleges/Schools
CREATE TABLE IF NOT EXISTS faculties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    dean_id UUID REFERENCES users(id),
    associate_dean_id UUID REFERENCES users(id),
    established_date DATE,
    website TEXT,
    email TEXT,
    phone TEXT,
    location TEXT,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, code)
);

-- Academic Departments within Faculties
CREATE TABLE IF NOT EXISTS academic_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculties(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    chair_id UUID REFERENCES users(id), -- Department Chair
    deputy_chair_id UUID REFERENCES users(id),
    established_date DATE,
    office_location TEXT,
    email TEXT,
    phone TEXT,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, code)
);

-- Academic Programs (Degrees, Diplomas, Certificates)
CREATE TABLE IF NOT EXISTS academic_programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES academic_departments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    program_type TEXT NOT NULL CHECK (program_type IN ('certificate', 'diploma', 'bachelors', 'masters', 'doctorate', 'postdoc')),
    duration_years NUMERIC(3,1) NOT NULL,
    total_credits INTEGER NOT NULL,
    description TEXT,
    requirements TEXT,
    coordinator_id UUID REFERENCES users(id),
    accreditation_status TEXT DEFAULT 'pending',
    accreditation_body TEXT,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, code)
);

-- Course Catalog
CREATE TABLE IF NOT EXISTS university_courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES academic_departments(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    credits INTEGER NOT NULL DEFAULT 3,
    lecture_hours INTEGER DEFAULT 0,
    lab_hours INTEGER DEFAULT 0,
    tutorial_hours INTEGER DEFAULT 0,
    prerequisites JSONB DEFAULT '[]', -- Array of course IDs
    corequisites JSONB DEFAULT '[]',
    course_level TEXT CHECK (course_level IN ('100', '200', '300', '400', '500', '600', '700', '800')),
    is_elective BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    syllabus_url TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, code)
);

-- Course Sections (Instances of courses per semester)
CREATE TABLE IF NOT EXISTS course_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES university_courses(id) ON DELETE CASCADE,
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    semester TEXT NOT NULL CHECK (semester IN ('fall', 'spring', 'summer', 'trimester_1', 'trimester_2', 'trimester_3')),
    section_number TEXT NOT NULL DEFAULT 'A',
    instructor_id UUID REFERENCES users(id), -- Primary instructor
    max_enrollment INTEGER DEFAULT 50,
    current_enrollment INTEGER DEFAULT 0,
    schedule JSONB DEFAULT '{}', -- Day/time/room information
    room_location TEXT,
    delivery_mode TEXT DEFAULT 'in_person' CHECK (delivery_mode IN ('in_person', 'online', 'hybrid')),
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'closed', 'cancelled', 'waitlist')),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, course_id, academic_year_id, semester, section_number)
);

-- Course Section Instructors (Multiple instructors per section)
CREATE TABLE IF NOT EXISTS section_instructors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id UUID NOT NULL REFERENCES course_sections(id) ON DELETE CASCADE,
    instructor_id UUID NOT NULL REFERENCES users(id),
    role TEXT DEFAULT 'instructor' CHECK (role IN ('instructor', 'co_instructor', 'teaching_assistant', 'lab_assistant')),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(section_id, instructor_id)
);

-- Student Course Enrollments
CREATE TABLE IF NOT EXISTS course_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    section_id UUID NOT NULL REFERENCES course_sections(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    enrollment_date TIMESTAMPTZ DEFAULT now(),
    status TEXT DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'dropped', 'withdrawn', 'completed', 'failed', 'incomplete')),
    grade TEXT,
    grade_points NUMERIC(3,2),
    attendance_percentage NUMERIC(5,2),
    midterm_grade TEXT,
    final_grade TEXT,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(section_id, student_id)
);

-- Academic Advisors Assignment
CREATE TABLE IF NOT EXISTS academic_advisors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    advisor_id UUID NOT NULL REFERENCES users(id),
    program_id UUID REFERENCES academic_programs(id),
    assigned_date DATE DEFAULT CURRENT_DATE,
    end_date DATE,
    is_primary BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Research Projects
CREATE TABLE IF NOT EXISTS research_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID REFERENCES academic_departments(id),
    title TEXT NOT NULL,
    description TEXT,
    principal_investigator_id UUID NOT NULL REFERENCES users(id),
    start_date DATE,
    end_date DATE,
    status TEXT DEFAULT 'proposed' CHECK (status IN ('proposed', 'approved', 'active', 'completed', 'suspended', 'cancelled')),
    funding_source TEXT,
    funding_amount NUMERIC(15,2),
    publications_count INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Research Project Members
CREATE TABLE IF NOT EXISTS research_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES users(id),
    role TEXT DEFAULT 'researcher' CHECK (role IN ('principal_investigator', 'co_investigator', 'researcher', 'assistant', 'student_researcher')),
    joined_date DATE DEFAULT CURRENT_DATE,
    left_date DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(project_id, member_id)
);

-- Thesis/Dissertation Submissions
CREATE TABLE IF NOT EXISTS thesis_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    program_id UUID NOT NULL REFERENCES academic_programs(id),
    title TEXT NOT NULL,
    abstract TEXT,
    thesis_type TEXT NOT NULL CHECK (thesis_type IN ('project', 'thesis', 'dissertation')),
    supervisor_id UUID NOT NULL REFERENCES users(id),
    co_supervisor_id UUID REFERENCES users(id),
    submission_date DATE,
    defense_date DATE,
    status TEXT DEFAULT 'in_progress' CHECK (status IN ('proposal', 'in_progress', 'submitted', 'under_review', 'revision_required', 'approved', 'defended', 'completed', 'failed')),
    grade TEXT,
    document_url TEXT,
    examiner_comments TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Thesis Examiners
CREATE TABLE IF NOT EXISTS thesis_examiners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thesis_id UUID NOT NULL REFERENCES thesis_submissions(id) ON DELETE CASCADE,
    examiner_id UUID NOT NULL REFERENCES users(id),
    examiner_type TEXT DEFAULT 'internal' CHECK (examiner_type IN ('internal', 'external')),
    recommendation TEXT,
    comments TEXT,
    submitted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_faculties_tenant ON faculties(tenant_id);
CREATE INDEX IF NOT EXISTS idx_academic_departments_faculty ON academic_departments(faculty_id);
CREATE INDEX IF NOT EXISTS idx_academic_programs_department ON academic_programs(department_id);
CREATE INDEX IF NOT EXISTS idx_university_courses_department ON university_courses(department_id);
CREATE INDEX IF NOT EXISTS idx_course_sections_course ON course_sections(course_id);
CREATE INDEX IF NOT EXISTS idx_course_sections_instructor ON course_sections(instructor_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_student ON course_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_section ON course_enrollments(section_id);
-- Create index only if column exists (handles schema conflicts)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'research_projects' AND column_name = 'principal_investigator_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_research_projects_pi ON research_projects(principal_investigator_id)';
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_thesis_submissions_student ON thesis_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_thesis_submissions_supervisor ON thesis_submissions(supervisor_id);

-- Enable RLS
ALTER TABLE faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE university_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE section_instructors ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_advisors ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE thesis_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE thesis_examiners ENABLE ROW LEVEL SECURITY;

-- RLS Policies (simplified - tenant-based access)
CREATE POLICY "tenant_access_faculties" ON faculties FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_academic_departments" ON academic_departments FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_academic_programs" ON academic_programs FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_university_courses" ON university_courses FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_course_sections" ON course_sections FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_course_enrollments" ON course_enrollments FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_academic_advisors" ON academic_advisors FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_research_projects" ON research_projects FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
CREATE POLICY "tenant_access_thesis_submissions" ON thesis_submissions FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
