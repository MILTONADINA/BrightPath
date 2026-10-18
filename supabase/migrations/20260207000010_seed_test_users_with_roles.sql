-- NEUTRALISED 2026-08-25 — SECURITY INCIDENT. This migration is now a NO-OP.
--
-- WHAT IT USED TO DO
-- It created or reactivated a hard-coded Demo tenant, then granted role=admin
-- to every profile that happened to have no user_roles row. A NULL-tenant
-- profile was silently attached to the Demo tenant. This was a production-wide
-- authorization mutation disguised as an E2E fixture.
--
-- WHY IT IS NOT REVERSED IN BULK
-- The original rows carry no provenance that can distinguish this seed from a
-- later legitimate admin grant. Guessing would revoke real administrators.
-- The unsafe replay source is therefore neutralised here; the separately
-- identifiable unscoped platform-admin grant from the same incident is revoked
-- by 20260825143000_revoke_retired_test_platform_admin_grant.sql.
--
-- Test tenants and roles already live in scripts/dev-seed/test-users.local.sql,
-- outside the migration queue. Do not restore role seeding here; gate [16]
-- enforces INV-SEC-001.

SELECT 1 WHERE false;
