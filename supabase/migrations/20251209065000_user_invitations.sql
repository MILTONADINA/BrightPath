-- Missing Tables Migration - Pass 10
-- User Invitations table

-- =====================================================
-- user_invitations table (AssignPrincipals.tsx, ResendInvitationDialog.tsx)
-- =====================================================
DROP TABLE IF EXISTS "public"."user_invitations" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."user_invitations" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "school_id" uuid REFERENCES "public"."schools"("id") ON DELETE CASCADE,
    "email" text NOT NULL,
    "full_name" text,
    "role" text NOT NULL,
    "token" text UNIQUE,
    "invited_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "status" text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
    "accepted_at" timestamptz,
    "expires_at" timestamptz DEFAULT (now() + interval '7 days'),
    "metadata" jsonb,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."user_invitations" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_user_invitations_tenant" ON "public"."user_invitations" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_user_invitations_email" ON "public"."user_invitations" ("email");
CREATE INDEX IF NOT EXISTS "idx_user_invitations_status" ON "public"."user_invitations" ("status");
CREATE INDEX IF NOT EXISTS "idx_user_invitations_token" ON "public"."user_invitations" ("token");
ALTER TABLE "public"."user_invitations" ENABLE ROW LEVEL SECURITY;

-- Admin can manage invitations
CREATE POLICY "user_invitations_admin_manage" ON "public"."user_invitations"
    FOR ALL USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles 
            WHERE id = auth.uid() 
            AND role IN ('admin', 'owner', 'principal', 'school_admin')
        )
    );

-- Users can view invitations for their email
CREATE POLICY "user_invitations_self_view" ON "public"."user_invitations"
    FOR SELECT USING (
        email = (SELECT email FROM auth.users WHERE id = auth.uid())
    );

GRANT ALL ON TABLE "public"."user_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."user_invitations" TO "service_role";
