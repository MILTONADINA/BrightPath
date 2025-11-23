-- Batch 7: Fix Critical Type Mismatches and Missing Columns

-- Fix guardians table - allow nullable email and phone for flexibility
ALTER TABLE public.guardians 
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL;

-- Add missing columns to security_audit_log
ALTER TABLE public.security_audit_log
  ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'security_event',
  ADD COLUMN IF NOT EXISTS url TEXT,
  ADD COLUMN IF NOT EXISTS screen_resolution TEXT;

-- Update otp_verifications to fix nullability issues
ALTER TABLE public.otp_verifications
  ALTER COLUMN attempts SET DEFAULT 0,
  ALTER COLUMN attempts SET NOT NULL;

-- Add missing columns to reauth_sessions if not exists
ALTER TABLE public.reauth_sessions
  ADD COLUMN IF NOT EXISTS reason TEXT,
  ADD COLUMN IF NOT EXISTS ip_address TEXT,
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add missing columns to impersonation_sessions
ALTER TABLE public.impersonation_sessions
  ADD COLUMN IF NOT EXISTS reason TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add missing columns to username_identities
ALTER TABLE public.username_identities
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0;

-- Create comprehensive indexes for security tables
CREATE INDEX IF NOT EXISTS idx_security_audit_log_event_type ON public.security_audit_log(event_type);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_tenant_event ON public.security_audit_log(tenant_id, event_type);
CREATE INDEX IF NOT EXISTS idx_otp_verifications_phone ON public.otp_verifications(phone_number);
CREATE INDEX IF NOT EXISTS idx_otp_verifications_expires ON public.otp_verifications(expires_at);
CREATE INDEX IF NOT EXISTS idx_reauth_sessions_user ON public.reauth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_reauth_sessions_expires ON public.reauth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_admin ON public.impersonation_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_target ON public.impersonation_sessions(target_user_id);
CREATE INDEX IF NOT EXISTS idx_username_identities_canonical ON public.username_identities(canonical_username);

-- Add missing columns to profiles for complete user management
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS onboarding_step TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_last_seen ON public.profiles(last_seen_at);

-- Add missing columns to students for comprehensive student management
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS grade_level TEXT,
  ADD COLUMN IF NOT EXISTS section TEXT,
  ADD COLUMN IF NOT EXISTS roll_number TEXT,
  ADD COLUMN IF NOT EXISTS transport_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hostel_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allergies TEXT,
  ADD COLUMN IF NOT EXISTS medications TEXT,
  ADD COLUMN IF NOT EXISTS doctor_name TEXT,
  ADD COLUMN IF NOT EXISTS doctor_phone TEXT,
  ADD COLUMN IF NOT EXISTS insurance_provider TEXT,
  ADD COLUMN IF NOT EXISTS insurance_policy_number TEXT;

CREATE INDEX IF NOT EXISTS idx_students_grade_level ON public.students(grade_level);
CREATE INDEX IF NOT EXISTS idx_students_section ON public.students(section);
CREATE INDEX IF NOT EXISTS idx_students_roll_number ON public.students(roll_number);

-- Add missing columns to staff for comprehensive HR management
ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS position TEXT,
  ADD COLUMN IF NOT EXISTS qualification TEXT,
  ADD COLUMN IF NOT EXISTS experience_years INTEGER,
  ADD COLUMN IF NOT EXISTS joining_date DATE,
  ADD COLUMN IF NOT EXISTS probation_end_date DATE,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS resignation_date DATE,
  ADD COLUMN IF NOT EXISTS termination_date DATE,
  ADD COLUMN IF NOT EXISTS termination_reason TEXT,
  ADD COLUMN IF NOT EXISTS marital_status TEXT,
  ADD COLUMN IF NOT EXISTS spouse_name TEXT,
  ADD COLUMN IF NOT EXISTS number_of_children INTEGER DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_staff_position ON public.staff(position);
CREATE INDEX IF NOT EXISTS idx_staff_is_active ON public.staff(is_active);
CREATE INDEX IF NOT EXISTS idx_staff_joining_date ON public.staff(joining_date);

-- Add comprehensive audit columns to critical tables
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS voided_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS voided_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS void_reason TEXT;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reversed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reversed_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reversal_reason TEXT;

ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS printed_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_printed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS emailed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ;

-- Add missing columns to assessments for complete assessment lifecycle
ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS max_attempts INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS show_correct_answers BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS randomize_questions BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS proctored BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS proctor_id UUID REFERENCES public.profiles(id);

-- Add missing columns to grades for complete grading workflow
ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS grading_rubric_id UUID,
  ADD COLUMN IF NOT EXISTS feedback_text TEXT,
  ADD COLUMN IF NOT EXISTS feedback_audio_url TEXT,
  ADD COLUMN IF NOT EXISTS submission_url TEXT,
  ADD COLUMN IF NOT EXISTS submission_type TEXT,
  ADD COLUMN IF NOT EXISTS late_submission BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS late_penalty NUMERIC(5,2);

-- Add missing columns to attendance_records
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS geolocation POINT,
  ADD COLUMN IF NOT EXISTS device_info JSONB,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

-- Add missing columns to communications
ALTER TABLE public.communications
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_retry_at TIMESTAMPTZ;

-- Add comprehensive notification tracking columns
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS click_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS first_clicked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_clicked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dismissed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS dismissed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_notifications_dismissed ON public.notifications(dismissed);
CREATE INDEX IF NOT EXISTS idx_notifications_click_count ON public.notifications(click_count);

-- Add missing columns to calendar_events
ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS all_day BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS organizer_id UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS max_attendees INTEGER,
  ADD COLUMN IF NOT EXISTS registration_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS registration_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_calendar_events_all_day ON public.calendar_events(all_day);
CREATE INDEX IF NOT EXISTS idx_calendar_events_organizer ON public.calendar_events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_cancelled ON public.calendar_events(cancelled);