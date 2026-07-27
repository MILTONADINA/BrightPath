-- NEUTRALISED 2026-07-27 — see 20260208001000 for the full incident write-up.
--
-- This migration inserted a row directly into auth.users
-- (admin@test.schoolhub, id 498f71d5-...) with email_confirmed_at = now() and
-- granted it school_admin, then seeded a "Test Tenant". Migrations run in
-- PRODUCTION, so it created a real, confirmed, usable login there — verified
-- present in the live database on 2026-07-27 with a 60-char bcrypt hash, i.e. a
-- working password, despite the file inserting an empty one (a later signup or
-- reset populated it; ON CONFLICT DO NOTHING hid that the row already existed).
--
-- The account was neutralised in production (banned_until = 'infinity',
-- password randomised) along with 104 other test accounts. Reversible.
--
-- Emptied rather than deleted so the recorded migration history stays
-- consistent and a fresh `supabase db push` still succeeds — it now creates
-- nothing. Test fixtures belong in scripts/dev-seed/, never here: anything
-- under supabase/migrations must be assumed to run in production.
-- Enforced by gate [16] in scripts/ci-local-gates.sh.

SELECT 1 WHERE false;
