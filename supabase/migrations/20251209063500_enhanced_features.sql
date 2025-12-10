-- Phase 3.2-3.5: Enhanced Features Migration
-- Adds: Transport module, Timetable enhancements, Parent portal features

-- =====================================================
-- 1. Transport Routes Table
-- =====================================================

DROP TABLE IF EXISTS "public"."transport_routes" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."transport_routes" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "description" text,
    "vehicle_number" text,
    "driver_name" text,
    "driver_phone" text,
    "conductor_name" text,
    "conductor_phone" text,
    "capacity" integer DEFAULT 30,
    "current_passengers" integer DEFAULT 0,
    "monthly_fee" numeric(12,2) DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_route_name" UNIQUE ("tenant_id", "name")
);

ALTER TABLE "public"."transport_routes" OWNER TO "postgres";

-- =====================================================
-- 2. Route Stops (Pickup/Dropoff Points)
-- =====================================================

DROP TABLE IF EXISTS "public"."route_stops" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."route_stops" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "route_id" uuid NOT NULL REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "address" text,
    "latitude" numeric(10,8),
    "longitude" numeric(11,8),
    "pickup_time" time,
    "dropoff_time" time,
    "stop_order" integer DEFAULT 0,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."route_stops" OWNER TO "postgres";

-- =====================================================
-- 3. Student Transport Assignments
-- =====================================================

DROP TABLE IF EXISTS "public"."student_transport" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."student_transport" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "route_id" uuid NOT NULL REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE,
    "pickup_stop_id" uuid REFERENCES "public"."route_stops"("id") ON DELETE SET NULL,
    "dropoff_stop_id" uuid REFERENCES "public"."route_stops"("id") ON DELETE SET NULL,
    "uses_morning" boolean DEFAULT true,
    "uses_afternoon" boolean DEFAULT true,
    "start_date" date DEFAULT CURRENT_DATE,
    "end_date" date,
    "is_active" boolean DEFAULT true,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_student_transport" UNIQUE ("student_id", "route_id")
);

ALTER TABLE "public"."student_transport" OWNER TO "postgres";

-- =====================================================
-- 4. Timetable Conflict Detection
-- =====================================================

DROP TABLE IF EXISTS "public"."timetable_conflicts" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."timetable_conflicts" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "conflict_type" text NOT NULL CHECK (conflict_type IN ('teacher_double_booking', 'room_conflict', 'class_overlap')),
    "severity" text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'error')),
    "description" text NOT NULL,
    
    -- Related entities
    "timetable_entry_1_id" uuid,
    "timetable_entry_2_id" uuid,
    "teacher_id" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "room_id" uuid,
    
    -- Conflict details
    "day_of_week" integer,
    "start_time" time,
    "end_time" time,
    
    -- Resolution
    "status" text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'ignored')),
    "resolved_by" uuid REFERENCES "public"."profiles"("id"),
    "resolved_at" timestamptz,
    "resolution_notes" text,
    
    "detected_at" timestamptz DEFAULT now(),
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."timetable_conflicts" OWNER TO "postgres";

-- =====================================================
-- 5. Substitute Teacher Assignments
-- =====================================================

DROP TABLE IF EXISTS "public"."substitute_assignments" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."substitute_assignments" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "original_teacher_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "substitute_teacher_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "class_id" uuid REFERENCES "public"."class_sections"("id") ON DELETE SET NULL,
    "subject_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL,
    "start_date" date NOT NULL,
    "end_date" date NOT NULL,
    "reason" text,
    "notify_students" boolean DEFAULT true,
    "notify_parents" boolean DEFAULT false,
    "status" text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'active', 'completed', 'cancelled')),
    "approved_by" uuid REFERENCES "public"."profiles"("id"),
    "approved_at" timestamptz,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."substitute_assignments" OWNER TO "postgres";

-- =====================================================
-- 6. Parent-Teacher Conversations
-- =====================================================

DROP TABLE IF EXISTS "public"."parent_teacher_conversations" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."parent_teacher_conversations" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "parent_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "teacher_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "student_id" uuid REFERENCES "public"."students"("id") ON DELETE SET NULL,
    "subject_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL,
    "subject_line" text,
    "status" text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'archived')),
    "last_message_at" timestamptz DEFAULT now(),
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."parent_teacher_conversations" OWNER TO "postgres";

DROP TABLE IF EXISTS "public"."conversation_messages" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."conversation_messages" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "conversation_id" uuid NOT NULL REFERENCES "public"."parent_teacher_conversations"("id") ON DELETE CASCADE,
    "sender_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "message" text NOT NULL,
    "attachments" jsonb DEFAULT '[]'::jsonb,
    "is_read" boolean DEFAULT false,
    "read_at" timestamptz,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."conversation_messages" OWNER TO "postgres";

-- =====================================================
-- 7. Custom Report Templates
-- =====================================================

DROP TABLE IF EXISTS "public"."report_templates" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."report_templates" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "description" text,
    "report_type" text NOT NULL CHECK (report_type IN ('attendance', 'grades', 'fees', 'students', 'custom')),
    "data_sources" text[] NOT NULL DEFAULT ARRAY['students']::text[],
    "columns" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "filters" jsonb DEFAULT '{}'::jsonb,
    "grouping" jsonb DEFAULT '[]'::jsonb,
    "sorting" jsonb DEFAULT '[]'::jsonb,
    "export_formats" text[] DEFAULT ARRAY['pdf', 'excel']::text[],
    "is_public" boolean DEFAULT false, -- Available to all users in tenant
    "created_by" uuid REFERENCES "public"."profiles"("id"),
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_report_name" UNIQUE ("tenant_id", "name")
);

ALTER TABLE "public"."report_templates" OWNER TO "postgres";

-- =====================================================
-- 8. Indexes
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_transport_routes_tenant" ON "public"."transport_routes" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_route_stops_route" ON "public"."route_stops" ("route_id");
CREATE INDEX IF NOT EXISTS "idx_student_transport_student" ON "public"."student_transport" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_student_transport_route" ON "public"."student_transport" ("route_id");
CREATE INDEX IF NOT EXISTS "idx_timetable_conflicts_tenant" ON "public"."timetable_conflicts" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_timetable_conflicts_status" ON "public"."timetable_conflicts" ("status") WHERE "status" = 'active';
CREATE INDEX IF NOT EXISTS "idx_substitute_assignments_tenant" ON "public"."substitute_assignments" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_substitute_assignments_dates" ON "public"."substitute_assignments" ("start_date", "end_date");
CREATE INDEX IF NOT EXISTS "idx_conversations_parent" ON "public"."parent_teacher_conversations" ("parent_id");
CREATE INDEX IF NOT EXISTS "idx_conversations_teacher" ON "public"."parent_teacher_conversations" ("teacher_id");
CREATE INDEX IF NOT EXISTS "idx_conversation_messages_conv" ON "public"."conversation_messages" ("conversation_id");
CREATE INDEX IF NOT EXISTS "idx_report_templates_tenant" ON "public"."report_templates" ("tenant_id");

-- =====================================================
-- 9. Row Level Security Policies
-- =====================================================

ALTER TABLE "public"."transport_routes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."route_stops" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."student_transport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."timetable_conflicts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."substitute_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."parent_teacher_conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."conversation_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."report_templates" ENABLE ROW LEVEL SECURITY;

-- Transport: Admin and teachers can manage, parents can view their children's routes
DROP POLICY IF EXISTS "transport_routes_tenant_isolation" ON "public"."transport_routes";
CREATE POLICY "transport_routes_tenant_isolation" ON "public"."transport_routes"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "route_stops_tenant_isolation" ON "public"."route_stops";
CREATE POLICY "route_stops_tenant_isolation" ON "public"."route_stops"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "student_transport_tenant_isolation" ON "public"."student_transport";
CREATE POLICY "student_transport_tenant_isolation" ON "public"."student_transport"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "student_transport_parent_view" ON "public"."student_transport";
CREATE POLICY "student_transport_parent_view" ON "public"."student_transport"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.parent_student_links psl
            JOIN public.parents p ON p.id = psl.parent_id
            WHERE psl.student_id = student_transport.student_id
            AND p.profile_id = auth.uid()
        )
    );

-- Timetable conflicts: Staff only
DROP POLICY IF EXISTS "timetable_conflicts_tenant_isolation" ON "public"."timetable_conflicts";
CREATE POLICY "timetable_conflicts_tenant_isolation" ON "public"."timetable_conflicts"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "timetable_conflicts_staff_access" ON "public"."timetable_conflicts";
CREATE POLICY "timetable_conflicts_staff_access" ON "public"."timetable_conflicts"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = timetable_conflicts.tenant_id
        )
    );

-- Substitute assignments
DROP POLICY IF EXISTS "substitute_assignments_tenant_isolation" ON "public"."substitute_assignments";
CREATE POLICY "substitute_assignments_tenant_isolation" ON "public"."substitute_assignments"
    USING (tenant_id = public.current_tenant_id());

-- Conversations: Participants only
DROP POLICY IF EXISTS "conversations_tenant_isolation" ON "public"."parent_teacher_conversations";
CREATE POLICY "conversations_tenant_isolation" ON "public"."parent_teacher_conversations"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "conversations_participant_access" ON "public"."parent_teacher_conversations";
CREATE POLICY "conversations_participant_access" ON "public"."parent_teacher_conversations"
    FOR ALL USING (parent_id = auth.uid() OR teacher_id = auth.uid());

DROP POLICY IF EXISTS "messages_tenant_isolation" ON "public"."conversation_messages";
CREATE POLICY "messages_tenant_isolation" ON "public"."conversation_messages"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "messages_participant_access" ON "public"."conversation_messages";
CREATE POLICY "messages_participant_access" ON "public"."conversation_messages"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.parent_teacher_conversations c
            WHERE c.id = conversation_id 
            AND (c.parent_id = auth.uid() OR c.teacher_id = auth.uid())
        )
    );

-- Report templates
DROP POLICY IF EXISTS "report_templates_tenant_isolation" ON "public"."report_templates";
CREATE POLICY "report_templates_tenant_isolation" ON "public"."report_templates"
    USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "report_templates_access" ON "public"."report_templates";
CREATE POLICY "report_templates_access" ON "public"."report_templates"
    FOR SELECT USING (
        is_public = true 
        OR created_by = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = report_templates.tenant_id
        )
    );

-- =====================================================
-- 10. Timetable Conflict Detection Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.detect_timetable_conflicts(p_tenant_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_conflict_count integer := 0;
BEGIN
    -- Detect teacher double-bookings
    INSERT INTO public.timetable_conflicts (
        tenant_id, conflict_type, severity, description,
        timetable_entry_1_id, timetable_entry_2_id, teacher_id,
        day_of_week, start_time, end_time
    )
    SELECT 
        t1.tenant_id,
        'teacher_double_booking',
        'error',
        format('Teacher has overlapping classes: %s (%s) and %s (%s)',
            c1.name, s1.name, c2.name, s2.name),
        t1.id,
        t2.id,
        t1.teacher_id,
        t1.day_of_week,
        t1.start_time,
        t1.end_time
    FROM public.timetable t1
    JOIN public.timetable t2 ON t1.teacher_id = t2.teacher_id 
        AND t1.id < t2.id
        AND t1.day_of_week = t2.day_of_week
        AND t1.start_time < t2.end_time 
        AND t1.end_time > t2.start_time
    JOIN public.class_sections c1 ON c1.id = t1.class_id
    JOIN public.class_sections c2 ON c2.id = t2.class_id
    JOIN public.courses s1 ON s1.id = t1.subject_id
    JOIN public.courses s2 ON s2.id = t2.subject_id
    WHERE t1.tenant_id = p_tenant_id
    AND NOT EXISTS (
        SELECT 1 FROM public.timetable_conflicts tc
        WHERE tc.tenant_id = p_tenant_id
        AND tc.timetable_entry_1_id = t1.id
        AND tc.timetable_entry_2_id = t2.id
        AND tc.status = 'active'
    );
    
    GET DIAGNOSTICS v_conflict_count = ROW_COUNT;
    
    RETURN v_conflict_count;
END;
$$;

-- =====================================================
-- 11. Grants
-- =====================================================

GRANT ALL ON TABLE "public"."transport_routes" TO "authenticated";
GRANT ALL ON TABLE "public"."transport_routes" TO "service_role";
GRANT ALL ON TABLE "public"."route_stops" TO "authenticated";
GRANT ALL ON TABLE "public"."route_stops" TO "service_role";
GRANT ALL ON TABLE "public"."student_transport" TO "authenticated";
GRANT ALL ON TABLE "public"."student_transport" TO "service_role";
GRANT ALL ON TABLE "public"."timetable_conflicts" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_conflicts" TO "service_role";
GRANT ALL ON TABLE "public"."substitute_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."substitute_assignments" TO "service_role";
GRANT ALL ON TABLE "public"."parent_teacher_conversations" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_teacher_conversations" TO "service_role";
GRANT ALL ON TABLE "public"."conversation_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."conversation_messages" TO "service_role";
GRANT ALL ON TABLE "public"."report_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."report_templates" TO "service_role";
GRANT EXECUTE ON FUNCTION public.detect_timetable_conflicts(uuid) TO "authenticated";
GRANT EXECUTE ON FUNCTION public.detect_timetable_conflicts(uuid) TO "service_role";
