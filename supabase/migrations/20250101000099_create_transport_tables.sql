-- Create Transport Routes Table
CREATE TABLE IF NOT EXISTS public.transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    vehicle_number TEXT,
    driver_name TEXT,
    driver_phone TEXT,
    conductor_name TEXT,
    conductor_phone TEXT,
    capacity INTEGER NOT NULL DEFAULT 0,
    current_passengers INTEGER NOT NULL DEFAULT 0,
    monthly_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Route Stops Table
CREATE TABLE IF NOT EXISTS public.route_stops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES public.transport_routes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT,
    latitude DECIMAL,
    longitude DECIMAL,
    pickup_time TIME,
    dropoff_time TIME,
    stop_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create Student Transport Assignment Table
CREATE TABLE IF NOT EXISTS public.student_transport (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES public.transport_routes(id) ON DELETE CASCADE,
    pickup_stop_id UUID REFERENCES public.route_stops(id),
    dropoff_stop_id UUID REFERENCES public.route_stops(id),
    uses_morning BOOLEAN DEFAULT true,
    uses_afternoon BOOLEAN DEFAULT true,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Fix: ensure tenant_id exists if table was created by older migration
DO $$ 
BEGIN
    -- Transport Routes
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transport_routes' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.transport_routes ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- Route Stops
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'route_stops' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.route_stops ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
    -- Student Transport
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_transport' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.student_transport ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Enable RLS
ALTER TABLE public.transport_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_transport ENABLE ROW LEVEL SECURITY;

-- Create Policies
CREATE POLICY "Users can view transport routes from their tenant"
    ON public.transport_routes FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Admins can manage transport routes"
    ON public.transport_routes FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

-- Similar policies for route_stops and student_transport (implied for brevity in migration file, ideally explicit)
CREATE POLICY "Users can view route stops from their tenant"
    ON public.route_stops FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Admins can manage route stops"
    ON public.route_stops FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Users can view student transport from their tenant"
    ON public.student_transport FOR SELECT
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Admins can manage student transport"
    ON public.student_transport FOR ALL
    USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

-- RPC Functions
CREATE OR REPLACE FUNCTION increment_route_passengers(p_route_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.transport_routes
  SET current_passengers = current_passengers + 1
  WHERE id = p_route_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION decrement_route_passengers(p_route_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.transport_routes
  SET current_passengers = GREATEST(0, current_passengers - 1)
  WHERE id = p_route_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
