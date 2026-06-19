-- Wave D — "misc" subsystem backing tables.
--
-- This additive migration creates the tenant-scoped tables that back a cluster of
-- otherwise-404 portal/backend endpoints spanning imports, TVET equipment,
-- calendar RSVP/reminders, academic enrollment history, guardian verification,
-- bulk enrollment jobs, admin allowlists, security ops, messaging consent, SMS
-- templates, saved report templates, predictive-risk alerts and fee households.
--
-- Every table mirrors the project RLS pattern from
-- 20260607193000_inventory_items.sql: tenant_id NOT NULL → tenants(id), RLS
-- enabled, a single FOR ALL policy keyed on
-- (tenant_id = get_user_tenant_id()) OR is_platform_admin(), and indexes on
-- tenant_id plus every FK / lookup / created_at column. tenant_id is always
-- resolved from the JWT on the backend, never trusted from the client.
--
-- Endpoints unblocked (one per backing table):
--   course_units                    POST /imports/course-units
--   tvet_equipment                  GET  /tvet/equipment
--   tvet_equipment_maintenance      POST /tvet/equipment/:equipmentId/maintenance
--   event_attendees                 POST/GET /calendar/events/:eventId/attendees,
--                                   PATCH /events/attendees/:attendeeId
--   event_reminders                 POST /events/:eventId/reminders,
--                                   DELETE /events/reminders/:reminderId
--   enrollment_history              POST /academic/enrollment/{transfer,repeat,exit}
--   parent_verifications            POST /guardians/verify (+ otp send/validate)
--   batch_operations                GET/POST /enrollments/batch-operations,
--                                   POST /enrollments/batch-operations/:id/cancel
--   email_whitelist                 GET/POST/DELETE /admin/email-whitelist[/:id]
--   contract_overrides              GET/POST/PATCH/DELETE /admin/contract-overrides
--   security_error_logs             GET/POST /security/error-logs,
--                                   POST /security/error-logs/:errorId/resolve
--   ip_whitelist                    GET/POST/DELETE /security/ip-whitelist[/:id]
--   user_phone_verifications        POST /auth/otp/mark-phone-verified
--   message_opt_ins                 POST /messages/opt-ins/:userId
--   sms_templates                   GET/POST/PATCH/DELETE /sms/templates[/:id]
--   report_templates                GET/POST/PATCH/DELETE /reports/templates[/:id]
--   risk_alerts                     POST /analytics/risk/alerts/:id/{acknowledge,resolve,dismiss}
--   household_students              POST /finance/households/:householdId/students
--   message_recipients (ALTER)      POST /communication/messages/:id/archive

-- ============================================================================
-- course_units — bulk-imported general course units (resolve course by code)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.course_units (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  course_id    uuid NOT NULL,
  unit_code    text NOT NULL,
  unit_name    text NOT NULL,
  credits      integer,
  description  text,
  order_number integer,
  deleted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.course_units ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='course_units_tenant_iso' AND polrelid='public.course_units'::regclass) THEN
    CREATE POLICY course_units_tenant_iso ON public.course_units
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_course_units_tenant     ON public.course_units(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_units_course     ON public.course_units(course_id);
CREATE INDEX IF NOT EXISTS idx_course_units_created_at ON public.course_units(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_units_deleted_at ON public.course_units(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- tvet_equipment — TVET workshop equipment register (parent)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tvet_equipment (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  workshop_id uuid,
  name        text NOT NULL,
  asset_code  text NOT NULL,
  status      text NOT NULL DEFAULT 'operational',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_equipment ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_equipment_tenant_iso' AND polrelid='public.tvet_equipment'::regclass) THEN
    CREATE POLICY tvet_equipment_tenant_iso ON public.tvet_equipment
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_equipment_tenant     ON public.tvet_equipment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_workshop   ON public.tvet_equipment(workshop_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_status     ON public.tvet_equipment(status);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_created_at ON public.tvet_equipment(created_at DESC);

-- ============================================================================
-- tvet_equipment_maintenance — maintenance events (child → tvet_equipment)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tvet_equipment_maintenance (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES public.tvet_equipment(id) ON DELETE CASCADE,
  notes        text NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_equipment_maintenance ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_equipment_maintenance_tenant_iso' AND polrelid='public.tvet_equipment_maintenance'::regclass) THEN
    CREATE POLICY tvet_equipment_maintenance_tenant_iso ON public.tvet_equipment_maintenance
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_tenant     ON public.tvet_equipment_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_equipment  ON public.tvet_equipment_maintenance(equipment_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_created_at ON public.tvet_equipment_maintenance(created_at DESC);

-- ============================================================================
-- event_attendees — RSVP/attendance roster per calendar_event
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.event_attendees (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id        uuid NOT NULL,
  user_id         uuid,
  attendee_type   text NOT NULL,
  response_status text,
  attended        boolean NOT NULL DEFAULT false,
  responded_at    timestamptz,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.event_attendees ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='event_attendees_tenant_iso' AND polrelid='public.event_attendees'::regclass) THEN
    CREATE POLICY event_attendees_tenant_iso ON public.event_attendees
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_attendees_tenant     ON public.event_attendees(tenant_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_event      ON public.event_attendees(event_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_user       ON public.event_attendees(user_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_created_at ON public.event_attendees(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_attendees_deleted_at ON public.event_attendees(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- event_reminders — per-event reminders
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.event_reminders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id   uuid NOT NULL,
  remind_at  timestamptz NOT NULL,
  channel    text NOT NULL,
  sent       boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.event_reminders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='event_reminders_tenant_iso' AND polrelid='public.event_reminders'::regclass) THEN
    CREATE POLICY event_reminders_tenant_iso ON public.event_reminders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_reminders_tenant     ON public.event_reminders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_event_reminders_event      ON public.event_reminders(event_id);
CREATE INDEX IF NOT EXISTS idx_event_reminders_created_at ON public.event_reminders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_reminders_deleted_at ON public.event_reminders(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- enrollment_history — class-placement history (transfer/repeat/exit)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.enrollment_history (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id             uuid NOT NULL,
  class_id               uuid NOT NULL,
  enrolled_at            timestamptz NOT NULL,
  exited_at              timestamptz,
  is_repeat              boolean NOT NULL DEFAULT false,
  is_transfer            boolean NOT NULL DEFAULT false,
  exit_reason            text,
  transfer_from_class_id uuid,
  house                  text,
  deleted_at             timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enrollment_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='enrollment_history_tenant_iso' AND polrelid='public.enrollment_history'::regclass) THEN
    CREATE POLICY enrollment_history_tenant_iso ON public.enrollment_history
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_enrollment_history_tenant     ON public.enrollment_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_student    ON public.enrollment_history(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_class      ON public.enrollment_history(class_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_created_at ON public.enrollment_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_deleted_at ON public.enrollment_history(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- parent_verifications — guardian↔student OTP verification
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.security_error_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id     uuid,
  error_type  text NOT NULL,
  severity    text NOT NULL,
  message     text NOT NULL,
  stack_trace text,
  context     jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved    boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_error_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='security_error_logs_tenant_iso' AND polrelid='public.security_error_logs'::regclass) THEN
    CREATE POLICY security_error_logs_tenant_iso ON public.security_error_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_security_error_logs_tenant     ON public.security_error_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_user       ON public.security_error_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_resolved   ON public.security_error_logs(resolved);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_created_at ON public.security_error_logs(created_at DESC);

-- ============================================================================
-- ip_whitelist — allowlisted IPs per tenant
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_phone_verifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL,
  phone       text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_phone_verifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='user_phone_verifications_tenant_iso' AND polrelid='public.user_phone_verifications'::regclass) THEN
    CREATE POLICY user_phone_verifications_tenant_iso ON public.user_phone_verifications
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_tenant     ON public.user_phone_verifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_user       ON public.user_phone_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_created_at ON public.user_phone_verifications(created_at DESC);

-- ============================================================================
-- message_opt_ins — per-user messaging-channel consent
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.household_students (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL,
  deleted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.household_students ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='household_students_tenant_iso' AND polrelid='public.household_students'::regclass) THEN
    CREATE POLICY household_students_tenant_iso ON public.household_students
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_household_students_tenant     ON public.household_students(tenant_id);
CREATE INDEX IF NOT EXISTS idx_household_students_household  ON public.household_students(household_id);
CREATE INDEX IF NOT EXISTS idx_household_students_student    ON public.household_students(student_id);
CREATE INDEX IF NOT EXISTS idx_household_students_created_at ON public.household_students(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_household_students_deleted_at ON public.household_students(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- message_recipients — extend existing table with per-recipient archive stamp
-- (spec explicitly: ALTER message_recipients ADD archived_at, no new table)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
             WHERE table_schema='public' AND table_name='message_recipients') THEN
    ALTER TABLE public.message_recipients ADD COLUMN IF NOT EXISTS archived_at timestamptz;
    CREATE INDEX IF NOT EXISTS idx_message_recipients_archived_at
      ON public.message_recipients(archived_at) WHERE archived_at IS NOT NULL;
  END IF;
END $$;
