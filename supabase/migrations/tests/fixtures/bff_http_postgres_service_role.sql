-- Hermetic PostgreSQL-test fixture only (ADR-005 BFF HTTP proof, gate [17]).
-- Supabase's platform grants the backend service role access to application
-- tables outside the migration ledger. Apply that minimal contract after the
-- applied-ledger replay and BEFORE the pending BFF migration, so the BFF
-- migration's own explicit revocations and grants remain authoritative for its
-- private tables and routines. The backend then connects with
-- `role=service_role`, exactly as the store proof does. Never run this against
-- a shared or remote database.

BEGIN;

GRANT USAGE ON SCHEMA public, auth TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT ON auth.users TO service_role;

COMMIT;
