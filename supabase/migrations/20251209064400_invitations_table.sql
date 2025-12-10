-- Invitations Table
-- Required by create-invitation and accept-invitation Edge Functions

CREATE TABLE IF NOT EXISTS "public"."invitations" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "email" text NOT NULL,
    "role" text NOT NULL,
    "token" text NOT NULL UNIQUE,
    "invited_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "metadata" jsonb,
    "status" text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
    "accepted_at" timestamptz,
    "accepted_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "expires_at" timestamptz NOT NULL,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."invitations" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_invitations_tenant" ON "public"."invitations" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_invitations_email" ON "public"."invitations" ("email");
CREATE INDEX IF NOT EXISTS "idx_invitations_token" ON "public"."invitations" ("token");
CREATE INDEX IF NOT EXISTS "idx_invitations_status" ON "public"."invitations" ("status");

ALTER TABLE "public"."invitations" ENABLE ROW LEVEL SECURITY;

-- Admin/owner can manage invitations
CREATE POLICY "invitations_admin_manage" ON "public"."invitations"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles p
            WHERE p.user_id = auth.uid()
            AND p.tenant_id = invitations.tenant_id
            AND p.role IN ('admin', 'owner', 'principal', 'platform_admin')
        )
    );

-- Anyone with valid token can view their invitation
CREATE POLICY "invitations_token_access" ON "public"."invitations"
    FOR SELECT USING (true);

GRANT ALL ON TABLE "public"."invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."invitations" TO "service_role";
GRANT SELECT ON TABLE "public"."invitations" TO "anon";
