-- Fix RLS Security Warnings: Add policies for all tables

-- Tenants: Users view own tenant, admins manage all
CREATE POLICY "Users view own tenant" ON tenants
FOR SELECT USING (id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage tenants" ON tenants
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Schools: Users view schools in their tenant
CREATE POLICY "Users view schools in tenant" ON schools
FOR SELECT USING (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage schools" ON schools
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- User Roles: Admins manage, users view own
CREATE POLICY "Users view own roles" ON user_roles
FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins manage roles" ON user_roles
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Academic Years: Staff view, admins manage
CREATE POLICY "Staff view academic years" ON academic_years
FOR SELECT USING (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage academic years" ON academic_years
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Terms: Staff view, admins manage
CREATE POLICY "Staff view terms" ON terms
FOR SELECT USING (
  academic_year_id IN (
    SELECT id FROM academic_years WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
);

CREATE POLICY "Admins manage terms" ON terms
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Programs: Staff view, admins manage
CREATE POLICY "Staff view programs" ON programs
FOR SELECT USING (
  school_id IN (
    SELECT id FROM schools WHERE tenant_id = public.get_user_tenant(auth.uid())
  )
);

CREATE POLICY "Admins manage programs" ON programs
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Courses: Staff view, admins manage
CREATE POLICY "Staff view courses" ON courses
FOR SELECT USING (
  program_id IN (
    SELECT id FROM programs WHERE school_id IN (
      SELECT id FROM schools WHERE tenant_id = public.get_user_tenant(auth.uid())
    )
  )
);

CREATE POLICY "Teachers manage courses" ON courses
FOR ALL USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'principal')
);

-- Class Sections: Staff view, admins manage
CREATE POLICY "Staff view class sections" ON class_sections
FOR SELECT USING (
  program_id IN (
    SELECT id FROM programs WHERE school_id IN (
      SELECT id FROM schools WHERE tenant_id = public.get_user_tenant(auth.uid())
    )
  )
);

CREATE POLICY "Admins manage class sections" ON class_sections
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Enrollments: Students view own, staff view all
CREATE POLICY "Students view own enrollments" ON enrollments
FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE profile_id = auth.uid())
);

CREATE POLICY "Staff view enrollments" ON enrollments
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'principal')
);

CREATE POLICY "Admins manage enrollments" ON enrollments
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Staff: Users view own profile, admins view/manage all
CREATE POLICY "Staff view own profile" ON staff
FOR SELECT USING (profile_id = auth.uid());

CREATE POLICY "Admins view all staff" ON staff
FOR SELECT USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

CREATE POLICY "Admins manage staff" ON staff
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Assessments: Teachers and exam officers manage
CREATE POLICY "Staff view assessments" ON assessments
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'exam_officer') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Teachers manage assessments" ON assessments
FOR ALL USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'exam_officer') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Grade Audits: Exam officers and admins view
CREATE POLICY "Exam officers view grade audits" ON grade_audits
FOR SELECT USING (
  public.has_role(auth.uid(), 'exam_officer') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "System create grade audits" ON grade_audits
FOR INSERT WITH CHECK (true);

-- Fee Profiles: Finance and admins manage
CREATE POLICY "Staff view fee profiles" ON fee_profiles
FOR SELECT USING (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Finance manage fee profiles" ON fee_profiles
FOR ALL USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Invoice Items: Finance and admins manage
CREATE POLICY "Users view own invoice items" ON invoice_items
FOR SELECT USING (
  invoice_id IN (
    SELECT id FROM invoices WHERE student_id IN (
      SELECT id FROM students WHERE profile_id = auth.uid()
    )
  )
);

CREATE POLICY "Finance view invoice items" ON invoice_items
FOR SELECT USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Finance manage invoice items" ON invoice_items
FOR ALL USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Receipts: Users view own, finance manages
CREATE POLICY "Users view own receipts" ON receipts
FOR SELECT USING (
  payment_id IN (
    SELECT id FROM payments WHERE invoice_id IN (
      SELECT id FROM invoices WHERE student_id IN (
        SELECT id FROM students WHERE profile_id = auth.uid()
      )
    )
  )
);

CREATE POLICY "Finance view receipts" ON receipts
FOR SELECT USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Finance manage receipts" ON receipts
FOR ALL USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Attendance Sessions: Teachers manage
CREATE POLICY "Staff view attendance sessions" ON attendance_sessions
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Teachers manage attendance sessions" ON attendance_sessions
FOR ALL USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Attendance Records: Students view own, teachers manage
CREATE POLICY "Students view own attendance" ON attendance_records
FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE profile_id = auth.uid())
);

CREATE POLICY "Staff view attendance records" ON attendance_records
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Teachers manage attendance records" ON attendance_records
FOR ALL USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Timetable Slots: Staff view, admins manage
CREATE POLICY "Staff view timetable" ON timetable_slots
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'student') OR 
  public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins manage timetable" ON timetable_slots
FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'principal'));

-- Notification Templates: Admins manage
CREATE POLICY "Staff view notification templates" ON notification_templates
FOR SELECT USING (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage notification templates" ON notification_templates
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Notifications: Users view own
CREATE POLICY "Users view own notifications" ON notifications
FOR SELECT USING (recipient_id = auth.uid());

CREATE POLICY "System create notifications" ON notifications
FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant(auth.uid()));

CREATE POLICY "System update notifications" ON notifications
FOR UPDATE USING (recipient_id = auth.uid());

-- Feature Flags: Enable RLS and allow all authenticated users to view
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users view feature flags" ON feature_flags
FOR SELECT TO authenticated USING (true);