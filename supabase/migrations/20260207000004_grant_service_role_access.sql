-- Grant service_role full access to profiles table to allow admin operations
-- This is required for migrations and admin API calls to work correctly

-- Ensure service role can bypass RLS
GRANT ALL ON "public"."profiles" TO service_role;

-- Also grant on tenant_subscription for completeness  
GRANT ALL ON "public"."tenant_subscription" TO service_role;
GRANT ALL ON "public"."notifications" TO service_role;
