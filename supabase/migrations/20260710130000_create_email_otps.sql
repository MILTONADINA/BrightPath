-- Migration: email OTP storage for the email-verification edge functions.
--
-- Problem: the email-OTP cluster
--   * send-email-otp          (generates a 6-digit code, SHA-256-hashes it,
--                              INSERTs { email, otp, expires_at }, counts recent
--                              rows for the per-recipient rate limit)
--   * verify-email-otp        (looks up the row by email + otp hash where
--                              used=false and expires_at>now(), then UPDATEs
--                              used=true)
--   * send-verification-email (genuine-record check + per-recipient rate limit,
--                              same email_otps rows)
-- all read and write `public.email_otps`, but NO current migration creates it
-- (`grep -rln email_otps supabase/migrations` = 0). An earlier migration
-- (20251209064500_email_otps.sql) was deleted during a branch cleanup, so on a
-- fresh/rebuilt database the first write in send-email-otp fails at PostgREST
-- (relation does not exist), the function's catch block returns HTTP 500
-- "Failed to send OTP", and email verification is dead end-to-end.
--
-- Solution: recreate the table with the EXACT column shape the three functions
-- expect. This is NOT a verbatim restore of the deleted migration: the verifier
-- gates on `.eq("used", false)` / `.update({ used: true })`, so the consumed
-- boolean column is `used` (the deleted migration named it `verified`). Only the
-- columns the functions actually touch are kept.
--
-- Column contract (derived from the edge functions):
--   id          — uuid pk; verify-email-otp targets `.eq("id", otpRecord.id)`.
--   email       — lower-cased recipient; every lookup/count filters on it.
--   otp         — SHA-256 hex hash of the 6-digit code (never plaintext).
--   expires_at  — 10-minute TTL; verifiers reject expired rows (expires_at>now).
--   used        — false until consumed; verify flips it to true (single-use).
--   created_at  — window anchor for the per-recipient rate-limit counts.

CREATE TABLE IF NOT EXISTS "public"."email_otps" (
    "id"         uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    "email"      text        NOT NULL,
    "otp"        text        NOT NULL,
    "expires_at" timestamptz NOT NULL,
    "used"       boolean     NOT NULL DEFAULT false,
    "created_at" timestamptz NOT NULL DEFAULT now()
);

-- Lookups filter by email (+ otp hash) and count rows in a recent time window;
-- verifiers also order by created_at. These indexes keep both paths cheap.
CREATE INDEX IF NOT EXISTS "idx_email_otps_email" ON "public"."email_otps" ("email");
CREATE INDEX IF NOT EXISTS "idx_email_otps_email_created_at" ON "public"."email_otps" ("email", "created_at");
CREATE INDEX IF NOT EXISTS "idx_email_otps_expires_at" ON "public"."email_otps" ("expires_at");

-- RLS enabled and deny-by-default for anon/authenticated. Only the edge functions
-- (service_role) ever read/write OTP hashes; no client should see them. The
-- service_role policy plus grant is the sole access path.
ALTER TABLE "public"."email_otps" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_otps_service_role" ON "public"."email_otps";
CREATE POLICY "email_otps_service_role" ON "public"."email_otps"
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

GRANT ALL ON TABLE "public"."email_otps" TO "service_role";
