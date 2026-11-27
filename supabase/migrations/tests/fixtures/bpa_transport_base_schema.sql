-- Hermetic test fixture only. The minimal APPLIED-schema prerequisites that
-- 20261020000100_bpa_transport.sql references (tenants, organizations,
-- students, vehicles, routes, trips), reduced to the columns the migration and
-- the transport tests touch. The roles anon, authenticated and service_role are
-- created by the test harness (cluster-global on a real PostgreSQL). Never run
-- this against a shared or remote database.

CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'tenant'
);

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  name text NOT NULL DEFAULT 'school'
);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  admission_number varchar(100) NOT NULL DEFAULT 'A-0',
  deleted_at timestamptz
);

CREATE TABLE public.transport_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  vehicle_registration varchar(50) NOT NULL DEFAULT 'KAA 000A',
  capacity integer NOT NULL
);

CREATE TABLE public.transport_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  route_name varchar(255) NOT NULL DEFAULT 'route'
);

-- The applied shape (20260714091000_create_transport_trips_fuel_logs.sql):
-- vehicle_id is NOT NULL, passengers/time columns as the portal contract.
CREATE TABLE public.transport_trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL
    REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  route_id uuid REFERENCES public.transport_routes(id) ON DELETE SET NULL,
  driver_id uuid,
  trip_date date NOT NULL,
  status text NOT NULL DEFAULT 'scheduled',
  passengers integer
);
