-- Batch 17: Add extensive missing columns (Part 6) - Attendance and session tables

-- Add more attendance_records columns
ALTER TABLE public.attendance_records
ADD COLUMN IF NOT EXISTS ip_address TEXT,
ADD COLUMN IF NOT EXISTS user_agent TEXT,
ADD COLUMN IF NOT EXISTS gps_coordinates POINT,
ADD COLUMN IF NOT EXISTS attendance_mode TEXT DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS biometric_id TEXT,
ADD COLUMN IF NOT EXISTS card_number TEXT,
ADD COLUMN IF NOT EXISTS temperature DECIMAL(4,2),
ADD COLUMN IF NOT EXISTS health_screening_passed BOOLEAN,
ADD COLUMN IF NOT EXISTS health_screening_notes TEXT;

-- Add more attendance_sessions columns
ALTER TABLE public.attendance_sessions
ADD COLUMN IF NOT EXISTS tenant_id UUID,
ADD COLUMN IF NOT EXISTS school_id UUID,
ADD COLUMN IF NOT EXISTS created_by UUID,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN IF NOT EXISTS attendance_type TEXT DEFAULT 'class',
ADD COLUMN IF NOT EXISTS total_students INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS present_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS absent_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS late_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS excused_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS submitted BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;

-- Add foreign keys for attendance_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'attendance_sessions_tenant_id_fkey'
  ) THEN
    ALTER TABLE public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'attendance_sessions_school_id_fkey'
  ) THEN
    ALTER TABLE public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_school_id_fkey 
    FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_attendance_records_attendance_mode ON public.attendance_records(attendance_mode);
CREATE INDEX IF NOT EXISTS idx_attendance_records_biometric ON public.attendance_records(biometric_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_tenant ON public.attendance_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_school ON public.attendance_sessions(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_submitted ON public.attendance_sessions(submitted);

-- Create trigger for attendance_sessions updated_at
DROP TRIGGER IF EXISTS set_attendance_sessions_updated_at ON public.attendance_sessions;
CREATE TRIGGER set_attendance_sessions_updated_at BEFORE UPDATE ON public.attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();