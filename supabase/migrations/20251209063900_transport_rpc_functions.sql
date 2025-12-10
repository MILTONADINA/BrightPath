-- Deep Compatibility Fixes Migration
-- Adds missing RPC functions for transport module

-- =====================================================
-- 1. Increment Route Passengers Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.increment_route_passengers(p_route_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.transport_routes
    SET current_passengers = current_passengers + 1,
        updated_at = now()
    WHERE id = p_route_id;
END;
$$;

ALTER FUNCTION public.increment_route_passengers(uuid) OWNER TO postgres;

-- =====================================================
-- 2. Decrement Route Passengers Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.decrement_route_passengers(p_route_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.transport_routes
    SET current_passengers = GREATEST(current_passengers - 1, 0),
        updated_at = now()
    WHERE id = p_route_id;
END;
$$;

ALTER FUNCTION public.decrement_route_passengers(uuid) OWNER TO postgres;

-- =====================================================
-- 3. Grants for RPC functions
-- =====================================================

GRANT EXECUTE ON FUNCTION public.increment_route_passengers(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_route_passengers(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_route_passengers(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_route_passengers(uuid) TO service_role;
