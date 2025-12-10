-- =============================================
-- Parental Consent Management
-- Tracks consent preferences for student data usage
-- =============================================

CREATE TABLE IF NOT EXISTS "public"."parental_consents" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "parent_id" UUID REFERENCES "public"."profiles"("id") ON DELETE CASCADE NOT NULL,
  "consent_type" TEXT NOT NULL CHECK ("consent_type" IN (
    'data_processing',
    'photo_video',
    'medical_emergency',
    'field_trips',
    'communication',
    'third_party_services'
  )),
  "granted" BOOLEAN NOT NULL DEFAULT false,
  "granted_at" TIMESTAMPTZ,
  "revoked_at" TIMESTAMPTZ,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "document_version" TEXT NOT NULL DEFAULT '1.0',
  "notes" TEXT,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now(),
  UNIQUE("student_id", "parent_id", "consent_type")
);

-- Consent audit log
CREATE TABLE IF NOT EXISTS "public"."consent_audit_log" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "consent_id" UUID REFERENCES "public"."parental_consents"("id") ON DELETE CASCADE NOT NULL,
  "action" TEXT NOT NULL CHECK ("action" IN ('granted', 'revoked', 'updated')),
  "changed_by" UUID REFERENCES "public"."profiles"("id"),
  "previous_value" BOOLEAN,
  "new_value" BOOLEAN,
  "ip_address" TEXT,
  "created_at" TIMESTAMPTZ DEFAULT now()
);

-- User sessions table for session management
CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
  "id" TEXT PRIMARY KEY,
  "user_id" UUID REFERENCES auth.users("id") ON DELETE CASCADE NOT NULL,
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now(),
  "last_activity_at" TIMESTAMPTZ DEFAULT now(),
  "ip_address" TEXT,
  "user_agent" TEXT,
  "device_type" TEXT,
  "browser" TEXT,
  "os" TEXT,
  "location" TEXT,
  "expires_at" TIMESTAMPTZ,
  "revoked_at" TIMESTAMPTZ
);

-- Impersonation logs table
CREATE TABLE IF NOT EXISTS "public"."impersonation_logs" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "impersonator_id" UUID REFERENCES "public"."profiles"("id") ON DELETE CASCADE NOT NULL,
  "impersonated_id" UUID REFERENCES "public"."profiles"("id") ON DELETE CASCADE NOT NULL,
  "reason" TEXT,
  "started_at" TIMESTAMPTZ DEFAULT now(),
  "ended_at" TIMESTAMPTZ,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "actions_performed" JSONB DEFAULT '[]',
  "created_at" TIMESTAMPTZ DEFAULT now()
);



-- RLS Policies
ALTER TABLE "public"."parental_consents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."consent_audit_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."impersonation_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_parental_consents" ON "public"."parental_consents"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_consent_audit" ON "public"."consent_audit_log"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "own_sessions" ON "public"."user_sessions"
  FOR ALL USING ("user_id" = auth.uid());

CREATE POLICY "admin_view_sessions" ON "public"."user_sessions"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" 
      WHERE "user_id" = auth.uid() 
      AND "role" IN ('admin', 'platform_admin')
      AND "tenant_id" = user_sessions.tenant_id
    )
  );

CREATE POLICY "tenant_isolation_impersonation" ON "public"."impersonation_logs"
  FOR ALL USING ("tenant_id" = current_tenant_id());

-- Indexes
CREATE INDEX IF NOT EXISTS "idx_parental_consents_student" ON "public"."parental_consents"("student_id");
CREATE INDEX IF NOT EXISTS "idx_parental_consents_parent" ON "public"."parental_consents"("parent_id");
CREATE INDEX IF NOT EXISTS "idx_consent_audit_consent" ON "public"."consent_audit_log"("consent_id");
CREATE INDEX IF NOT EXISTS "idx_user_sessions_user" ON "public"."user_sessions"("user_id");
CREATE INDEX IF NOT EXISTS "idx_impersonation_logs_impersonator" ON "public"."impersonation_logs"("impersonator_id");
CREATE INDEX IF NOT EXISTS "idx_impersonation_logs_impersonated" ON "public"."impersonation_logs"("impersonated_id");

-- Trigger for consent audit logging
CREATE OR REPLACE FUNCTION "public"."log_consent_change"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."granted" IS DISTINCT FROM NEW."granted" THEN
    INSERT INTO "public"."consent_audit_log" (
      "tenant_id", "consent_id", "action", 
      "previous_value", "new_value", "changed_by"
    )
    VALUES (
      NEW."tenant_id", NEW."id",
      CASE WHEN NEW."granted" THEN 'granted' ELSE 'revoked' END,
      OLD."granted", NEW."granted", auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER consent_audit_trigger
  AFTER UPDATE ON "public"."parental_consents"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."log_consent_change"();
