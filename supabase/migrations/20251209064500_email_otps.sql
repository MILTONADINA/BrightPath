-- Email OTPs Table
-- Required by send-email-otp and verify-email-otp Edge Functions

CREATE TABLE IF NOT EXISTS "public"."email_otps" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "email" text NOT NULL,
    "otp" text NOT NULL,
    "purpose" text DEFAULT 'verification',
    "expires_at" timestamptz NOT NULL,
    "verified" boolean DEFAULT false,
    "verified_at" timestamptz,
    "attempts" integer DEFAULT 0,
    "max_attempts" integer DEFAULT 5,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."email_otps" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_email_otps_email" ON "public"."email_otps" ("email");
CREATE INDEX IF NOT EXISTS "idx_email_otps_otp" ON "public"."email_otps" ("otp");
CREATE INDEX IF NOT EXISTS "idx_email_otps_expires_at" ON "public"."email_otps" ("expires_at");

-- Enable RLS but allow service_role full access (Edge Functions use service_role)
ALTER TABLE "public"."email_otps" ENABLE ROW LEVEL SECURITY;

-- Service role can manage all OTPs
CREATE POLICY "email_otps_service_role" ON "public"."email_otps"
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- Users can view their own OTPs (if needed for frontend)
CREATE POLICY "email_otps_own_select" ON "public"."email_otps"
    FOR SELECT TO authenticated
    USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."email_otps" TO "service_role";
GRANT SELECT ON TABLE "public"."email_otps" TO "authenticated";
