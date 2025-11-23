-- Comprehensive Database Schema Alignment - Batch 5
-- Creating missing tables and adding more columns

-- Create fee_types table
CREATE TABLE IF NOT EXISTS public.fee_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  description text,
  category text,
  is_recurring boolean DEFAULT false,
  default_amount numeric(10,2),
  is_mandatory boolean DEFAULT true,
  applies_to_levels text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, code)
);

CREATE INDEX idx_fee_types_tenant_school ON public.fee_types(tenant_id, school_id);
CREATE INDEX idx_fee_types_category ON public.fee_types(category);

ALTER TABLE public.fee_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY fee_types_tenant_isolation ON public.fee_types
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create student_fees table
CREATE TABLE IF NOT EXISTS public.student_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_type_id uuid NOT NULL REFERENCES public.fee_types(id),
  amount numeric(10,2) NOT NULL,
  discount_amount numeric(10,2) DEFAULT 0,
  term_id uuid REFERENCES public.terms(id),
  academic_year_id uuid REFERENCES public.academic_years(id),
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_student_fees_student ON public.student_fees(student_id);
CREATE INDEX idx_student_fees_term ON public.student_fees(term_id);
CREATE INDEX idx_student_fees_status ON public.student_fees(status);

ALTER TABLE public.student_fees ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_fees_access ON public.student_fees
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = student_fees.student_id
      AND p.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create fee_waivers table
CREATE TABLE IF NOT EXISTS public.fee_waivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_type_id uuid REFERENCES public.fee_types(id),
  waiver_type text NOT NULL,
  waiver_percentage numeric(5,2),
  waiver_amount numeric(10,2),
  reason text NOT NULL,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  valid_from date NOT NULL,
  valid_until date,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_fee_waivers_student ON public.fee_waivers(student_id);
CREATE INDEX idx_fee_waivers_status ON public.fee_waivers(status);

ALTER TABLE public.fee_waivers ENABLE ROW LEVEL SECURITY;

CREATE POLICY fee_waivers_tenant_isolation ON public.fee_waivers
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create scholarships table
CREATE TABLE IF NOT EXISTS public.scholarships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  scholarship_type text NOT NULL,
  coverage_percentage numeric(5,2),
  coverage_amount numeric(10,2),
  criteria jsonb DEFAULT '{}'::jsonb,
  slots_available integer,
  slots_awarded integer DEFAULT 0,
  valid_from date NOT NULL,
  valid_until date,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_scholarships_tenant_school ON public.scholarships(tenant_id, school_id);
CREATE INDEX idx_scholarships_status ON public.scholarships(status);

ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;

CREATE POLICY scholarships_tenant_isolation ON public.scholarships
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create student_scholarships table
CREATE TABLE IF NOT EXISTS public.student_scholarships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  scholarship_id uuid NOT NULL REFERENCES public.scholarships(id),
  awarded_date date NOT NULL,
  awarded_by uuid REFERENCES auth.users(id),
  start_date date NOT NULL,
  end_date date,
  status text DEFAULT 'active',
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_student_scholarships_student ON public.student_scholarships(student_id);
CREATE INDEX idx_student_scholarships_scholarship ON public.student_scholarships(scholarship_id);
CREATE INDEX idx_student_scholarships_status ON public.student_scholarships(status);

ALTER TABLE public.student_scholarships ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_scholarships_access ON public.student_scholarships
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = student_scholarships.student_id
      AND p.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create transport_routes table
CREATE TABLE IF NOT EXISTS public.transport_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  route_name text NOT NULL,
  route_code text NOT NULL,
  description text,
  pickup_points jsonb DEFAULT '[]'::jsonb,
  driver_name text,
  driver_phone text,
  vehicle_number text,
  vehicle_capacity integer,
  monthly_fee numeric(10,2),
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, route_code)
);

CREATE INDEX idx_transport_routes_tenant_school ON public.transport_routes(tenant_id, school_id);
CREATE INDEX idx_transport_routes_status ON public.transport_routes(status);

ALTER TABLE public.transport_routes ENABLE ROW LEVEL SECURITY;

CREATE POLICY transport_routes_tenant_isolation ON public.transport_routes
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create student_transport table
CREATE TABLE IF NOT EXISTS public.student_transport (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES public.transport_routes(id),
  pickup_point text NOT NULL,
  start_date date NOT NULL,
  end_date date,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_student_transport_student ON public.student_transport(student_id);
CREATE INDEX idx_student_transport_route ON public.student_transport(route_id);
CREATE INDEX idx_student_transport_status ON public.student_transport(status);

ALTER TABLE public.student_transport ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_transport_access ON public.student_transport
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = student_transport.student_id
      AND p.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create hostel_blocks table
CREATE TABLE IF NOT EXISTS public.hostel_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  block_name text NOT NULL,
  block_code text NOT NULL,
  gender text,
  capacity integer NOT NULL,
  occupied integer DEFAULT 0,
  warden_name text,
  warden_phone text,
  facilities text[],
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, block_code)
);

CREATE INDEX idx_hostel_blocks_tenant_school ON public.hostel_blocks(tenant_id, school_id);
CREATE INDEX idx_hostel_blocks_gender ON public.hostel_blocks(gender);
CREATE INDEX idx_hostel_blocks_status ON public.hostel_blocks(status);

ALTER TABLE public.hostel_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY hostel_blocks_tenant_isolation ON public.hostel_blocks
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create hostel_rooms table
CREATE TABLE IF NOT EXISTS public.hostel_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id uuid NOT NULL REFERENCES public.hostel_blocks(id) ON DELETE CASCADE,
  room_number text NOT NULL,
  room_type text,
  capacity integer NOT NULL,
  occupied integer DEFAULT 0,
  floor_number integer,
  amenities text[],
  status text DEFAULT 'available',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_hostel_rooms_block ON public.hostel_rooms(block_id);
CREATE INDEX idx_hostel_rooms_status ON public.hostel_rooms(status);

ALTER TABLE public.hostel_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY hostel_rooms_access ON public.hostel_rooms
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.hostel_blocks hb
      WHERE hb.id = hostel_rooms.block_id
      AND hb.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create student_hostel table
CREATE TABLE IF NOT EXISTS public.student_hostel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.hostel_rooms(id),
  bed_number text,
  check_in_date date NOT NULL,
  check_out_date date,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_student_hostel_student ON public.student_hostel(student_id);
CREATE INDEX idx_student_hostel_room ON public.student_hostel(room_id);
CREATE INDEX idx_student_hostel_status ON public.student_hostel(status);

ALTER TABLE public.student_hostel ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_hostel_access ON public.student_hostel
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = student_hostel.student_id
      AND p.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create clubs table
CREATE TABLE IF NOT EXISTS public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  description text,
  category text,
  patron_id uuid REFERENCES public.staff(id),
  meeting_schedule text,
  max_members integer,
  current_members integer DEFAULT 0,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, code)
);

CREATE INDEX idx_clubs_tenant_school ON public.clubs(tenant_id, school_id);
CREATE INDEX idx_clubs_patron ON public.clubs(patron_id);
CREATE INDEX idx_clubs_status ON public.clubs(status);

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;

CREATE POLICY clubs_tenant_isolation ON public.clubs
  FOR ALL USING (tenant_id = public.get_user_tenant(auth.uid()));

-- Create student_clubs table
CREATE TABLE IF NOT EXISTS public.student_clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES public.clubs(id),
  join_date date NOT NULL,
  position text,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_student_clubs_student ON public.student_clubs(student_id);
CREATE INDEX idx_student_clubs_club ON public.student_clubs(club_id);
CREATE INDEX idx_student_clubs_status ON public.student_clubs(status);

ALTER TABLE public.student_clubs ENABLE ROW LEVEL SECURITY;

CREATE POLICY student_clubs_access ON public.student_clubs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = student_clubs.student_id
      AND p.tenant_id = public.get_user_tenant(auth.uid())
    )
  );

-- Create updated_at triggers for new tables
CREATE TRIGGER update_fee_types_updated_at BEFORE UPDATE ON public.fee_types
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_fees_updated_at BEFORE UPDATE ON public.student_fees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_fee_waivers_updated_at BEFORE UPDATE ON public.fee_waivers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_scholarships_updated_at BEFORE UPDATE ON public.scholarships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_scholarships_updated_at BEFORE UPDATE ON public.student_scholarships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON public.transport_routes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_transport_updated_at BEFORE UPDATE ON public.student_transport
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_hostel_blocks_updated_at BEFORE UPDATE ON public.hostel_blocks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_hostel_rooms_updated_at BEFORE UPDATE ON public.hostel_rooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_hostel_updated_at BEFORE UPDATE ON public.student_hostel
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_clubs_updated_at BEFORE UPDATE ON public.clubs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_clubs_updated_at BEFORE UPDATE ON public.student_clubs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();