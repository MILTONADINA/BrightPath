-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "auth";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "auth"."aal_level" AS ENUM ('aal1', 'aal2', 'aal3');

-- CreateEnum
CREATE TYPE "auth"."code_challenge_method" AS ENUM ('s256', 'plain');

-- CreateEnum
CREATE TYPE "auth"."factor_status" AS ENUM ('unverified', 'verified');

-- CreateEnum
CREATE TYPE "auth"."factor_type" AS ENUM ('totp', 'webauthn', 'phone');

-- CreateEnum
CREATE TYPE "auth"."oauth_authorization_status" AS ENUM ('pending', 'approved', 'denied', 'expired');

-- CreateEnum
CREATE TYPE "auth"."oauth_client_type" AS ENUM ('public', 'confidential');

-- CreateEnum
CREATE TYPE "auth"."oauth_registration_type" AS ENUM ('dynamic', 'manual');

-- CreateEnum
CREATE TYPE "auth"."oauth_response_type" AS ENUM ('code');

-- CreateEnum
CREATE TYPE "auth"."one_time_token_type" AS ENUM ('confirmation_token', 'reauthentication_token', 'recovery_token', 'email_change_token_new', 'email_change_token_current', 'phone_change_token');

-- CreateTable
CREATE TABLE "auth"."audit_log_entries" (
    "instance_id" UUID,
    "id" UUID NOT NULL,
    "payload" JSON,
    "created_at" TIMESTAMPTZ(6),
    "ip_address" VARCHAR(64) NOT NULL DEFAULT '',

    CONSTRAINT "audit_log_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."flow_state" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "auth_code" TEXT NOT NULL,
    "code_challenge_method" "auth"."code_challenge_method" NOT NULL,
    "code_challenge" TEXT NOT NULL,
    "provider_type" TEXT NOT NULL,
    "provider_access_token" TEXT,
    "provider_refresh_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "authentication_method" TEXT NOT NULL,
    "auth_code_issued_at" TIMESTAMPTZ(6),

    CONSTRAINT "flow_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."identities" (
    "provider_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "identity_data" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "last_sign_in_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "email" TEXT DEFAULT lower((identity_data ->> 'email'::text)),
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),

    CONSTRAINT "identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."instances" (
    "id" UUID NOT NULL,
    "uuid" UUID,
    "raw_base_config" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_amr_claims" (
    "session_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "authentication_method" TEXT NOT NULL,
    "id" UUID NOT NULL,

    CONSTRAINT "amr_id_pk" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_challenges" (
    "id" UUID NOT NULL,
    "factor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "ip_address" INET NOT NULL,
    "otp_code" TEXT,
    "web_authn_session_data" JSONB,

    CONSTRAINT "mfa_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."mfa_factors" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "friendly_name" TEXT,
    "factor_type" "auth"."factor_type" NOT NULL,
    "status" "auth"."factor_status" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "secret" TEXT,
    "phone" TEXT,
    "last_challenged_at" TIMESTAMPTZ(6),
    "web_authn_credential" JSONB,
    "web_authn_aaguid" UUID,
    "last_webauthn_challenge_data" JSONB,

    CONSTRAINT "mfa_factors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."oauth_authorizations" (
    "id" UUID NOT NULL,
    "authorization_id" TEXT NOT NULL,
    "client_id" UUID NOT NULL,
    "user_id" UUID,
    "redirect_uri" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "state" TEXT,
    "resource" TEXT,
    "code_challenge" TEXT,
    "code_challenge_method" "auth"."code_challenge_method",
    "response_type" "auth"."oauth_response_type" NOT NULL DEFAULT 'code',
    "status" "auth"."oauth_authorization_status" NOT NULL DEFAULT 'pending',
    "authorization_code" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL DEFAULT (now() + '00:03:00'::interval),
    "approved_at" TIMESTAMPTZ(6),
    "nonce" TEXT,

    CONSTRAINT "oauth_authorizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."oauth_client_states" (
    "id" UUID NOT NULL,
    "provider_type" TEXT NOT NULL,
    "code_verifier" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "oauth_client_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."oauth_clients" (
    "id" UUID NOT NULL,
    "client_secret_hash" TEXT,
    "registration_type" "auth"."oauth_registration_type" NOT NULL,
    "redirect_uris" TEXT NOT NULL,
    "grant_types" TEXT NOT NULL,
    "client_name" TEXT,
    "client_uri" TEXT,
    "logo_uri" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),
    "client_type" "auth"."oauth_client_type" NOT NULL DEFAULT 'confidential',

    CONSTRAINT "oauth_clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."oauth_consents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "scopes" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "oauth_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."one_time_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_type" "auth"."one_time_token_type" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "relates_to" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_time_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."refresh_tokens" (
    "instance_id" UUID,
    "id" BIGSERIAL NOT NULL,
    "token" VARCHAR(255),
    "user_id" VARCHAR(255),
    "revoked" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "parent" VARCHAR(255),
    "session_id" UUID,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."saml_providers" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "entity_id" TEXT NOT NULL,
    "metadata_xml" TEXT NOT NULL,
    "metadata_url" TEXT,
    "attribute_mapping" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "name_id_format" TEXT,

    CONSTRAINT "saml_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."saml_relay_states" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "request_id" TEXT NOT NULL,
    "for_email" TEXT,
    "redirect_to" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "flow_state_id" UUID,

    CONSTRAINT "saml_relay_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."schema_migrations" (
    "version" VARCHAR(255) NOT NULL,

    CONSTRAINT "schema_migrations_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "auth"."sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "factor_id" UUID,
    "aal" "auth"."aal_level",
    "not_after" TIMESTAMPTZ(6),
    "refreshed_at" TIMESTAMP(6),
    "user_agent" TEXT,
    "ip" INET,
    "tag" TEXT,
    "oauth_client_id" UUID,
    "refresh_token_hmac_key" TEXT,
    "refresh_token_counter" BIGINT,
    "scopes" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."sso_domains" (
    "id" UUID NOT NULL,
    "sso_provider_id" UUID NOT NULL,
    "domain" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sso_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."sso_providers" (
    "id" UUID NOT NULL,
    "resource_id" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "disabled" BOOLEAN,

    CONSTRAINT "sso_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth"."users" (
    "instance_id" UUID,
    "id" UUID NOT NULL,
    "aud" VARCHAR(255),
    "role" VARCHAR(255),
    "email" VARCHAR(255),
    "encrypted_password" VARCHAR(255),
    "email_confirmed_at" TIMESTAMPTZ(6),
    "invited_at" TIMESTAMPTZ(6),
    "confirmation_token" VARCHAR(255),
    "confirmation_sent_at" TIMESTAMPTZ(6),
    "recovery_token" VARCHAR(255),
    "recovery_sent_at" TIMESTAMPTZ(6),
    "email_change_token_new" VARCHAR(255),
    "email_change" VARCHAR(255),
    "email_change_sent_at" TIMESTAMPTZ(6),
    "last_sign_in_at" TIMESTAMPTZ(6),
    "raw_app_meta_data" JSONB,
    "raw_user_meta_data" JSONB,
    "is_super_admin" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),
    "phone" TEXT,
    "phone_confirmed_at" TIMESTAMPTZ(6),
    "phone_change" TEXT DEFAULT '',
    "phone_change_token" VARCHAR(255) DEFAULT '',
    "phone_change_sent_at" TIMESTAMPTZ(6),
    "confirmed_at" TIMESTAMPTZ(6) DEFAULT LEAST(email_confirmed_at, phone_confirmed_at),
    "email_change_token_current" VARCHAR(255) DEFAULT '',
    "email_change_confirm_status" SMALLINT DEFAULT 0,
    "banned_until" TIMESTAMPTZ(6),
    "reauthentication_token" VARCHAR(255) DEFAULT '',
    "reauthentication_sent_at" TIMESTAMPTZ(6),
    "is_sso_user" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(6),
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_advisors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "advisor_id" UUID NOT NULL,
    "program_id" UUID,
    "assigned_date" DATE DEFAULT CURRENT_DATE,
    "end_date" DATE,
    "is_primary" BOOLEAN DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_advisors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "chair_id" UUID,
    "deputy_chair_id" UUID,
    "established_date" DATE,
    "office_location" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_programs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "program_type" TEXT NOT NULL,
    "duration_years" DECIMAL(3,1) NOT NULL,
    "total_credits" INTEGER NOT NULL,
    "description" TEXT,
    "requirements" TEXT,
    "coordinator_id" UUID,
    "accreditation_status" TEXT DEFAULT 'pending',
    "accreditation_body" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_years" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "activity_type" TEXT NOT NULL,
    "activity_name" TEXT NOT NULL,
    "assessment_date" DATE NOT NULL,
    "engagement_level" TEXT,
    "skill_demonstrated" TEXT[],
    "observations" TEXT,
    "photos" JSONB,
    "assessed_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "activity_id" UUID,
    "participant_id" UUID NOT NULL,
    "participant_type" VARCHAR(50) NOT NULL,
    "role" VARCHAR(50),
    "joined_at" DATE NOT NULL DEFAULT CURRENT_DATE,
    "left_at" DATE,
    "status" VARCHAR(50) DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_participation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "joined_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "left_date" DATE,
    "role" VARCHAR(100),
    "status" VARCHAR(50) DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_participation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "session_type" VARCHAR(50),
    "session_date" DATE NOT NULL,
    "session_time" TIME(6),
    "duration_minutes" INTEGER,
    "location" VARCHAR(255),
    "description" TEXT,
    "outcome" TEXT,
    "attendance_taken" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."admission_number_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "prefix" TEXT,
    "suffix" TEXT,
    "start_number" INTEGER DEFAULT 1,
    "current_number" INTEGER DEFAULT 1,
    "padding" INTEGER DEFAULT 4,
    "format" TEXT DEFAULT 'PREFIX-NUMBER',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_number_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "feature_key" TEXT NOT NULL,
    "is_enabled" BOOLEAN DEFAULT false,
    "provider" TEXT,
    "model" TEXT,
    "settings" JSONB DEFAULT '{}',
    "usage_limits" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."alumni" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "graduation_year" INTEGER NOT NULL,
    "degree_obtained" VARCHAR(255),
    "current_email" VARCHAR(255),
    "current_phone" VARCHAR(20),
    "current_city" VARCHAR(255),
    "current_country" VARCHAR(2),
    "linkedin_url" TEXT,
    "is_contactable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(50) DEFAULT 'active',
    "full_name" VARCHAR(255),
    "last_class_id" UUID,

    CONSTRAINT "alumni_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."alumni_contributions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "alumni_id" UUID NOT NULL,
    "contribution_type" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(12,2),
    "currency" VARCHAR(3),
    "description" TEXT NOT NULL,
    "contribution_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "purpose" VARCHAR(255),
    "beneficiary_student_id" UUID,
    "beneficiary_program" VARCHAR(255),
    "is_recurring" BOOLEAN DEFAULT false,
    "frequency" VARCHAR(50),
    "next_contribution_date" DATE,
    "receipt_issued" BOOLEAN DEFAULT false,
    "receipt_number" VARCHAR(100),
    "receipt_url" TEXT,
    "tax_deductible" BOOLEAN DEFAULT false,
    "tax_receipt_issued" BOOLEAN DEFAULT false,
    "payment_method" VARCHAR(50),
    "transaction_reference" VARCHAR(255),
    "acknowledgment_sent" BOOLEAN DEFAULT false,
    "acknowledgment_date" DATE,
    "impact_report_sent" BOOLEAN DEFAULT false,
    "public_acknowledgment" BOOLEAN DEFAULT true,
    "anonymous" BOOLEAN DEFAULT false,
    "status" VARCHAR(50) DEFAULT 'received',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alumni_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."alumni_employment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "alumni_id" UUID NOT NULL,
    "company_name" VARCHAR(255) NOT NULL,
    "job_title" VARCHAR(255),
    "industry" VARCHAR(255),
    "start_date" DATE,
    "end_date" DATE,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alumni_employment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."alumni_event_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "alumni_id" UUID NOT NULL,
    "registration_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attendance_status" VARCHAR(50),

    CONSTRAINT "alumni_event_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."alumni_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "event_name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "event_date" DATE NOT NULL,
    "location" VARCHAR(255),
    "organizer_id" UUID,
    "max_attendees" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alumni_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."analytics_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "event_type" VARCHAR(100) NOT NULL,
    "event_name" VARCHAR(255) NOT NULL,
    "properties" JSONB DEFAULT '{}',
    "session_id" VARCHAR(255),
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "event_data" JSONB DEFAULT '{}',

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."analytics_monthly_metrics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "report_month" DATE NOT NULL,
    "total_revenue_cents" BIGINT DEFAULT 0,
    "total_tenants" INTEGER DEFAULT 0,
    "active_tenants" INTEGER DEFAULT 0,
    "churn_rate" DECIMAL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_monthly_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."announcements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "content" TEXT NOT NULL,
    "author_id" UUID NOT NULL,
    "target_audience" VARCHAR(50) NOT NULL,
    "target_grade_id" UUID,
    "target_class_id" UUID,
    "priority" VARCHAR(50) DEFAULT 'normal',
    "publish_at" TIMESTAMPTZ(6) NOT NULL,
    "expires_at" TIMESTAMPTZ(6),
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "channels" JSONB DEFAULT '["in_app"]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."api_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "key_prefix" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rate_limit_per_hour" INTEGER DEFAULT 1000,
    "last_used_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_coverage" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "subtopics" JSONB DEFAULT '[]',
    "weight" DECIMAL(5,2) DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_coverage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "default_weight" DECIMAL(5,2),
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "term_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "weight" DECIMAL(5,2),
    "max_marks" INTEGER NOT NULL DEFAULT 100,
    "due_date" DATE,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "class_section_id" UUID,
    "course_id" UUID,
    "subject_id" UUID,
    "passing_marks" DECIMAL(5,2),
    "status" VARCHAR(50) DEFAULT 'draft',
    "date" DATE,
    "workflow_status" TEXT DEFAULT 'draft',
    "description" TEXT,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."asset_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "asset_id" UUID,
    "assigned_to" UUID NOT NULL,
    "assigned_to_type" VARCHAR(50) NOT NULL,
    "assigned_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "returned_date" DATE,
    "expected_return_date" DATE,
    "condition_at_assignment" VARCHAR(50),
    "condition_at_return" VARCHAR(50),
    "notes" TEXT,
    "status" VARCHAR(50) DEFAULT 'active',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."asset_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "category_name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "depreciation_rate" DECIMAL(5,2),
    "expected_lifespan_years" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."asset_maintenance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asset_id" UUID NOT NULL,
    "maintenance_date" DATE NOT NULL,
    "maintenance_type" VARCHAR(50) NOT NULL,
    "description" TEXT NOT NULL,
    "cost" DECIMAL(10,2),
    "performed_by" VARCHAR(255),
    "next_maintenance_due" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_maintenance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."asset_transfers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asset_id" UUID NOT NULL,
    "from_location" VARCHAR(255),
    "to_location" VARCHAR(255) NOT NULL,
    "from_user" UUID,
    "to_user" UUID,
    "transfer_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "reason" TEXT,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "status" VARCHAR(50) DEFAULT 'pending',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "asset_category_id" UUID NOT NULL,
    "asset_name" VARCHAR(255) NOT NULL,
    "asset_code" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "serial_number" VARCHAR(255),
    "manufacturer" VARCHAR(255),
    "model" VARCHAR(255),
    "purchase_date" DATE,
    "purchase_price" DECIMAL(12,2),
    "supplier" VARCHAR(255),
    "warranty_expiry" DATE,
    "current_value" DECIMAL(12,2),
    "location" VARCHAR(255),
    "assigned_to" UUID,
    "condition" VARCHAR(50) DEFAULT 'good',
    "status" VARCHAR(50) DEFAULT 'in_use',
    "barcode" VARCHAR(255),
    "photo_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assignment_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "uploaded_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assignment_reminder_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assignment_id" UUID,
    "days_before_due" INTEGER NOT NULL,
    "notify_via" TEXT[] DEFAULT ARRAY['app']::TEXT[],
    "notify_students" BOOLEAN DEFAULT true,
    "notify_parents" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_reminder_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assignment_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "submission_text" TEXT,
    "file_urls" JSONB,
    "submitted_at" TIMESTAMPTZ(6),
    "status" VARCHAR(50) NOT NULL DEFAULT 'draft',
    "score" DECIMAL(6,2),
    "feedback" TEXT,
    "graded_by" UUID,
    "graded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "subject_id" UUID,
    "class_id" UUID,
    "teacher_id" UUID,
    "assignment_type" TEXT DEFAULT 'homework',
    "due_date" TIMESTAMPTZ(6) NOT NULL,
    "points_possible" DECIMAL(10,2),
    "is_published" BOOLEAN DEFAULT false,
    "allow_late_submission" BOOLEAN DEFAULT true,
    "late_penalty_percent" INTEGER DEFAULT 0,
    "attachments" JSONB DEFAULT '[]',
    "rubric_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attachment_logbooks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "attachment_id" UUID NOT NULL,
    "entry_date" DATE NOT NULL,
    "week_number" INTEGER,
    "activities_description" TEXT NOT NULL,
    "skills_learned" TEXT,
    "supervisor_signature_url" TEXT,
    "supervisor_comments" TEXT,
    "uploaded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachment_logbooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attachment_placements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "trade_department_id" UUID,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "duration_weeks" INTEGER,
    "institution_supervisor_id" UUID,
    "industry_supervisor_name" TEXT,
    "industry_supervisor_phone" TEXT,
    "industry_supervisor_email" TEXT,
    "status" TEXT DEFAULT 'pending',
    "approval_date" DATE,
    "approved_by" UUID,
    "work_location" TEXT,
    "department_assigned" TEXT,
    "institution_evaluation_score" DECIMAL(5,2),
    "industry_evaluation_score" DECIMAL(5,2),
    "final_grade" TEXT,
    "acceptance_letter_url" TEXT,
    "completion_certificate_url" TEXT,
    "notes" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachment_placements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "class_id" UUID,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "time_in" TIME(6),
    "time_out" TIME(6),
    "notes" TEXT,
    "recorded_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "attendance_record_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "arrival_time" TIME(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance_patterns" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "pattern_type" TEXT NOT NULL,
    "detection_date" DATE NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "absence_count" INTEGER NOT NULL,
    "total_days" INTEGER NOT NULL,
    "absence_rate" DECIMAL(5,2) NOT NULL,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_patterns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "marked_by" UUID NOT NULL,
    "marked_at" TIMESTAMPTZ(6) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'draft',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "action" VARCHAR(255) NOT NULL,
    "resource_type" VARCHAR(100) NOT NULL,
    "resource_id" UUID,
    "changes" JSONB,
    "ip_address" INET,
    "user_agent" TEXT,
    "status" VARCHAR(50) NOT NULL,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."automation_workflows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "trigger_type" TEXT NOT NULL,
    "trigger_config" JSONB NOT NULL,
    "actions" JSONB NOT NULL,
    "is_active" BOOLEAN DEFAULT false,
    "last_run_at" TIMESTAMPTZ(6),
    "run_count" INTEGER DEFAULT 0,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bank_account_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "school_id" UUID,
    "bank_name" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "branch_name" TEXT,
    "branch_code" TEXT,
    "swift_code" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'KES',
    "is_active" BOOLEAN DEFAULT true,
    "is_primary" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_account_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bank_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "account_name" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "branch_code" TEXT,
    "swift_code" TEXT,
    "currency" TEXT DEFAULT 'KES',
    "is_primary" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bank_transfer_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "from_account_id" UUID,
    "to_account_id" UUID,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT,
    "requested_by" UUID,
    "approved_by" UUID,
    "status" TEXT DEFAULT 'pending',
    "transfer_date" DATE,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bank_transfers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "from_account_id" UUID,
    "to_account_id" UUID,
    "amount" DECIMAL(12,2) NOT NULL,
    "reference" TEXT,
    "transfer_date" DATE NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "notes" TEXT,
    "processed_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."batch_operations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "operation_type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "total_records" INTEGER DEFAULT 0,
    "processed_records" INTEGER DEFAULT 0,
    "failed_records" INTEGER DEFAULT 0,
    "error_details" JSONB DEFAULT '[]',
    "started_by" UUID,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bece_prep_modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "learning_objectives" TEXT[],
    "content" JSONB,
    "practice_questions" JSONB,
    "past_paper_references" JSONB,
    "difficulty_level" TEXT DEFAULT 'medium',
    "is_active" BOOLEAN DEFAULT true,
    "sequence_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bece_prep_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bed_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "dormitory_id" UUID NOT NULL,
    "dormitory_room_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "bed_number" VARCHAR(50),
    "allocation_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "deallocation_date" DATE,
    "status" VARCHAR(50) DEFAULT 'occupied',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bed_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."behavior_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "incident_type" VARCHAR(50) NOT NULL,
    "severity" VARCHAR(50) NOT NULL,
    "incident_date" DATE NOT NULL,
    "location" VARCHAR(255),
    "description" TEXT NOT NULL,
    "witnesses" TEXT,
    "reported_by" UUID NOT NULL,
    "status" VARCHAR(50) DEFAULT 'reported',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "behavior_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."billing_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID,
    "payment_id" UUID,
    "action" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "balance_before" DECIMAL(12,2),
    "balance_after" DECIMAL(12,2),
    "description" TEXT,
    "performed_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."boarding_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "house_id" UUID,
    "room_number" TEXT,
    "bed_number" TEXT,
    "academic_year_id" UUID,
    "allocated_date" DATE DEFAULT CURRENT_DATE,
    "status" TEXT DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "boarding_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."boarding_houses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER,
    "gender" TEXT,
    "warden_id" UUID,
    "location" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "boarding_houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."book_loans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "borrower_id" UUID NOT NULL,
    "borrowed_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE NOT NULL,
    "returned_date" DATE,
    "status" TEXT DEFAULT 'borrowed',
    "fine_amount" DECIMAL(10,2) DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."broadcast_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "broadcast_type" TEXT NOT NULL,
    "template_id" UUID,
    "subject" TEXT,
    "content" TEXT,
    "channels" JSONB,
    "recipient_count" INTEGER DEFAULT 0,
    "sent_count" INTEGER DEFAULT 0,
    "delivered_count" INTEGER DEFAULT 0,
    "failed_count" INTEGER DEFAULT 0,
    "initiated_by" UUID,
    "approved_by" UUID,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broadcast_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."broadcast_message_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "broadcast_id" UUID,
    "recipient_type" VARCHAR(50),
    "recipient" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" VARCHAR(50) DEFAULT 'pending',
    "provider" VARCHAR(100),
    "external_id" VARCHAR(255),
    "error_message" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broadcast_message_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."calendar_event_attendees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "attendee_type" TEXT NOT NULL,
    "response_status" TEXT,
    "responded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calendar_event_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."calendar_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "event_type" VARCHAR(50) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "start_time" TIME(6),
    "end_time" TIME(6),
    "all_day" BOOLEAN NOT NULL DEFAULT true,
    "location" VARCHAR(255),
    "target_audience" VARCHAR(50) NOT NULL,
    "target_grade_id" UUID,
    "target_class_id" UUID,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "recurrence_pattern" JSONB,
    "color" VARCHAR(7),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_public_holiday" BOOLEAN DEFAULT false,
    "country_code" TEXT,
    "class_section_id" UUID,
    "meeting_url" TEXT,
    "meeting_platform" TEXT,
    "sync_to_calendar" BOOLEAN DEFAULT false,
    "reminder_enabled" BOOLEAN DEFAULT false,
    "reminder_hours_before" INTEGER DEFAULT 24,

    CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."career_assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "assessment_date" DATE NOT NULL,
    "assessment_type" VARCHAR(100) NOT NULL,
    "results" JSONB NOT NULL,
    "recommended_careers" TEXT[],
    "recommended_subjects" TEXT[],
    "strengths" TEXT[],
    "areas_for_development" TEXT[],
    "counselor_notes" TEXT,
    "assessed_by" UUID,
    "follow_up_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."career_exploration_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "activity_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "career_cluster" TEXT,
    "date" DATE NOT NULL,
    "facilitator" TEXT,
    "max_participants" INTEGER,
    "is_completed" BOOLEAN DEFAULT false,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_exploration_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."child_milestone_progress" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "milestone_id" UUID NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'not_started',
    "observed_date" DATE,
    "notes" TEXT,
    "assessed_by" UUID,
    "evidence_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "child_milestone_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."class_sections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50),
    "program_id" UUID,
    "academic_year_id" UUID,
    "capacity" INTEGER DEFAULT 40,
    "room_number" VARCHAR(50),
    "class_teacher_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grade_level_id" UUID,
    "class_id" UUID,

    CONSTRAINT "class_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."class_subject_teachers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "is_primary" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "class_subject_teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."class_subjects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "class_section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_id" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "class_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."classes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50),
    "class_teacher_id" UUID,
    "capacity" INTEGER DEFAULT 40,
    "room_number" VARCHAR(50),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."clinic_visits" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "visit_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "visit_time" TIME(6) NOT NULL DEFAULT CURRENT_TIME,
    "complaint" TEXT NOT NULL,
    "diagnosis" TEXT,
    "treatment" TEXT,
    "prescription" TEXT,
    "temperature" DECIMAL(4,1),
    "blood_pressure" VARCHAR(20),
    "weight" DECIMAL(5,2),
    "referred_to" VARCHAR(255),
    "return_to_class" BOOLEAN DEFAULT true,
    "attended_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinic_visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."club_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "club_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "role" VARCHAR(100) DEFAULT 'member',
    "joined_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "left_date" DATE,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "club_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communication_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "type" VARCHAR(50) NOT NULL,
    "recipient_type" VARCHAR(50) NOT NULL,
    "recipient_id" UUID,
    "recipient_contact" VARCHAR(255) NOT NULL,
    "subject" VARCHAR(500),
    "message" TEXT NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "provider" VARCHAR(100),
    "provider_message_id" VARCHAR(255),
    "cost" DECIMAL(10,4),
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communication_permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "can_send_announcements" BOOLEAN DEFAULT false,
    "can_send_to_parents" BOOLEAN DEFAULT false,
    "can_send_to_students" BOOLEAN DEFAULT false,
    "can_send_to_staff" BOOLEAN DEFAULT false,
    "can_use_email" BOOLEAN DEFAULT true,
    "can_use_sms" BOOLEAN DEFAULT false,
    "can_use_whatsapp" BOOLEAN DEFAULT false,
    "daily_send_limit" INTEGER DEFAULT 100,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communication_recipients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "communication_id" UUID NOT NULL,
    "recipient_id" UUID,
    "recipient_type" TEXT,
    "delivery_status" TEXT DEFAULT 'pending',
    "delivered_at" TIMESTAMPTZ(6),
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communication_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "is_enabled" BOOLEAN DEFAULT false,
    "provider" TEXT,
    "settings" JSONB DEFAULT '{}',
    "daily_limit" INTEGER DEFAULT 1000,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communication_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "template_name" TEXT NOT NULL,
    "template_type" TEXT NOT NULL,
    "subject_template" TEXT,
    "body_template" TEXT NOT NULL,
    "variables" JSONB,
    "default_channels" JSONB,
    "requires_approval" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."communications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT,
    "type" TEXT NOT NULL,
    "sender_id" UUID,
    "priority" TEXT DEFAULT 'normal',
    "status" TEXT DEFAULT 'draft',
    "scheduled_at" TIMESTAMPTZ(6),
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."competency_assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "theory_result" VARCHAR(50),
    "practical_result" VARCHAR(50),
    "overall_result" VARCHAR(50) NOT NULL DEFAULT 'not_yet_competent',
    "assessment_date" DATE,
    "assessor_id" UUID NOT NULL,
    "attempt_number" INTEGER DEFAULT 1,
    "feedback" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "competency_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."competency_units" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "unit_code" VARCHAR(50) NOT NULL,
    "unit_title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "theory_hours" INTEGER DEFAULT 0,
    "practical_hours" INTEGER DEFAULT 0,
    "total_hours" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "is_core" BOOLEAN NOT NULL DEFAULT true,
    "learning_outcomes" TEXT,
    "assessment_criteria" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "competency_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."contract_overrides" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "override_type" TEXT NOT NULL,
    "original_value" JSONB,
    "new_value" JSONB,
    "effective_date" DATE,
    "expiry_date" DATE,
    "approved_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."conversation_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "message_type" TEXT DEFAULT 'text',
    "reply_to_id" UUID,
    "attachments" JSONB DEFAULT '[]',
    "is_edited" BOOLEAN DEFAULT false,
    "is_deleted" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."conversation_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT DEFAULT 'member',
    "joined_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ(6),
    "last_read_at" TIMESTAMPTZ(6),
    "is_muted" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" TEXT,
    "type" TEXT DEFAULT 'direct',
    "created_by" UUID,
    "is_archived" BOOLEAN DEFAULT false,
    "last_message_at" TIMESTAMPTZ(6),
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."counseling_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "session_id" UUID,
    "student_id" UUID NOT NULL,
    "counselor_id" UUID NOT NULL,
    "note_type" TEXT DEFAULT 'general',
    "content" TEXT NOT NULL,
    "is_confidential" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "counseling_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."counseling_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "counselor_id" UUID NOT NULL,
    "session_type" VARCHAR(50),
    "session_date" DATE NOT NULL,
    "session_time" TIME(6),
    "duration_minutes" INTEGER,
    "reason" TEXT NOT NULL,
    "notes" TEXT,
    "recommendations" TEXT,
    "follow_up_required" BOOLEAN DEFAULT false,
    "follow_up_date" DATE,
    "status" VARCHAR(50) DEFAULT 'scheduled',
    "parent_notified" BOOLEAN DEFAULT false,
    "confidential" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "counseling_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."country_calendar_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "country_code" TEXT NOT NULL,
    "weekend_days" INTEGER[] DEFAULT ARRAY[0, 6]::INTEGER[],
    "work_week_start" INTEGER DEFAULT 1,
    "academic_year_start_month" INTEGER DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "country_calendar_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."country_presets" (
    "id" VARCHAR(2) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "timezone" VARCHAR(100) NOT NULL,
    "education_system" VARCHAR(50),
    "academic_year_start" INTEGER,
    "academic_year_end" INTEGER,
    "grading_system" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "country_presets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrollment_date" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT DEFAULT 'enrolled',
    "grade" TEXT,
    "grade_points" DECIMAL(3,2),
    "attendance_percentage" DECIMAL(5,2),
    "midterm_grade" TEXT,
    "final_grade" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "course_id" UUID,
    "subject_id" UUID,
    "class_id" UUID,
    "material_type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "file_url" TEXT,
    "external_url" TEXT,
    "file_size_bytes" BIGINT,
    "duration_seconds" INTEGER,
    "uploaded_by" UUID NOT NULL,
    "visibility" VARCHAR(50) DEFAULT 'students_only',
    "display_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_offerings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "lecturer_id" UUID,
    "max_enrollment" INTEGER,
    "current_enrollment" INTEGER DEFAULT 0,
    "venue" VARCHAR(255),
    "schedule_details" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_offerings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_prerequisites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_id" UUID NOT NULL,
    "prerequisite_course_id" UUID NOT NULL,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_prerequisites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_sections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "semester" TEXT NOT NULL,
    "section_number" TEXT NOT NULL DEFAULT 'A',
    "instructor_id" UUID,
    "max_enrollment" INTEGER DEFAULT 50,
    "current_enrollment" INTEGER DEFAULT 0,
    "schedule" JSONB DEFAULT '{}',
    "room_location" TEXT,
    "delivery_mode" TEXT DEFAULT 'in_person',
    "status" TEXT DEFAULT 'open',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "course_code" VARCHAR(50) NOT NULL,
    "course_name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "credit_hours" INTEGER NOT NULL,
    "theory_hours" INTEGER DEFAULT 0,
    "practical_hours" INTEGER DEFAULT 0,
    "level" INTEGER NOT NULL,
    "is_elective" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."credit_note_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "credit_note_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount_applied" DECIMAL(10,2) NOT NULL,
    "applied_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_by" UUID,

    CONSTRAINT "credit_note_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."credit_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "refund_id" UUID,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "remaining_balance" DECIMAL(10,2) NOT NULL,
    "reason" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "expires_at" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "credit_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."currency_rates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "from_currency" TEXT NOT NULL,
    "to_currency" TEXT NOT NULL,
    "rate" DECIMAL(10,6) NOT NULL,
    "effective_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "currency_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."daily_activity_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "report_date" DATE NOT NULL,
    "mood" VARCHAR(50),
    "meals_eaten" JSONB DEFAULT '[]',
    "nap_duration_minutes" INTEGER,
    "nap_quality" VARCHAR(50),
    "activities" JSONB DEFAULT '[]',
    "bathroom_notes" TEXT,
    "highlights" TEXT,
    "areas_to_work_on" TEXT,
    "teacher_notes" TEXT,
    "created_by" UUID,
    "sent_to_parent" BOOLEAN DEFAULT false,
    "sent_at" TIMESTAMPTZ(6),
    "parent_acknowledged" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_activity_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."data_erasure_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "requested_by" UUID,
    "reason" TEXT,
    "status" TEXT DEFAULT 'pending',
    "processed_at" TIMESTAMPTZ(6),
    "processed_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_erasure_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."data_export_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "download_url" TEXT,
    "download_expires_at" TIMESTAMPTZ(6),
    "file_size_bytes" BIGINT,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_export_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."data_processing_consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "consent_type" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "granted_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_processing_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."department_delegations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department_id" UUID,
    "delegator_id" UUID NOT NULL,
    "delegate_id" UUID NOT NULL,
    "permission_scope" JSONB NOT NULL,
    "start_date" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "end_date" TIMESTAMPTZ(6),
    "reason" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_delegations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."department_presets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "default_permissions" JSONB DEFAULT '[]',
    "is_system" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_presets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "school_id" UUID,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "head_of_department_id" UUID,
    "budget_allocated" DECIMAL(12,2),
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."developmental_milestones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "domain" VARCHAR(100) NOT NULL,
    "milestone_name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "age_range_months_min" INTEGER NOT NULL,
    "age_range_months_max" INTEGER NOT NULL,
    "indicators" TEXT[],
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "developmental_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."disciplinary_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "record_id" UUID,
    "action_type" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "completed" BOOLEAN DEFAULT false,
    "completed_date" DATE,
    "reviewed_by" UUID,
    "review_notes" TEXT,
    "appeal_status" VARCHAR(50),
    "appeal_notes" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."disciplinary_hearings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "hearing_date" DATE NOT NULL,
    "hearing_time" TIME(6),
    "venue" VARCHAR(255),
    "panel_members" JSONB NOT NULL,
    "student_present" BOOLEAN DEFAULT false,
    "parent_present" BOOLEAN DEFAULT false,
    "parent_representative" VARCHAR(255),
    "student_statement" TEXT,
    "parent_statement" TEXT,
    "witness_statements" JSONB,
    "evidence_presented" TEXT,
    "panel_findings" TEXT,
    "decision" VARCHAR(50) NOT NULL,
    "decision_rationale" TEXT,
    "appeal_deadline" DATE,
    "is_final" BOOLEAN DEFAULT false,
    "minutes_document_url" TEXT,
    "presided_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_hearings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."disciplinary_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "incident_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "category" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "witnesses" TEXT,
    "status" TEXT DEFAULT 'reported',
    "reported_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."disciplinary_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID,
    "incident_date" DATE NOT NULL,
    "incident_type" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "location" VARCHAR(255),
    "witnesses" TEXT,
    "reported_by" UUID,
    "severity" VARCHAR(50),
    "status" VARCHAR(50) DEFAULT 'pending',
    "investigation_notes" TEXT,
    "outcome" TEXT,
    "parent_notified" BOOLEAN DEFAULT false,
    "parent_notification_date" DATE,
    "follow_up_required" BOOLEAN DEFAULT false,
    "follow_up_date" DATE,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."disciplinary_sanctions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "hearing_id" UUID,
    "student_id" UUID NOT NULL,
    "sanction_type" VARCHAR(50) NOT NULL,
    "duration_days" INTEGER,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "conditions" TEXT,
    "fine_amount" DECIMAL(10,2),
    "community_service_hours" INTEGER,
    "status" VARCHAR(50) DEFAULT 'active',
    "served_date" DATE,
    "appeal_date" DATE,
    "appeal_outcome" VARCHAR(50),
    "appeal_notes" TEXT,
    "imposed_by" UUID,
    "parent_notified" BOOLEAN DEFAULT false,
    "parent_notified_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_sanctions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."discipline_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "action_type" VARCHAR(50) NOT NULL,
    "action_date" DATE NOT NULL,
    "duration_days" INTEGER,
    "description" TEXT,
    "assigned_by" UUID NOT NULL,
    "completed" BOOLEAN DEFAULT false,
    "completion_date" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discipline_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."discussion_forums" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "course_id" UUID,
    "subject_id" UUID,
    "class_id" UUID,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "created_by" UUID NOT NULL,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discussion_forums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."document_access_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "ip_address" INET,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_access_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "file_name" VARCHAR(500) NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_size" BIGINT NOT NULL,
    "file_type" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "access_level" VARCHAR(50) DEFAULT 'staff_only',
    "related_entity_type" VARCHAR(50),
    "related_entity_id" UUID,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dormitories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(50),
    "description" TEXT,
    "gender_restriction" VARCHAR(20),
    "capacity" INTEGER NOT NULL,
    "current_occupancy" INTEGER DEFAULT 0,
    "warden_id" UUID,
    "assistant_warden_id" UUID,
    "building_number" VARCHAR(50),
    "floor_count" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dormitories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dormitory_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "dormitory_id" UUID,
    "student_id" UUID,
    "room_number" VARCHAR(50),
    "bed_number" VARCHAR(50),
    "academic_year_id" UUID,
    "term_id" UUID,
    "assigned_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "vacated_date" DATE,
    "status" VARCHAR(50) DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dormitory_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dormitory_rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "dormitory_id" UUID NOT NULL,
    "room_number" VARCHAR(50) NOT NULL,
    "room_type" VARCHAR(50),
    "floor_number" INTEGER,
    "capacity" INTEGER NOT NULL,
    "current_occupancy" INTEGER DEFAULT 0,
    "has_bathroom" BOOLEAN DEFAULT false,
    "is_accessible" BOOLEAN DEFAULT false,
    "condition" VARCHAR(50) DEFAULT 'good',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID,

    CONSTRAINT "dormitory_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."driver_vehicle_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "route_id" UUID,
    "assignment_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "end_date" DATE,
    "is_primary" BOOLEAN DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_vehicle_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."email_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "recipient_email" VARCHAR(255) NOT NULL,
    "subject" TEXT,
    "body" TEXT,
    "status" VARCHAR(50) DEFAULT 'pending',
    "provider" VARCHAR(100),
    "external_id" VARCHAR(255),
    "error_message" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "opened_at" TIMESTAMPTZ(6),
    "clicked_at" TIMESTAMPTZ(6),
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."email_verification_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "code" VARCHAR(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "ip_address" INET,
    "user_agent" TEXT,

    CONSTRAINT "email_verification_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."email_whitelist" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "email_pattern" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_whitelist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."equipment_usage_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "equipment_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "student_id" UUID,
    "checkout_time" TIMESTAMPTZ(6) NOT NULL,
    "return_time" TIMESTAMPTZ(6),
    "purpose" TEXT,
    "condition_on_checkout" TEXT,
    "condition_on_return" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipment_usage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."error_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "error_message" TEXT NOT NULL,
    "error_stack" TEXT,
    "error_code" TEXT,
    "severity" TEXT DEFAULT 'medium',
    "context" JSONB DEFAULT '{}',
    "user_agent" TEXT,
    "ip_address" INET,
    "url" TEXT,
    "resolved" BOOLEAN DEFAULT false,
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_periods" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "semester_id" UUID NOT NULL,
    "exam_period_name" VARCHAR(255) NOT NULL,
    "exam_type" VARCHAR(50) NOT NULL DEFAULT 'regular',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "registration_start" DATE NOT NULL,
    "registration_end" DATE NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'upcoming',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_prep_modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "exam_name" VARCHAR(100) NOT NULL,
    "subject_id" UUID,
    "topic" VARCHAR(255) NOT NULL,
    "subtopic" VARCHAR(255),
    "content" TEXT,
    "resources" JSONB DEFAULT '[]',
    "difficulty" VARCHAR(50),
    "year_applicable" INTEGER,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_prep_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_seating" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_timetable_entry_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "room" VARCHAR(255) NOT NULL,
    "seat_number" VARCHAR(50) NOT NULL,
    "row_number" INTEGER,
    "column_number" INTEGER,
    "special_requirements" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_seating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "exam_type" VARCHAR(50),
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" VARCHAR(50) DEFAULT 'draft',
    "instructions" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_timetable_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_session_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_level_id" UUID,
    "exam_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "venue" VARCHAR(255),
    "max_candidates" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_venue_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "tertiary_exam_timetable_id" UUID NOT NULL,
    "exam_venue_id" UUID NOT NULL,
    "students_allocated" INTEGER NOT NULL,
    "seat_arrangement" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_venue_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exam_venues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "venue_name" VARCHAR(255) NOT NULL,
    "venue_code" VARCHAR(50) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "facilities" JSONB,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_venues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."exeat_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "leave_start" TIMESTAMPTZ(6) NOT NULL,
    "leave_end" TIMESTAMPTZ(6) NOT NULL,
    "reason" TEXT NOT NULL,
    "destination" VARCHAR(255),
    "guardian_contact" VARCHAR(255),
    "pickup_person_name" VARCHAR(255),
    "pickup_person_relationship" VARCHAR(100),
    "pickup_person_phone" VARCHAR(20),
    "status" VARCHAR(50) DEFAULT 'pending',
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "sign_out_time" TIMESTAMPTZ(6),
    "sign_out_by" UUID,
    "sign_in_time" TIMESTAMPTZ(6),
    "sign_in_by" UUID,
    "is_late_return" BOOLEAN DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exeat_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."expense_approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "expense_id" UUID NOT NULL,
    "approver_id" UUID,
    "status" TEXT DEFAULT 'pending',
    "comments" TEXT,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."extra_curricular_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "activity_name" VARCHAR(255) NOT NULL,
    "activity_type" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "coordinator_id" UUID,
    "meeting_schedule" VARCHAR(255),
    "location" VARCHAR(255),
    "max_members" INTEGER,
    "current_members_count" INTEGER DEFAULT 0,
    "academic_year_id" UUID,
    "status" VARCHAR(50) DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extra_curricular_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."facilities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "location" VARCHAR(255),
    "capacity" INTEGER,
    "floor_area_sqm" DECIMAL(10,2),
    "year_built" INTEGER,
    "last_inspection" DATE,
    "next_inspection_due" DATE,
    "status" VARCHAR(50) DEFAULT 'operational',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."faculties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "faculty_name" VARCHAR(255) NOT NULL,
    "faculty_code" VARCHAR(50) NOT NULL,
    "dean_id" UUID,
    "description" TEXT,
    "established_year" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faculties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "fee_structure_id" UUID NOT NULL,
    "class_id" UUID,
    "student_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "discount_percent" DECIMAL(5,2) DEFAULT 0,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "fee_structures" JSONB DEFAULT '[]',
    "discount_rules" JSONB DEFAULT '[]',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_reminder_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "rule_id" UUID,
    "invoice_id" UUID,
    "student_id" UUID,
    "guardian_id" UUID,
    "channel" TEXT NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_reminder_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "days_before_due" INTEGER,
    "days_after_due" INTEGER,
    "reminder_type" TEXT DEFAULT 'email',
    "template_id" UUID,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_reminder_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_structures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "academic_year_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "billing_frequency" VARCHAR(50) NOT NULL,
    "grade_level_id" UUID,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fee_type" VARCHAR(50),

    CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."feeding_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "log_date" DATE NOT NULL,
    "meal_type" VARCHAR(50) NOT NULL,
    "meal_time" TIME(6),
    "ate_amount" VARCHAR(50),
    "food_items" TEXT,
    "allergic_reaction" BOOLEAN DEFAULT false,
    "reaction_notes" TEXT,
    "recorded_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feeding_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."food_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "supplier" VARCHAR(255) NOT NULL,
    "order_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "expected_delivery" DATE,
    "actual_delivery" DATE,
    "status" VARCHAR(50) DEFAULT 'pending',
    "total_amount" DECIMAL(12,2),
    "notes" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "food_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."form_ranking_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "term_id" UUID,
    "form_level" INTEGER NOT NULL,
    "stream_id" UUID,
    "student_id" UUID NOT NULL,
    "total_marks" DECIMAL(7,2),
    "average_marks" DECIMAL(5,2),
    "rank_in_stream" INTEGER,
    "rank_in_form" INTEGER,
    "grade" TEXT,
    "remarks" TEXT,
    "calculated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_ranking_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."form_streams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "grade_level_id" UUID,
    "academic_year_id" UUID,
    "stream_name" VARCHAR(50) NOT NULL,
    "stream_type" VARCHAR(50),
    "description" TEXT,
    "class_teacher_id" UUID,
    "max_capacity" INTEGER,
    "current_count" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_streams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."forum_posts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "forum_id" UUID NOT NULL,
    "parent_post_id" UUID,
    "author_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "forum_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."forum_replies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "topic_id" UUID NOT NULL,
    "parent_reply_id" UUID,
    "created_by" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "is_best_answer" BOOLEAN DEFAULT false,
    "is_edited" BOOLEAN DEFAULT false,
    "edited_at" TIMESTAMPTZ(6),
    "likes_count" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "forum_replies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."forum_topics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "forum_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "content" TEXT NOT NULL,
    "is_pinned" BOOLEAN DEFAULT false,
    "is_locked" BOOLEAN DEFAULT false,
    "views_count" INTEGER DEFAULT 0,
    "replies_count" INTEGER DEFAULT 0,
    "last_activity_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "last_activity_by" UUID,
    "is_resolved" BOOLEAN DEFAULT false,
    "tags" VARCHAR(100)[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "forum_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fuel_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "liters" DECIMAL(10,2) NOT NULL,
    "cost" DECIMAL(12,2) NOT NULL,
    "odometer_reading" INTEGER,
    "fuel_station" VARCHAR(255),
    "receipt_number" VARCHAR(100),
    "recorded_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fuel_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."gate_passes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID,
    "staff_id" UUID,
    "pass_type" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "destination" TEXT,
    "guardian_name" TEXT,
    "guardian_phone" TEXT,
    "valid_from" DATE NOT NULL,
    "valid_until" DATE NOT NULL,
    "exit_time" TIMESTAMPTZ(6),
    "return_time" TIMESTAMPTZ(6),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requested_by" UUID,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "security_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gate_passes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_levels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "level" INTEGER NOT NULL,
    "education_level" VARCHAR(50) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_scale_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN DEFAULT false,
    "scale_type" TEXT DEFAULT 'percentage',
    "scale_definition" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_scale_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_trends" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "average_grade" DECIMAL(5,2),
    "trend_direction" TEXT,
    "grade_change" DECIMAL(5,2),
    "calculated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_trends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grades" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "class_section_id" UUID NOT NULL,
    "term_id" UUID NOT NULL,
    "marks_obtained" DECIMAL(6,2) NOT NULL,
    "max_marks" INTEGER NOT NULL,
    "percentage" DECIMAL(5,2) DEFAULT ((marks_obtained / (max_marks)::numeric) * (100)::numeric),
    "letter_grade" VARCHAR(5),
    "points" INTEGER,
    "remarks" TEXT,
    "entered_by" UUID NOT NULL,
    "entered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_by" UUID,
    "verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grading_rubrics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "max_points" DECIMAL(10,2) NOT NULL,
    "criteria" JSONB NOT NULL DEFAULT '[]',
    "is_template" BOOLEAN DEFAULT false,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grading_rubrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grading_scales" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "scale_type" VARCHAR(50) NOT NULL,
    "min_percentage" DECIMAL(5,2) NOT NULL,
    "max_percentage" DECIMAL(5,2) NOT NULL,
    "letter_grade" VARCHAR(5),
    "grade_point" DECIMAL(4,2),
    "description_text" VARCHAR(255),
    "is_passing" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grading_scales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grading_systems" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "system_type" TEXT NOT NULL,
    "is_active" BOOLEAN DEFAULT true,
    "is_default" BOOLEAN DEFAULT false,
    "min_score" DECIMAL(5,2),
    "max_score" DECIMAL(5,2),
    "passing_score" DECIMAL(5,2),
    "grade_ranges" JSONB,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grading_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."guardians" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "title" VARCHAR(20),
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "phone_primary" VARCHAR(20) NOT NULL,
    "phone_secondary" VARCHAR(20),
    "email" VARCHAR(255),
    "address" TEXT,
    "city" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "occupation" VARCHAR(255),
    "employer" VARCHAR(255),
    "work_phone" VARCHAR(20),
    "national_id" VARCHAR(100),
    "photo_url" TEXT,
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "preferred_contact_method" VARCHAR(50) DEFAULT 'sms',
    "sms_opt_in" BOOLEAN NOT NULL DEFAULT true,
    "email_opt_in" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."hod_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "is_acting" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hod_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."homework_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "class_id" UUID,
    "subject_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "assigned_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE NOT NULL,
    "estimated_minutes" INTEGER,
    "max_points" INTEGER,
    "attachments" JSONB DEFAULT '[]',
    "assigned_by" UUID,
    "status" VARCHAR(50) DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."homework_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),
    "submission_notes" TEXT,
    "attachments" JSONB DEFAULT '[]',
    "grade" DECIMAL(5,2),
    "feedback" TEXT,
    "graded_by" UUID,
    "graded_at" TIMESTAMPTZ(6),
    "status" VARCHAR(50) DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."hostel_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "hostel_room_id" UUID NOT NULL,
    "student_program_enrollment_id" UUID NOT NULL,
    "semester_id" UUID,
    "bed_number" VARCHAR(50),
    "check_in_date" DATE,
    "check_out_date" DATE,
    "status" VARCHAR(50) DEFAULT 'allocated',
    "payment_status" VARCHAR(50) DEFAULT 'pending',
    "amount_due" DECIMAL(10,2),
    "amount_paid" DECIMAL(10,2) DEFAULT 0,
    "special_requirements" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hostel_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."hostel_rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "hostel_id" UUID NOT NULL,
    "room_number" VARCHAR(50) NOT NULL,
    "floor" INTEGER,
    "block" VARCHAR(100),
    "room_type" VARCHAR(50),
    "capacity" INTEGER NOT NULL,
    "current_occupants" INTEGER DEFAULT 0,
    "is_available" BOOLEAN DEFAULT true,
    "amenities" JSONB,
    "condition" VARCHAR(50) DEFAULT 'good',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID,

    CONSTRAINT "hostel_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."house_points" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "house_id" UUID NOT NULL,
    "student_id" UUID,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "category" VARCHAR(50),
    "awarded_by" UUID NOT NULL,
    "awarded_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "academic_year_id" UUID,

    CONSTRAINT "house_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."households" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT,
    "primary_address" TEXT,
    "primary_phone" TEXT,
    "billing_email" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "households_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."houses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "color" VARCHAR(50),
    "motto" VARCHAR(255),
    "house_master_id" UUID,
    "points_total" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."immunization_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "vaccine_name" VARCHAR(255) NOT NULL,
    "vaccine_code" VARCHAR(50),
    "dose_number" INTEGER,
    "administration_date" DATE NOT NULL,
    "next_dose_date" DATE,
    "administered_by" VARCHAR(255),
    "clinic_facility" VARCHAR(255),
    "batch_number" VARCHAR(100),
    "side_effects" TEXT,
    "verified" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "immunization_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."impersonation_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(6),
    "actions_taken" JSONB DEFAULT '[]',
    "ip_address" INET,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "impersonation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."industry_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "company_name" VARCHAR(255) NOT NULL,
    "company_address" TEXT,
    "company_contact_person" VARCHAR(255),
    "company_contact_phone" VARCHAR(20),
    "company_contact_email" VARCHAR(255),
    "supervisor_name" VARCHAR(255),
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "industry_supervisor_score" DECIMAL(5,2),
    "institution_assessor_score" DECIMAL(5,2),
    "final_score" DECIMAL(5,2),
    "approved_by" UUID,
    "approval_date" DATE,
    "completion_report" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "industry_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."industry_partners" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "company_name" TEXT NOT NULL,
    "industry_sector" TEXT,
    "contact_person" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "country" TEXT DEFAULT 'Kenya',
    "website" TEXT,
    "partnership_type" TEXT DEFAULT 'attachment',
    "partnership_start_date" DATE,
    "partnership_end_date" DATE,
    "mou_document_url" TEXT,
    "max_attachment_slots" INTEGER DEFAULT 5,
    "current_attachments" INTEGER DEFAULT 0,
    "is_active" BOOLEAN DEFAULT true,
    "rating" DECIMAL(2,1),
    "notes" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "industry_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."instructor_unit_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "competency_unit_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "assigned_date" DATE DEFAULT CURRENT_DATE,
    "is_primary" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_unit_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."integration_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "integration_type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "is_active" BOOLEAN DEFAULT false,
    "config_encrypted" TEXT,
    "last_synced_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."integrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "config" JSONB DEFAULT '{}',
    "status" TEXT DEFAULT 'inactive',
    "last_sync_at" TIMESTAMPTZ(6),
    "auto_sync" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "service" TEXT NOT NULL DEFAULT '',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."inventory_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "item_name" VARCHAR(255) NOT NULL,
    "item_code" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(100) NOT NULL,
    "unit_of_measure" VARCHAR(50) NOT NULL,
    "current_stock" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "reorder_level" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(10,2),
    "supplier" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."invigilator_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_timetable_entry_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "room" VARCHAR(255) NOT NULL,
    "role" VARCHAR(50) DEFAULT 'invigilator',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invigilator_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."invoice_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "fee_structure_id" UUID,
    "description" VARCHAR(255) NOT NULL,
    "quantity" INTEGER DEFAULT 1,
    "unit_price" DECIMAL(15,2) NOT NULL,
    "amount" DECIMAL(15,2) DEFAULT ((quantity)::numeric * unit_price),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_number" VARCHAR(100) NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "issue_date" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "subtotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(15,2) DEFAULT 0,
    "total_amount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "amount_paid" DECIMAL(15,2) DEFAULT 0,
    "balance" DECIMAL(15,2) DEFAULT (total_amount - amount_paid),
    "status" VARCHAR(50) NOT NULL DEFAULT 'draft',
    "notes" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organization_id" UUID,
    "issued_date" DATE,
    "currency" VARCHAR(3) DEFAULT 'KES',

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."it_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "asset_tag" VARCHAR(100),
    "serial_number" VARCHAR(255),
    "make" VARCHAR(255),
    "model" VARCHAR(255),
    "os" VARCHAR(255),
    "ip_address" VARCHAR(45),
    "mac_address" VARCHAR(17),
    "location" VARCHAR(255),
    "assigned_to" VARCHAR(255),
    "assigned_user_id" UUID,
    "purchase_date" DATE,
    "warranty_expiry" DATE,
    "status" VARCHAR(50) DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "it_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."it_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "priority" VARCHAR(50) DEFAULT 'normal',
    "status" VARCHAR(50) DEFAULT 'open',
    "description" TEXT,
    "requested_by" VARCHAR(255),
    "requester_id" UUID,
    "assigned_to" UUID,
    "resolution" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "first_response_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "it_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."jss_practical_assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "class_id" UUID,
    "assessment_name" TEXT NOT NULL,
    "description" TEXT,
    "skills_assessed" TEXT[],
    "rubric" JSONB,
    "max_score" DECIMAL(5,2) NOT NULL,
    "assessment_date" DATE NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jss_practical_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."jss_practical_scores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "score" DECIMAL(5,2),
    "skill_breakdown" JSONB,
    "teacher_comments" TEXT,
    "graded_by" UUID NOT NULL,
    "graded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jss_practical_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."kcpe_prep_modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "subtopic" TEXT,
    "difficulty_level" TEXT DEFAULT 'medium',
    "content" JSONB,
    "practice_questions" JSONB,
    "is_active" BOOLEAN DEFAULT true,
    "sequence_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kcpe_prep_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."kcpe_student_progress" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "status" TEXT DEFAULT 'not_started',
    "score" DECIMAL(5,2),
    "attempts" INTEGER DEFAULT 0,
    "time_spent_minutes" INTEGER DEFAULT 0,
    "last_accessed" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kcpe_student_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."kitchen_inventory" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "unit" VARCHAR(50) NOT NULL,
    "reorder_level" DECIMAL(10,2) DEFAULT 10,
    "unit_cost" DECIMAL(10,2),
    "supplier" VARCHAR(255),
    "expiry_date" DATE,
    "storage_location" VARCHAR(255),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kitchen_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."lab_chemicals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "formula" VARCHAR(100),
    "category" VARCHAR(100),
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "unit" VARCHAR(50) NOT NULL DEFAULT 'mL',
    "hazard_class" VARCHAR(100),
    "storage_requirements" TEXT,
    "expiry_date" DATE,
    "location" VARCHAR(255),
    "msds_available" BOOLEAN DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_chemicals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."lab_equipment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "asset_code" VARCHAR(100) NOT NULL,
    "category" VARCHAR(100),
    "location" VARCHAR(255),
    "status" VARCHAR(50) DEFAULT 'operational',
    "purchase_date" DATE,
    "purchase_price" DECIMAL(12,2),
    "warranty_expiry" DATE,
    "last_maintenance" DATE,
    "next_maintenance_due" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."lab_maintenance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "equipment_id" UUID NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "scheduled_date" DATE NOT NULL,
    "status" VARCHAR(50) DEFAULT 'pending',
    "performed_by" VARCHAR(255),
    "cost" DECIMAL(10,2),
    "completed_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_maintenance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."learning_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "subject_id" UUID,
    "class_id" UUID,
    "material_type" TEXT,
    "file_url" TEXT,
    "is_public" BOOLEAN DEFAULT false,
    "uploaded_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."leave_balances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" TEXT NOT NULL,
    "academic_year_id" UUID,
    "total_days" DECIMAL(5,1) NOT NULL,
    "used_days" DECIMAL(5,1) DEFAULT 0,
    "pending_days" DECIMAL(5,1) DEFAULT 0,
    "carry_forward_days" DECIMAL(5,1) DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."library_books" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "author" VARCHAR(255),
    "isbn" VARCHAR(20),
    "publisher" VARCHAR(255),
    "publication_year" INTEGER,
    "edition" VARCHAR(100),
    "category" VARCHAR(50) NOT NULL,
    "subject" VARCHAR(255),
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "total_copies" INTEGER NOT NULL DEFAULT 1,
    "available_copies" INTEGER NOT NULL DEFAULT 1,
    "shelf_location" VARCHAR(100),
    "condition" VARCHAR(50) DEFAULT 'good',
    "purchase_date" DATE,
    "purchase_price" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "cover_image_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."library_borrowings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "borrower_type" VARCHAR(50) NOT NULL,
    "borrower_id" UUID NOT NULL,
    "borrowed_date" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "returned_date" DATE,
    "status" VARCHAR(50) NOT NULL DEFAULT 'borrowed',
    "condition_at_return" VARCHAR(50),
    "fine_amount" DECIMAL(10,2) DEFAULT 0,
    "fine_paid" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "issued_by" UUID NOT NULL,
    "returned_to" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_borrowings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."library_fines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "borrowing_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "fine_type" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "days_overdue" INTEGER,
    "status" VARCHAR(50) DEFAULT 'pending',
    "paid_date" DATE,
    "waived_by" UUID,
    "waived_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_fines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."library_reservations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "student_id" UUID,
    "staff_id" UUID,
    "reservation_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiry_date" TIMESTAMPTZ(6) NOT NULL,
    "status" VARCHAR(50) DEFAULT 'active',
    "fulfilled_date" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."library_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID,
    "user_id" UUID,
    "transaction_type" TEXT NOT NULL,
    "transaction_date" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "details" JSONB,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."lms_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "course_id" UUID,
    "course_offering_id" UUID,
    "subject_id" UUID,
    "class_id" UUID,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT NOT NULL,
    "instructions" TEXT,
    "max_score" DECIMAL(6,2) DEFAULT 100,
    "due_date" TIMESTAMPTZ(6),
    "allow_late_submission" BOOLEAN DEFAULT false,
    "late_penalty_percent" DECIMAL(5,2),
    "created_by" UUID NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lms_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."logbook_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "placement_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "entry_date" DATE NOT NULL,
    "week_number" INTEGER,
    "day_of_week" TEXT,
    "arrival_time" TIME(6),
    "departure_time" TIME(6),
    "hours_worked" DECIMAL(4,2),
    "tasks_performed" TEXT NOT NULL,
    "skills_learned" TEXT,
    "challenges_faced" TEXT,
    "observations" TEXT,
    "photos" JSONB DEFAULT '[]',
    "documents" JSONB DEFAULT '[]',
    "supervisor_verified" BOOLEAN DEFAULT false,
    "supervisor_comments" TEXT,
    "supervisor_verified_at" TIMESTAMPTZ(6),
    "instructor_verified" BOOLEAN DEFAULT false,
    "instructor_comments" TEXT,
    "instructor_verified_at" TIMESTAMPTZ(6),
    "status" TEXT DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "logbook_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."maintenance_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "facility_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "priority" VARCHAR(50) DEFAULT 'normal',
    "status" VARCHAR(50) DEFAULT 'pending',
    "description" TEXT,
    "location" VARCHAR(255),
    "reported_by" UUID,
    "assigned_to" UUID,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "estimated_cost" DECIMAL(12,2),
    "actual_cost" DECIMAL(12,2),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."meal_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "date" DATE NOT NULL,
    "meal_type" VARCHAR(50) NOT NULL,
    "main_course" VARCHAR(255) NOT NULL,
    "sides" TEXT,
    "dessert" VARCHAR(255),
    "dietary_notes" TEXT,
    "estimated_servings" INTEGER,
    "actual_servings" INTEGER,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meal_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."mean_score_cache" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "subject_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "mean_score" DECIMAL(5,2) NOT NULL,
    "sample_size" INTEGER NOT NULL,
    "calculated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mean_score_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."medical_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "blood_group" TEXT,
    "genotype" TEXT,
    "known_allergies" TEXT,
    "current_medications" TEXT,
    "medical_conditions" TEXT,
    "disabilities" TEXT,
    "emergency_medical_contact" TEXT,
    "insurance_provider" TEXT,
    "insurance_policy_number" TEXT,
    "special_dietary_requirements" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."mess_bills" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "hostel_allocation_id" UUID NOT NULL,
    "billing_period_start" DATE NOT NULL,
    "billing_period_end" DATE NOT NULL,
    "meal_plan_type" VARCHAR(50),
    "total_amount" DECIMAL(10,2) NOT NULL,
    "amount_paid" DECIMAL(10,2) DEFAULT 0,
    "payment_status" VARCHAR(50) DEFAULT 'pending',
    "meals_consumed" INTEGER DEFAULT 0,
    "due_date" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mess_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "message_id" UUID,
    "requested_by" UUID,
    "reviewer_role" TEXT,
    "reviewer_id" UUID,
    "status" TEXT DEFAULT 'pending',
    "rejection_reason" TEXT,
    "expires_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewed_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_channels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT DEFAULT 'internal',
    "is_active" BOOLEAN DEFAULT true,
    "settings" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "message_id" UUID,
    "channel_id" UUID,
    "recipient_id" UUID,
    "recipient_address" TEXT,
    "status" TEXT DEFAULT 'pending',
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_opt_ins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "is_opted_in" BOOLEAN DEFAULT true,
    "opted_in_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "opted_out_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_opt_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_recipients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "message_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6),
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."message_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "channel" TEXT[],
    "variables" TEXT[],
    "is_default" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "language" TEXT DEFAULT 'en',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "subject" VARCHAR(500) NOT NULL,
    "body" TEXT NOT NULL,
    "parent_message_id" UUID,
    "sent_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."mfa_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "method" TEXT NOT NULL,
    "is_enabled" BOOLEAN DEFAULT false,
    "is_primary" BOOLEAN DEFAULT false,
    "secret_encrypted" TEXT,
    "phone_number" TEXT,
    "backup_codes_hash" TEXT,
    "verified_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."mpesa_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "consumer_key" TEXT NOT NULL,
    "consumer_secret" TEXT NOT NULL,
    "passkey" TEXT,
    "environment" TEXT DEFAULT 'sandbox',
    "shortcode" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mpesa_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."mtn_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "environment" TEXT DEFAULT 'sandbox',
    "api_user_id" TEXT,
    "api_key_encrypted" TEXT,
    "subscription_key" TEXT,
    "callback_url" TEXT,
    "is_active" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mtn_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."nap_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "log_date" DATE NOT NULL,
    "nap_start" TIME(6) NOT NULL,
    "nap_end" TIME(6),
    "duration_minutes" INTEGER,
    "quality" VARCHAR(50),
    "notes" TEXT,
    "recorded_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nap_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notification_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "email_enabled" BOOLEAN DEFAULT true,
    "sms_enabled" BOOLEAN DEFAULT true,
    "push_enabled" BOOLEAN DEFAULT true,
    "whatsapp_enabled" BOOLEAN DEFAULT false,
    "grade_notifications" BOOLEAN DEFAULT true,
    "attendance_notifications" BOOLEAN DEFAULT true,
    "fee_notifications" BOOLEAN DEFAULT true,
    "announcement_notifications" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "recipient_id" UUID NOT NULL,
    "subject" VARCHAR(500) NOT NULL,
    "body" TEXT NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "link_url" TEXT,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "channel" TEXT DEFAULT 'in_app',
    "status" TEXT DEFAULT 'pending',
    "sent_at" TIMESTAMPTZ(6),
    "error" TEXT,
    "template_id" UUID,
    "metadata" JSONB DEFAULT '{}',

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."offline_pack_downloads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "pack_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "device_id" TEXT,
    "downloaded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "last_synced_at" TIMESTAMPTZ(6),
    "sync_status" TEXT DEFAULT 'synced',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offline_pack_downloads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."offline_packs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "pack_type" TEXT NOT NULL,
    "data_size_bytes" BIGINT,
    "manifest" JSONB NOT NULL,
    "is_current" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offline_packs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."onboarding_analytics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" TEXT NOT NULL,
    "step_name" TEXT,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "time_spent_seconds" INTEGER,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_analytics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."onboarding_state" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID,
    "persona" VARCHAR(50) NOT NULL,
    "current_step" INTEGER DEFAULT 1,
    "total_steps" INTEGER DEFAULT 11,
    "completed_steps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "correlation_id" UUID,
    "metadata" JSONB DEFAULT '{}',
    "started_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "last_updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "skipped_steps" JSONB DEFAULT '[]',

    CONSTRAINT "onboarding_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."online_quizzes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "course_offering_id" UUID,
    "class_id" UUID,
    "subject_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "quiz_type" VARCHAR(50) DEFAULT 'graded',
    "total_marks" DECIMAL(6,2) NOT NULL,
    "passing_marks" DECIMAL(6,2),
    "time_limit_minutes" INTEGER,
    "attempts_allowed" INTEGER DEFAULT 1,
    "randomize_questions" BOOLEAN DEFAULT false,
    "show_correct_answers" BOOLEAN DEFAULT false,
    "available_from" TIMESTAMPTZ(6) NOT NULL,
    "available_until" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID NOT NULL,
    "is_published" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "online_quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."org_users" (
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "status" TEXT DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_users_pkey" PRIMARY KEY ("user_id","organization_id")
);

-- CreateTable
CREATE TABLE "public"."organization_billing_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "contact_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "is_primary" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_billing_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."organization_institutions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "institution_type" TEXT,
    "joined_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_institutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "code" VARCHAR(100),
    "address" TEXT,
    "city" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "phone" VARCHAR(20),
    "email" VARCHAR(255),
    "website" VARCHAR(255),
    "principal_name" VARCHAR(255),
    "established_year" INTEGER,
    "settings" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parent_organization_id" UUID,
    "is_active" BOOLEAN DEFAULT true,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."otp_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "code" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."parent_student_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "relationship" TEXT NOT NULL,
    "is_emergency_contact" BOOLEAN DEFAULT false,
    "can_pickup" BOOLEAN DEFAULT true,
    "receives_reports" BOOLEAN DEFAULT true,
    "receives_financial" BOOLEAN DEFAULT true,
    "is_primary" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_student_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."parent_teacher_conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "student_id" UUID,
    "subject" TEXT,
    "status" TEXT DEFAULT 'open',
    "last_message_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_teacher_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."parent_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "verification_code" TEXT,
    "status" TEXT DEFAULT 'pending',
    "verified_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."parental_consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "parent_id" UUID,
    "consent_type" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "granted_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parental_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."partner_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "partner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "is_primary" BOOLEAN DEFAULT false,
    "role" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."patrol_rounds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "guard_id" UUID NOT NULL,
    "route_name" TEXT,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "status" TEXT NOT NULL DEFAULT 'in_progress',
    "checkpoints" JSONB DEFAULT '[]',
    "issues_found" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patrol_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "payment_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_gateway_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "gateway" TEXT NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN DEFAULT false,
    "test_mode" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_gateway_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_gateways" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "environment" TEXT DEFAULT 'sandbox',
    "config_encrypted" TEXT,
    "is_active" BOOLEAN DEFAULT false,
    "is_default" BOOLEAN DEFAULT false,
    "supported_currencies" TEXT[] DEFAULT ARRAY['KES']::TEXT[],
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_gateways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_id" UUID,
    "action" TEXT NOT NULL,
    "old_status" TEXT,
    "new_status" TEXT,
    "amount" DECIMAL(12,2),
    "performed_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_installments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "payment_plan_id" UUID NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" DATE NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paid_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "paid_date" DATE,
    "payment_id" UUID,
    "late_fee" DECIMAL(10,2) DEFAULT 0,
    "discount" DECIMAL(10,2) DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "installments_count" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "late_fee_percentage" DECIMAL(5,2) DEFAULT 0,
    "early_payment_discount" DECIMAL(5,2) DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "payment_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payment_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "gateway_id" UUID,
    "transaction_ref" TEXT NOT NULL,
    "external_ref" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT DEFAULT 'KES',
    "type" TEXT NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "metadata" JSONB DEFAULT '{}',
    "error_message" TEXT,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "receipt_number" VARCHAR(100) NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID,
    "guardian_id" UUID,
    "amount" DECIMAL(15,2) NOT NULL,
    "payment_method" VARCHAR(50) NOT NULL,
    "payment_reference" VARCHAR(255),
    "phone_number" VARCHAR(20),
    "payment_date" DATE NOT NULL,
    "processed_by" UUID,
    "status" VARCHAR(50) NOT NULL DEFAULT 'completed',
    "notes" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currency" VARCHAR(3) DEFAULT 'KES',
    "organization_id" UUID,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."pending_parent_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "full_name" TEXT,
    "phone" TEXT,
    "relationship_to_student" TEXT,
    "student_id" UUID,
    "tenant_id" UUID NOT NULL,
    "activation_token" UUID NOT NULL,
    "activation_sent_at" TIMESTAMPTZ(6),
    "activated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pending_parent_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."performance_metrics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "metric_type" TEXT NOT NULL,
    "metric_name" TEXT NOT NULL,
    "value" DECIMAL NOT NULL,
    "unit" TEXT,
    "context" JSONB DEFAULT '{}',
    "recorded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performance_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "display_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "resource" VARCHAR(100) NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_catalog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "monthly_price_cents" INTEGER NOT NULL DEFAULT 0,
    "features" JSONB DEFAULT '{}',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_definitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "tier" TEXT NOT NULL,
    "monthly_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "yearly_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "version" INTEGER NOT NULL DEFAULT 1,
    "features" JSONB DEFAULT '{}',
    "limits" JSONB DEFAULT '{}',
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_entitlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_tier" TEXT NOT NULL,
    "feature_key" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "limit_value" INTEGER,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_features" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_id" UUID NOT NULL,
    "feature_key" TEXT NOT NULL,
    "feature_name" TEXT NOT NULL,
    "description" TEXT,
    "limit_value" INTEGER,
    "is_enabled" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_instances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "plan_definition_id" UUID,
    "status" TEXT DEFAULT 'active',
    "started_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),
    "billing_cycle" TEXT DEFAULT 'monthly',
    "next_billing_date" DATE,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."plan_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "features" JSONB DEFAULT '{}',
    "parameters" JSONB DEFAULT '{}',
    "pricing" JSONB DEFAULT '{"currency": "KES", "base_yearly": 0, "base_monthly": 0}',
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."platform_payment_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider" TEXT NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN DEFAULT false,
    "test_mode" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_payment_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."platform_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "value" JSONB,
    "description" TEXT,
    "category" TEXT,
    "is_sensitive" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."policy_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID,
    "policy_type" TEXT NOT NULL,
    "policy_key" TEXT NOT NULL,
    "policy_value" JSONB,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."practical_assessment_scores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "score" DECIMAL(5,2),
    "rubric_scores" JSONB,
    "comments" TEXT,
    "evidence_urls" TEXT[],
    "assessed_by" UUID,
    "assessed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practical_assessment_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."practical_assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "class_id" UUID,
    "subject_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "assessment_type" VARCHAR(100),
    "description" TEXT,
    "rubric" JSONB,
    "max_score" DECIMAL(5,2) NOT NULL,
    "date_scheduled" DATE,
    "materials_required" TEXT,
    "safety_notes" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practical_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."prefect_board" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "position" TEXT NOT NULL,
    "category" TEXT,
    "house_name" TEXT,
    "responsibilities" TEXT[],
    "appointed_date" DATE NOT NULL,
    "end_date" DATE,
    "is_active" BOOLEAN DEFAULT true,
    "appointed_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prefect_board_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."prefect_duty_roster" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "prefect_id" UUID NOT NULL,
    "duty_date" DATE NOT NULL,
    "duty_type" TEXT NOT NULL,
    "time_slot" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prefect_duty_roster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."pricing_tiers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "min_students" INTEGER,
    "max_students" INTEGER,
    "price_per_student" DECIMAL(10,2),
    "base_price" DECIMAL(10,2),
    "features" JSONB DEFAULT '[]',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."principal_transfer_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "from_principal_id" UUID NOT NULL,
    "to_principal_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "effective_date" DATE NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "principal_transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."profiles" (
    "id" UUID NOT NULL,
    "tenant_id" UUID,
    "school_id" UUID,
    "full_name" VARCHAR(255),
    "email" VARCHAR(255),
    "phone" VARCHAR(20),
    "gender" VARCHAR(20),
    "avatar_url" TEXT,
    "status" VARCHAR(50) DEFAULT 'active',
    "onboarding_complete" BOOLEAN DEFAULT false,
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "consents" JSONB,
    "email_verified" BOOLEAN DEFAULT false,
    "must_change_password" BOOLEAN DEFAULT false,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."program_courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "program_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "year_level" INTEGER NOT NULL,
    "semester" INTEGER NOT NULL,
    "is_core" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."program_credit_requirements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "requirement_type" TEXT NOT NULL,
    "min_credits" INTEGER NOT NULL,
    "max_credits" INTEGER,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_credit_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."programs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "program_code" VARCHAR(50) NOT NULL,
    "program_name" VARCHAR(255) NOT NULL,
    "program_type" VARCHAR(50) NOT NULL,
    "faculty" VARCHAR(255),
    "department" VARCHAR(255),
    "duration_years" DECIMAL(3,1) NOT NULL,
    "credit_hours_required" INTEGER,
    "description" TEXT,
    "admission_requirements" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."purchase_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "po_number" VARCHAR(100) NOT NULL,
    "supplier_id" UUID,
    "requisition_id" UUID,
    "order_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "expected_delivery" DATE,
    "delivery_date" DATE,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(50) DEFAULT 'pending',
    "payment_status" VARCHAR(50) DEFAULT 'unpaid',
    "terms" TEXT,
    "notes" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."purchase_requisitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "estimated_cost" DECIMAL(12,2),
    "priority" VARCHAR(50) DEFAULT 'normal',
    "status" VARCHAR(50) DEFAULT 'pending',
    "requested_by" UUID,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_requisitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."pwa_installations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "device_id" TEXT,
    "platform" TEXT,
    "browser" TEXT,
    "installed_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(6),
    "push_subscription" JSONB,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pwa_installations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."quiz_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "quiz_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMPTZ(6),
    "status" VARCHAR(50) DEFAULT 'in_progress',
    "score" DECIMAL(6,2),
    "percentage" DECIMAL(5,2),
    "passed" BOOLEAN,
    "time_spent_seconds" INTEGER,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "graded_by" UUID,
    "graded_at" TIMESTAMPTZ(6),
    "feedback" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."quiz_questions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "quiz_id" UUID NOT NULL,
    "question_type" VARCHAR(50) NOT NULL,
    "question_text" TEXT NOT NULL,
    "points" DECIMAL(6,2) NOT NULL,
    "options" JSONB,
    "correct_answer" JSONB NOT NULL,
    "explanation" TEXT,
    "display_order" INTEGER NOT NULL,
    "is_required" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."rate_limit_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "endpoint_key" TEXT NOT NULL,
    "max_requests" INTEGER NOT NULL DEFAULT 100,
    "time_window_seconds" INTEGER NOT NULL DEFAULT 60,
    "scope" TEXT NOT NULL DEFAULT 'ip',
    "description" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rate_limit_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reading_levels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "assessment_date" DATE NOT NULL,
    "reading_level" VARCHAR(100) NOT NULL,
    "fluency_wpm" INTEGER,
    "accuracy_percent" DECIMAL(5,2),
    "comprehension_score" DECIMAL(5,2),
    "assessment_type" VARCHAR(100),
    "notes" TEXT,
    "assessed_by" UUID,
    "next_target_level" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reading_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reconciliation_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "bank_account_id" UUID,
    "statement_date" DATE NOT NULL,
    "statement_balance" DECIMAL(12,2),
    "system_balance" DECIMAL(12,2),
    "difference" DECIMAL(12,2),
    "status" TEXT DEFAULT 'pending',
    "reconciled_by" UUID,
    "reconciled_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reconciliation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."refunds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "reason" TEXT,
    "refund_method" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requested_by" UUID,
    "approved_by" UUID,
    "processed_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reminder_schedule" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "reminder_type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "scheduled_for" TIMESTAMPTZ(6) NOT NULL,
    "channels" TEXT[] DEFAULT ARRAY['app']::TEXT[],
    "status" TEXT DEFAULT 'pending',
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."report_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "template_content" TEXT,
    "settings" JSONB DEFAULT '{}',
    "is_active" BOOLEAN DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."research_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "role" TEXT DEFAULT 'researcher',
    "joined_date" DATE DEFAULT CURRENT_DATE,
    "left_date" DATE,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."research_projects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_program_enrollment_id" UUID NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "abstract" TEXT,
    "research_type" VARCHAR(50) NOT NULL,
    "supervisor_id" UUID NOT NULL,
    "co_supervisor_id" UUID,
    "status" VARCHAR(50) DEFAULT 'proposal',
    "proposal_date" DATE,
    "submission_date" DATE,
    "defense_date" DATE,
    "approval_date" DATE,
    "document_url" TEXT,
    "keywords" VARCHAR(100)[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."resource_permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "role_id" UUID,
    "user_id" UUID,
    "resource_type" TEXT NOT NULL,
    "resource_id" UUID,
    "permission" TEXT NOT NULL,
    "granted_by" UUID,
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."resource_usage_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" UUID,
    "action" TEXT NOT NULL,
    "details" JSONB DEFAULT '{}',
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_usage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."risk_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "alert_type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "is_acknowledged" BOOLEAN DEFAULT false,
    "acknowledged_by" UUID,
    "acknowledged_at" TIMESTAMPTZ(6),
    "is_resolved" BOOLEAN DEFAULT false,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."role_permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "display_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "type" VARCHAR(50) NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 100,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "room_type" TEXT,
    "building" TEXT,
    "floor" TEXT,
    "capacity" INTEGER,
    "facilities" TEXT[],
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."route_stops" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "route_id" UUID NOT NULL,
    "stop_name" VARCHAR(255) NOT NULL,
    "stop_order" INTEGER NOT NULL,
    "pickup_time" TIME(6),
    "dropoff_time" TIME(6),
    "location_description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID,

    CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."rubric_criteria" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "rubric_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "max_points" DECIMAL(6,2) NOT NULL,
    "weight" DECIMAL(5,2) DEFAULT 100,
    "order_index" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rubric_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."rubric_levels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "criteria_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "points" DECIMAL(6,2) NOT NULL,
    "order_index" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rubric_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."scheduled_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "name" TEXT NOT NULL,
    "schedule" TEXT NOT NULL,
    "job_type" TEXT NOT NULL,
    "config" JSONB DEFAULT '{}',
    "last_run" TIMESTAMPTZ(6),
    "next_run" TIMESTAMPTZ(6),
    "status" TEXT DEFAULT 'active',
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."scholarships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "type" VARCHAR(50) NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "academic_year_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."schools" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(50),
    "type" VARCHAR(50) DEFAULT 'k12',
    "level" VARCHAR(50),
    "address" TEXT,
    "city" VARCHAR(100),
    "state_province" VARCHAR(100),
    "country" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "phone" VARCHAR(50),
    "email" VARCHAR(255),
    "website" VARCHAR(255),
    "logo_url" TEXT,
    "motto" TEXT,
    "founded_year" INTEGER,
    "academic_calendar" VARCHAR(50),
    "grading_system" VARCHAR(50),
    "language_of_instruction" VARCHAR(50),
    "curriculum" VARCHAR(100),
    "accreditation_status" VARCHAR(50),
    "accreditation_body" VARCHAR(255),
    "principal_id" UUID,
    "settings" JSONB DEFAULT '{}',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."section_instructors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "section_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "role" TEXT DEFAULT 'instructor',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "section_instructors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."security_audit_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" TEXT NOT NULL,
    "severity" TEXT,
    "description" TEXT,
    "ip_address" TEXT,
    "metadata" JSONB,
    "resolved" BOOLEAN DEFAULT false,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."security_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "event_type" TEXT NOT NULL,
    "severity" TEXT DEFAULT 'info',
    "description" TEXT,
    "ip_address" INET,
    "user_agent" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."security_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "incident_type" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'low',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL,
    "reported_by" UUID,
    "witnesses" TEXT[],
    "persons_involved" TEXT[],
    "action_taken" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolution" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "attachments" JSONB DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."semesters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "semester_name" VARCHAR(255) NOT NULL,
    "semester_number" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "registration_start" DATE NOT NULL,
    "registration_end" DATE NOT NULL,
    "add_drop_deadline" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sms_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "phone_number" VARCHAR(50) NOT NULL,
    "message" TEXT NOT NULL,
    "status" VARCHAR(50) DEFAULT 'pending',
    "provider" VARCHAR(100),
    "external_id" VARCHAR(255),
    "error" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sms_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "template_id" UUID,
    "recipient_phone" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sms_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "api_key_encrypted" TEXT,
    "sender_id" TEXT,
    "is_active" BOOLEAN DEFAULT false,
    "daily_limit" INTEGER DEFAULT 1000,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sms_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "content" TEXT NOT NULL,
    "variables" TEXT[],
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sports_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "team_id" UUID,
    "event_type" VARCHAR(100) NOT NULL,
    "name" TEXT,
    "sport" TEXT,
    "event_date" TIMESTAMPTZ(6),
    "venue" TEXT,
    "location" TEXT,
    "opponent" TEXT,
    "result" VARCHAR(50),
    "score" TEXT,
    "score_for" INTEGER,
    "score_against" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sports_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sports_team_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "position" TEXT,
    "jersey_number" INTEGER,
    "joined_date" DATE DEFAULT CURRENT_DATE,
    "status" TEXT DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sports_team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sports_teams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sport" TEXT NOT NULL,
    "category" TEXT,
    "coach_id" UUID,
    "captain_id" UUID,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sports_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "staff_number" VARCHAR(100) NOT NULL,
    "employee_type" VARCHAR(50) NOT NULL,
    "designation" VARCHAR(255) NOT NULL,
    "department" VARCHAR(50),
    "date_of_birth" DATE NOT NULL,
    "gender" VARCHAR(20) NOT NULL,
    "national_id" VARCHAR(100),
    "phone" VARCHAR(20) NOT NULL,
    "phone_secondary" VARCHAR(20),
    "address" TEXT,
    "emergency_contact_name" VARCHAR(255),
    "emergency_contact_phone" VARCHAR(20),
    "emergency_contact_relationship" VARCHAR(100),
    "hire_date" DATE NOT NULL,
    "probation_end_date" DATE,
    "employment_status" VARCHAR(50) NOT NULL DEFAULT 'probation',
    "contract_end_date" DATE,
    "resignation_date" DATE,
    "termination_date" DATE,
    "termination_reason" TEXT,
    "qualifications" JSONB,
    "tsc_number" VARCHAR(100),
    "bank_name" VARCHAR(255),
    "bank_account_number" VARCHAR(100),
    "bank_branch" VARCHAR(255),
    "tax_pin" VARCHAR(100),
    "nssf_number" VARCHAR(100),
    "nhif_number" VARCHAR(100),
    "salary" DECIMAL(15,2),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),
    "profile_id" UUID,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_class_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "subject_id" UUID,
    "role" VARCHAR(50) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_class_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "is_primary" BOOLEAN DEFAULT false,
    "role_in_dept" TEXT,
    "joined_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_leave_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" VARCHAR(50) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "total_days" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "supporting_document_url" TEXT,
    "status" VARCHAR(50) DEFAULT 'pending',
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "handover_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_leave_balances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" VARCHAR(50) NOT NULL,
    "year" INTEGER NOT NULL,
    "total_days" INTEGER DEFAULT 0,
    "used_days" INTEGER DEFAULT 0,
    "remaining_days" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_performance_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "review_period_start" DATE NOT NULL,
    "review_period_end" DATE NOT NULL,
    "review_date" DATE NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "overall_rating" DECIMAL(3,2),
    "performance_criteria" JSONB,
    "strengths" TEXT,
    "areas_for_improvement" TEXT,
    "goals_achieved" TEXT,
    "goals_next_period" TEXT,
    "training_recommendations" TEXT,
    "reviewer_comments" TEXT,
    "staff_comments" TEXT,
    "staff_acknowledged_at" TIMESTAMPTZ(6),
    "status" VARCHAR(50) DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_performance_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."staff_subject_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "class_id" UUID,
    "academic_year_id" UUID,
    "is_primary" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_subject_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."store_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "current_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "min_stock_level" DECIMAL(10,2) DEFAULT 10,
    "max_stock_level" DECIMAL(10,2),
    "unit" VARCHAR(50) NOT NULL DEFAULT 'units',
    "unit_cost" DECIMAL(10,2),
    "location" VARCHAR(255),
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."store_requisitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "item_id" UUID,
    "item_name" VARCHAR(255) NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL,
    "department" VARCHAR(255),
    "requested_by" VARCHAR(255),
    "requester_id" UUID,
    "status" VARCHAR(50) DEFAULT 'pending',
    "processed_by" UUID,
    "processed_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_requisitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."store_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL,
    "reason" VARCHAR(255),
    "reference" VARCHAR(255),
    "performed_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."stripe_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "environment" TEXT DEFAULT 'test',
    "publishable_key" TEXT,
    "secret_key_encrypted" TEXT,
    "webhook_secret_encrypted" TEXT,
    "is_active" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_achievements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "achievement_type" VARCHAR(100) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "achievement_date" DATE NOT NULL,
    "academic_year_id" UUID,
    "term_id" UUID,
    "awarded_by" UUID,
    "award_name" VARCHAR(255),
    "competition_level" VARCHAR(50),
    "position" VARCHAR(50),
    "points_earned" INTEGER,
    "certificate_url" TEXT,
    "is_public" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_career_interests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "career_cluster" TEXT NOT NULL,
    "interest_level" TEXT,
    "discovered_through" TEXT,
    "notes" TEXT,
    "recorded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_career_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_certificates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "certificate_type" VARCHAR(100) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "issued_date" DATE NOT NULL,
    "issued_by" UUID,
    "valid_until" DATE,
    "certificate_number" VARCHAR(100),
    "certificate_url" TEXT,
    "verification_code" VARCHAR(100),
    "is_verified" BOOLEAN DEFAULT false,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_clubs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100),
    "description" TEXT,
    "patron_id" UUID,
    "meeting_schedule" TEXT,
    "meeting_location" VARCHAR(255),
    "max_members" INTEGER,
    "requirements" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_clubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_course_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "semester_id" UUID,
    "enrollment_date" DATE DEFAULT CURRENT_DATE,
    "status" TEXT DEFAULT 'enrolled',
    "grade" TEXT,
    "credits_earned" DECIMAL(4,1),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_course_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "registration_date" DATE NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'registered',
    "grade" VARCHAR(5),
    "grade_points" DECIMAL(4,2),
    "marks" DECIMAL(5,2),
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_course_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "grade_level_id" UUID NOT NULL,
    "class_section_id" UUID NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'enrolled',
    "enrollment_date" DATE NOT NULL,
    "completion_date" DATE,
    "promoted_to" UUID,
    "transfer_details" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_exam_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_period_id" UUID NOT NULL,
    "student_course_registration_id" UUID NOT NULL,
    "student_program_enrollment_id" UUID NOT NULL,
    "registration_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exam_fee" DECIMAL(10,2) DEFAULT 0,
    "payment_status" VARCHAR(50) DEFAULT 'pending',
    "special_arrangements" JSONB,
    "status" VARCHAR(50) DEFAULT 'registered',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_exam_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_fees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "fee_structure_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "amount" DECIMAL(12,2) NOT NULL,
    "due_date" DATE,
    "status" TEXT DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_gpa_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "semester_id" UUID,
    "academic_year_id" UUID,
    "semester_gpa" DECIMAL(4,3),
    "cumulative_gpa" DECIMAL(4,3),
    "credits_attempted" INTEGER DEFAULT 0,
    "credits_earned" INTEGER DEFAULT 0,
    "calculated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_gpa_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_guardians" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "relationship" VARCHAR(50) NOT NULL,
    "is_primary_contact" BOOLEAN NOT NULL DEFAULT false,
    "is_emergency_contact" BOOLEAN NOT NULL DEFAULT true,
    "can_pickup" BOOLEAN NOT NULL DEFAULT true,
    "custody_rights" VARCHAR(50),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_house_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "house_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "role" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN DEFAULT true,
    "start_date" DATE DEFAULT CURRENT_DATE,
    "end_date" DATE,

    CONSTRAINT "student_house_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_medical_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "blood_group" VARCHAR(5),
    "genotype" VARCHAR(5),
    "known_allergies" TEXT,
    "current_medications" TEXT,
    "medical_conditions" TEXT,
    "disabilities" TEXT,
    "immunization_status" JSONB,
    "insurance_provider" VARCHAR(255),
    "insurance_policy_number" VARCHAR(100),
    "emergency_medical_contact" VARCHAR(255),
    "special_dietary_requirements" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_pathway_selections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "pathway_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "selected_subjects" UUID[],
    "selection_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "approved" BOOLEAN DEFAULT false,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_pathway_selections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_prefects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "position" VARCHAR(100) NOT NULL,
    "level" VARCHAR(50),
    "house_id" UUID,
    "appointed_date" DATE NOT NULL,
    "end_date" DATE,
    "duties" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "appointed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_prefects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_program_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "admission_year" INTEGER NOT NULL,
    "expected_completion_year" INTEGER NOT NULL,
    "registration_number" VARCHAR(100) NOT NULL,
    "current_year_level" INTEGER DEFAULT 1,
    "current_semester" INTEGER DEFAULT 1,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "cumulative_gpa" DECIMAL(4,2),
    "total_credits_earned" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_program_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_report_cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "term_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "overall_mean_grade" VARCHAR(5),
    "overall_percentage" DECIMAL(5,2),
    "class_position" INTEGER,
    "out_of" INTEGER,
    "total_possible_points" DECIMAL(6,2),
    "total_earned_points" DECIMAL(6,2),
    "principal_comment" TEXT,
    "class_teacher_comment" TEXT,
    "conduct_grade" VARCHAR(5),
    "attendance_summary" JSONB,
    "days_present" INTEGER,
    "days_absent" INTEGER,
    "days_total" INTEGER,
    "published_at" TIMESTAMPTZ(6),
    "generated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pdf_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_report_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_risk_scores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "risk_category" TEXT NOT NULL,
    "risk_score" INTEGER NOT NULL,
    "risk_level" TEXT,
    "risk_factors" JSONB DEFAULT '[]',
    "recommendations" JSONB DEFAULT '[]',
    "calculated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_risk_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_scholarships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "scholarship_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "approval_date" DATE,
    "approved_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_scholarships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_subject_combinations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "combination_id" UUID NOT NULL,
    "academic_year_id" UUID,
    "enrolled_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "status" VARCHAR(50) DEFAULT 'active',
    "change_reason" TEXT,
    "approved_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_subject_combinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_transport" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "pickup_stop_id" UUID,
    "dropoff_stop_id" UUID,
    "uses_morning" BOOLEAN DEFAULT true,
    "uses_afternoon" BOOLEAN DEFAULT true,
    "start_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "end_date" DATE,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_transport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_welfare_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "record_type" TEXT NOT NULL,
    "record_date" DATE NOT NULL,
    "summary" TEXT NOT NULL,
    "details" TEXT,
    "follow_up_required" BOOLEAN DEFAULT false,
    "follow_up_date" DATE,
    "recorded_by" UUID,
    "is_confidential" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_welfare_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."students" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "admission_number" VARCHAR(100) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "middle_name" VARCHAR(100),
    "last_name" VARCHAR(100) NOT NULL,
    "preferred_name" VARCHAR(100),
    "date_of_birth" DATE NOT NULL,
    "gender" VARCHAR(20) NOT NULL,
    "nationality" VARCHAR(2),
    "national_id" VARCHAR(100),
    "photo_url" TEXT,
    "current_status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "enrollment_date" DATE NOT NULL,
    "graduation_date" DATE,
    "withdrawal_date" DATE,
    "withdrawal_reason" TEXT,
    "special_needs" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),
    "guardian_email" TEXT,
    "guardian_name" TEXT,
    "guardian_phone" TEXT,
    "guardian_relationship" TEXT,
    "profile_id" UUID,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subject_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_user_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subject_combinations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "combination_code" VARCHAR(50) NOT NULL,
    "combination_name" VARCHAR(255) NOT NULL,
    "stream" VARCHAR(100),
    "subjects" UUID[],
    "requirements" TEXT,
    "career_paths" TEXT,
    "max_capacity" INTEGER,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_combinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subject_pathways" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "pathway_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "compulsory_subjects" UUID[],
    "elective_groups" JSONB DEFAULT '[]',
    "min_subjects" INTEGER DEFAULT 8,
    "max_subjects" INTEGER DEFAULT 12,
    "grade_levels" INTEGER[],
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_pathways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subjects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(50),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."submission_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "uploaded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."submission_rubric_scores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "criteria_id" UUID NOT NULL,
    "level_id" UUID,
    "points_awarded" DECIMAL(6,2),
    "feedback" TEXT,
    "graded_by" UUID,
    "graded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_rubric_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscription_addons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "price_monthly" DECIMAL(10,2) NOT NULL,
    "unit_type" TEXT,
    "features" JSONB DEFAULT '[]',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscription_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "tax_amount" DECIMAL(10,2) DEFAULT 0,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT DEFAULT 'USD',
    "billing_period_start" DATE NOT NULL,
    "billing_period_end" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "status" TEXT DEFAULT 'draft',
    "line_items" JSONB NOT NULL DEFAULT '[]',
    "paid_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscription_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT DEFAULT 'USD',
    "payment_method" TEXT NOT NULL,
    "payment_reference" TEXT,
    "status" TEXT DEFAULT 'pending',
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscription_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "tier" TEXT NOT NULL,
    "price_monthly" DECIMAL(10,2),
    "price_annually" DECIMAL(10,2),
    "max_students" INTEGER,
    "max_staff" INTEGER,
    "features" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."supervisor_evaluations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "placement_id" UUID NOT NULL,
    "evaluation_type" TEXT NOT NULL,
    "evaluation_date" DATE NOT NULL,
    "evaluator_name" TEXT,
    "evaluator_role" TEXT,
    "punctuality_rating" INTEGER,
    "attendance_rating" INTEGER,
    "technical_skills_rating" INTEGER,
    "work_quality_rating" INTEGER,
    "teamwork_rating" INTEGER,
    "communication_rating" INTEGER,
    "initiative_rating" INTEGER,
    "safety_compliance_rating" INTEGER,
    "overall_rating" DECIMAL(3,2),
    "strengths" TEXT,
    "areas_for_improvement" TEXT,
    "additional_comments" TEXT,
    "recommendation" TEXT,
    "supervisor_signature_url" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisor_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."suppliers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(100),
    "contact_person" VARCHAR(255),
    "contact_email" VARCHAR(255),
    "contact_phone" VARCHAR(50),
    "address" TEXT,
    "tax_id" VARCHAR(100),
    "payment_terms" VARCHAR(100),
    "rating" DECIMAL(3,2),
    "is_active" BOOLEAN DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "subject" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "priority" TEXT DEFAULT 'medium',
    "status" TEXT DEFAULT 'open',
    "assigned_to" UUID,
    "resolution" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."supported_locales" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "native_name" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "is_rtl" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supported_locales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."system_health_metrics" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "metric_type" TEXT NOT NULL,
    "value" DECIMAL NOT NULL,
    "unit" TEXT,
    "tags" JSONB DEFAULT '{}',
    "recorded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_health_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."system_notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT DEFAULT 'info',
    "target_audience" TEXT DEFAULT 'all',
    "start_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "end_at" TIMESTAMPTZ(6),
    "is_dismissible" BOOLEAN DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."system_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "category" VARCHAR(100) NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "is_encrypted" BOOLEAN NOT NULL DEFAULT false,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_config" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "config_key" TEXT NOT NULL,
    "config_value" JSONB NOT NULL,
    "description" TEXT,
    "is_sensitive" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_feature_flags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "feature_key" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "configuration" JSONB DEFAULT '{}',
    "enabled_at" TIMESTAMPTZ(6),
    "disabled_at" TIMESTAMPTZ(6),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_feature_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_feature_overrides" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "feature_key" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL,
    "override_reason" TEXT,
    "overridden_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_feature_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "plan_id" UUID,
    "status" TEXT DEFAULT 'active',
    "started_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "addons" JSONB DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_security_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "require_mfa" BOOLEAN DEFAULT false,
    "password_min_length" INTEGER DEFAULT 8,
    "password_require_special" BOOLEAN DEFAULT true,
    "session_timeout_minutes" INTEGER DEFAULT 480,
    "max_login_attempts" INTEGER DEFAULT 5,
    "lockout_duration_minutes" INTEGER DEFAULT 30,
    "ip_whitelist" TEXT[],
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_security_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "setting_category" TEXT NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_subscription" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "plan_id" UUID,
    "status" TEXT NOT NULL,
    "current_period_start" TIMESTAMPTZ(6),
    "current_period_end" TIMESTAMPTZ(6),
    "cancel_at_period_end" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "trial_ends_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),

    CONSTRAINT "tenant_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "domain" VARCHAR(255),
    "status" VARCHAR(50) NOT NULL DEFAULT 'trial',
    "settings" JSONB DEFAULT '{}',
    "timezone" VARCHAR(100) NOT NULL DEFAULT 'Africa/Nairobi',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'KES',
    "country_code" VARCHAR(2) NOT NULL,
    "subscription_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN DEFAULT true,
    "subscription_status" TEXT DEFAULT 'active',
    "subscription_tier" TEXT DEFAULT 'trial',
    "max_schools" INTEGER DEFAULT 1,
    "max_students" INTEGER DEFAULT 100,
    "max_staff" INTEGER DEFAULT 20,
    "features" JSONB DEFAULT '{}',
    "country_preset_id" TEXT,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."term_grade_summaries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "term_id" UUID NOT NULL,
    "total_score" DECIMAL(6,2) NOT NULL,
    "total_possible" DECIMAL(6,2) NOT NULL DEFAULT 100,
    "percentage" DECIMAL(5,2) DEFAULT ((total_score / total_possible) * (100)::numeric),
    "letter_grade" VARCHAR(5),
    "points" DECIMAL(4,2),
    "class_position" INTEGER,
    "out_of" INTEGER,
    "teacher_comment" TEXT,
    "hod_comment" TEXT,
    "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "term_grade_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."terms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "number" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tertiary_exam_invigilators" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "tertiary_exam_timetable_id" UUID NOT NULL,
    "exam_venue_id" UUID,
    "staff_id" UUID NOT NULL,
    "invigilator_role" VARCHAR(50) NOT NULL,
    "assigned_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(50) DEFAULT 'assigned',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tertiary_exam_invigilators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tertiary_exam_timetable" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_period_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "exam_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "exam_code" VARCHAR(100),
    "instructions" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tertiary_exam_timetable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."thesis_examiners" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "thesis_id" UUID NOT NULL,
    "examiner_id" UUID NOT NULL,
    "examiner_type" TEXT DEFAULT 'internal',
    "recommendation" TEXT,
    "comments" TEXT,
    "submitted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thesis_examiners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."thesis_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "abstract" TEXT,
    "thesis_type" TEXT NOT NULL,
    "supervisor_id" UUID NOT NULL,
    "co_supervisor_id" UUID,
    "submission_date" DATE,
    "defense_date" DATE,
    "status" TEXT DEFAULT 'in_progress',
    "grade" TEXT,
    "document_url" TEXT,
    "examiner_comments" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thesis_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."timetable_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "timetable_id" UUID NOT NULL,
    "class_section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_id" UUID,
    "day_of_week" VARCHAR(20) NOT NULL,
    "period_number" INTEGER NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "room" VARCHAR(100),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."timetable_slots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "slot_type" TEXT DEFAULT 'lesson',
    "day_of_week" INTEGER,
    "order_index" INTEGER,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."timetables" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."toilet_training_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "log_date" DATE NOT NULL,
    "log_time" TIME(6) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "success" BOOLEAN NOT NULL,
    "location" VARCHAR(50),
    "prompted" BOOLEAN DEFAULT true,
    "notes" TEXT,
    "recorded_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "toilet_training_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."trade_departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "hod_id" UUID,
    "trade_category" TEXT,
    "certification_body" TEXT,
    "equipment_requirements" TEXT,
    "workshop_location" TEXT,
    "max_capacity" INTEGER DEFAULT 30,
    "is_active" BOOLEAN DEFAULT true,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transcript_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "request_type" TEXT DEFAULT 'official',
    "purpose" TEXT,
    "destination" TEXT,
    "status" TEXT DEFAULT 'pending',
    "fee_paid" BOOLEAN DEFAULT false,
    "processed_by" UUID,
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transcript_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transcripts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "semester_gpa" DECIMAL(4,2),
    "cumulative_gpa" DECIMAL(4,2),
    "credits_attempted" INTEGER DEFAULT 0,
    "credits_earned" INTEGER DEFAULT 0,
    "is_finalized" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transcripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."translations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "locale_code" TEXT NOT NULL,
    "namespace" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "is_custom" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "stop_id" UUID,
    "academic_year_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_drivers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "staff_id" UUID,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "national_id" VARCHAR(100),
    "license_number" VARCHAR(100) NOT NULL,
    "license_expiry" DATE NOT NULL,
    "license_class" VARCHAR(50),
    "date_of_birth" DATE,
    "hire_date" DATE,
    "emergency_contact_name" VARCHAR(255),
    "emergency_contact_phone" VARCHAR(20),
    "status" VARCHAR(50) DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_routes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "route_name" VARCHAR(255) NOT NULL,
    "route_code" VARCHAR(50),
    "description" TEXT,
    "vehicle_registration" VARCHAR(100),
    "driver_name" VARCHAR(255),
    "driver_phone" VARCHAR(20),
    "capacity" INTEGER,
    "monthly_fee" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_stops" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "route_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "pickup_time" TIME(6),
    "dropoff_time" TIME(6),
    "sequence_order" INTEGER,
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "address" TEXT,
    "landmark" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_trips" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "vehicle_id" UUID,
    "route_id" UUID,
    "driver_id" UUID,
    "trip_date" DATE NOT NULL,
    "departure_time" TIME(6),
    "arrival_time" TIME(6),
    "purpose" TEXT,
    "status" VARCHAR(50) DEFAULT 'scheduled',
    "passenger_count" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transport_vehicles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "vehicle_registration" VARCHAR(50) NOT NULL,
    "vehicle_type" VARCHAR(50) NOT NULL,
    "make" VARCHAR(100),
    "model" VARCHAR(100),
    "year" INTEGER,
    "capacity" INTEGER NOT NULL,
    "insurance_policy" VARCHAR(100),
    "insurance_expiry" DATE,
    "last_service_date" DATE,
    "next_service_due" DATE,
    "status" VARCHAR(50) DEFAULT 'active',
    "condition" VARCHAR(50) DEFAULT 'good',
    "fuel_type" VARCHAR(50),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "current_mileage" INTEGER,

    CONSTRAINT "transport_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."university_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "university_name" VARCHAR(255) NOT NULL,
    "country" VARCHAR(100),
    "program_applied" VARCHAR(255) NOT NULL,
    "application_type" VARCHAR(100),
    "application_date" DATE,
    "deadline" DATE,
    "status" VARCHAR(50) DEFAULT 'preparing',
    "offer_type" VARCHAR(50),
    "scholarship_amount" DECIMAL(12,2),
    "documents_submitted" JSONB DEFAULT '[]',
    "notes" TEXT,
    "counselor_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."university_courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "credits" INTEGER NOT NULL DEFAULT 3,
    "lecture_hours" INTEGER DEFAULT 0,
    "lab_hours" INTEGER DEFAULT 0,
    "tutorial_hours" INTEGER DEFAULT 0,
    "prerequisites" JSONB DEFAULT '[]',
    "corequisites" JSONB DEFAULT '[]',
    "course_level" TEXT,
    "is_elective" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "syllabus_url" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."university_hostels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "hostel_name" VARCHAR(255) NOT NULL,
    "hostel_code" VARCHAR(50) NOT NULL,
    "hostel_type" VARCHAR(50),
    "total_rooms" INTEGER NOT NULL,
    "total_capacity" INTEGER NOT NULL,
    "current_occupancy" INTEGER DEFAULT 0,
    "warden_id" UUID,
    "location" VARCHAR(255),
    "facilities" JSONB,
    "mess_attached" BOOLEAN DEFAULT false,
    "fee_per_semester" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_hostels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."usage_snapshots_daily" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "snapshot_date" DATE NOT NULL,
    "active_students" INTEGER DEFAULT 0,
    "active_staff" INTEGER DEFAULT 0,
    "total_logins" INTEGER DEFAULT 0,
    "api_calls" INTEGER DEFAULT 0,
    "storage_used_mb" INTEGER DEFAULT 0,
    "sms_sent" INTEGER DEFAULT 0,
    "emails_sent" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_snapshots_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_2fa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "method" TEXT NOT NULL,
    "secret" TEXT,
    "backup_codes" TEXT[],
    "is_enabled" BOOLEAN DEFAULT false,
    "verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_2fa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_accessibility_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "high_contrast" BOOLEAN DEFAULT false,
    "font_size" TEXT DEFAULT 'medium',
    "screen_reader_optimized" BOOLEAN DEFAULT false,
    "reduce_motion" BOOLEAN DEFAULT false,
    "keyboard_navigation" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_accessibility_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_identity" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID,
    "username" TEXT NOT NULL,
    "canonical_username" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "last_reauth_at" TIMESTAMPTZ(6),

    CONSTRAINT "user_identity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "invited_by" UUID,
    "token" TEXT NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_invitations_v2" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "school_id" UUID,
    "invited_by" UUID NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "display_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20),
    "role" VARCHAR(50) NOT NULL,
    "department_id" UUID,
    "class_id" UUID,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "invitation_token" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "tenant_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invitations_v2_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_locale_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "locale_code" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT DEFAULT 'Africa/Nairobi',
    "date_format" TEXT DEFAULT 'DD/MM/YYYY',
    "time_format" TEXT DEFAULT '24h',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_locale_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_mfa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "method" TEXT NOT NULL,
    "is_enabled" BOOLEAN DEFAULT false,
    "secret_encrypted" TEXT,
    "backup_codes_encrypted" TEXT,
    "verified_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_mfa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_mfa_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "require_mfa" BOOLEAN DEFAULT false,
    "preferred_method" TEXT,
    "recovery_email" TEXT,
    "recovery_phone" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_mfa_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID,
    "school_id" UUID,
    "role" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_new_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_security_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "two_factor_enabled" BOOLEAN DEFAULT false,
    "two_factor_method" TEXT,
    "two_factor_phone" TEXT,
    "backup_codes" JSONB,
    "otp_channels" JSONB,
    "session_timeout_minutes" INTEGER DEFAULT 30,
    "auto_logout_enabled" BOOLEAN DEFAULT true,
    "remember_device_enabled" BOOLEAN DEFAULT true,
    "profile_visibility" TEXT DEFAULT 'school',
    "data_sharing_enabled" BOOLEAN DEFAULT false,
    "analytics_tracking_enabled" BOOLEAN DEFAULT true,
    "login_alerts_enabled" BOOLEAN DEFAULT true,
    "password_change_alerts_enabled" BOOLEAN DEFAULT true,
    "security_alerts_enabled" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_security_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID,
    "session_token" TEXT NOT NULL,
    "ip_address" INET,
    "user_agent" TEXT,
    "device_info" JSONB,
    "started_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "last_active_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ended_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN DEFAULT true,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20),
    "password_hash" VARCHAR(255),
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "preferred_name" VARCHAR(100),
    "avatar_url" TEXT,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "email_verified_at" TIMESTAMPTZ(6),
    "phone_verified_at" TIMESTAMPTZ(6),
    "last_login_at" TIMESTAMPTZ(6),
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "two_factor_secret" VARCHAR(255),
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "timezone" VARCHAR(100),
    "settings" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."visitor_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "visitor_name" TEXT NOT NULL,
    "visitor_phone" TEXT,
    "visitor_email" TEXT,
    "visitor_id_type" TEXT,
    "visitor_id_number" TEXT,
    "company_name" TEXT,
    "purpose" TEXT NOT NULL,
    "visiting" TEXT NOT NULL,
    "badge_number" TEXT,
    "vehicle_registration" TEXT,
    "check_in_time" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "check_out_time" TIMESTAMPTZ(6),
    "status" TEXT NOT NULL DEFAULT 'checked_in',
    "escorted_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."webhook_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "endpoint_id" UUID NOT NULL,
    "event_type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "attempts" INTEGER DEFAULT 0,
    "response_code" INTEGER,
    "response_body" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."webhook_endpoints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secret" TEXT,
    "events" TEXT[],
    "is_active" BOOLEAN DEFAULT true,
    "last_triggered_at" TIMESTAMPTZ(6),
    "failure_count" INTEGER DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."whatsapp_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "provider" TEXT DEFAULT 'meta',
    "api_key_encrypted" TEXT,
    "phone_number_id" TEXT,
    "business_account_id" TEXT,
    "is_active" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."workflow_executions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "status" TEXT DEFAULT 'pending',
    "trigger_data" JSONB,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "execution_log" JSONB DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."workshop_equipment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "trade_department_id" UUID,
    "name" TEXT NOT NULL,
    "equipment_code" TEXT,
    "category" TEXT,
    "description" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "serial_number" TEXT,
    "purchase_date" DATE,
    "purchase_price" DECIMAL(12,2),
    "supplier" TEXT,
    "warranty_expiry" DATE,
    "status" TEXT DEFAULT 'available',
    "condition" TEXT DEFAULT 'good',
    "location" TEXT,
    "last_maintenance_date" DATE,
    "next_maintenance_date" DATE,
    "maintenance_notes" TEXT,
    "usage_count" INTEGER DEFAULT 0,
    "photo_url" TEXT,
    "manual_url" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workshop_equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."verification_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "identifier" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "verified" BOOLEAN DEFAULT false,

    CONSTRAINT "verification_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."backup_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "is_used" BOOLEAN DEFAULT false,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."trusted_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "device_fingerprint" TEXT NOT NULL,
    "device_name" TEXT,
    "device_type" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "ip_address" TEXT,
    "last_used_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trusted_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."login_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "email" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "success" BOOLEAN NOT NULL,
    "failure_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ip_whitelist" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "ip_address" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),

    CONSTRAINT "ip_whitelist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."security_audit_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "event_type" TEXT NOT NULL,
    "severity" VARCHAR(20) NOT NULL,
    "description" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "metadata" JSONB,
    "resolved" BOOLEAN DEFAULT false,
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_instance_id_idx" ON "auth"."audit_log_entries"("instance_id");

-- CreateIndex
CREATE INDEX "flow_state_created_at_idx" ON "auth"."flow_state"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_auth_code" ON "auth"."flow_state"("auth_code");

-- CreateIndex
CREATE INDEX "idx_user_id_auth_method" ON "auth"."flow_state"("user_id", "authentication_method");

-- CreateIndex
CREATE INDEX "identities_email_idx" ON "auth"."identities"("email");

-- CreateIndex
CREATE INDEX "identities_user_id_idx" ON "auth"."identities"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "identities_provider_id_provider_unique" ON "auth"."identities"("provider_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "mfa_amr_claims_session_id_authentication_method_pkey" ON "auth"."mfa_amr_claims"("session_id", "authentication_method");

-- CreateIndex
CREATE INDEX "mfa_challenge_created_at_idx" ON "auth"."mfa_challenges"("created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "mfa_factors_last_challenged_at_key" ON "auth"."mfa_factors"("last_challenged_at");

-- CreateIndex
CREATE INDEX "factor_id_created_at_idx" ON "auth"."mfa_factors"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "mfa_factors_user_id_idx" ON "auth"."mfa_factors"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "unique_phone_factor_per_user" ON "auth"."mfa_factors"("user_id", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_authorizations_authorization_id_key" ON "auth"."oauth_authorizations"("authorization_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_authorizations_authorization_code_key" ON "auth"."oauth_authorizations"("authorization_code");

-- CreateIndex
CREATE INDEX "idx_oauth_client_states_created_at" ON "auth"."oauth_client_states"("created_at");

-- CreateIndex
CREATE INDEX "oauth_clients_deleted_at_idx" ON "auth"."oauth_clients"("deleted_at");

-- CreateIndex
CREATE INDEX "oauth_consents_user_order_idx" ON "auth"."oauth_consents"("user_id", "granted_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "oauth_consents_user_client_unique" ON "auth"."oauth_consents"("user_id", "client_id");

-- CreateIndex
CREATE INDEX "one_time_tokens_relates_to_hash_idx" ON "auth"."one_time_tokens" USING HASH ("relates_to");

-- CreateIndex
CREATE INDEX "one_time_tokens_token_hash_hash_idx" ON "auth"."one_time_tokens" USING HASH ("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "one_time_tokens_user_id_token_type_key" ON "auth"."one_time_tokens"("user_id", "token_type");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_unique" ON "auth"."refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "refresh_tokens_instance_id_idx" ON "auth"."refresh_tokens"("instance_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_instance_id_user_id_idx" ON "auth"."refresh_tokens"("instance_id", "user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_parent_idx" ON "auth"."refresh_tokens"("parent");

-- CreateIndex
CREATE INDEX "refresh_tokens_session_id_revoked_idx" ON "auth"."refresh_tokens"("session_id", "revoked");

-- CreateIndex
CREATE INDEX "refresh_tokens_updated_at_idx" ON "auth"."refresh_tokens"("updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "saml_providers_entity_id_key" ON "auth"."saml_providers"("entity_id");

-- CreateIndex
CREATE INDEX "saml_providers_sso_provider_id_idx" ON "auth"."saml_providers"("sso_provider_id");

-- CreateIndex
CREATE INDEX "saml_relay_states_created_at_idx" ON "auth"."saml_relay_states"("created_at" DESC);

-- CreateIndex
CREATE INDEX "saml_relay_states_for_email_idx" ON "auth"."saml_relay_states"("for_email");

-- CreateIndex
CREATE INDEX "saml_relay_states_sso_provider_id_idx" ON "auth"."saml_relay_states"("sso_provider_id");

-- CreateIndex
CREATE INDEX "sessions_not_after_idx" ON "auth"."sessions"("not_after" DESC);

-- CreateIndex
CREATE INDEX "sessions_oauth_client_id_idx" ON "auth"."sessions"("oauth_client_id");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "auth"."sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_id_created_at_idx" ON "auth"."sessions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "sso_domains_sso_provider_id_idx" ON "auth"."sso_domains"("sso_provider_id");

-- CreateIndex
CREATE INDEX "sso_providers_resource_id_pattern_idx" ON "auth"."sso_providers"("resource_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "auth"."users"("phone");

-- CreateIndex
CREATE INDEX "users_instance_id_idx" ON "auth"."users"("instance_id");

-- CreateIndex
CREATE INDEX "users_is_anonymous_idx" ON "auth"."users"("is_anonymous");

-- CreateIndex
CREATE INDEX "idx_academic_advisors_advisor_id_fk" ON "public"."academic_advisors"("advisor_id");

-- CreateIndex
CREATE INDEX "idx_academic_advisors_program_id_fk" ON "public"."academic_advisors"("program_id");

-- CreateIndex
CREATE INDEX "idx_academic_advisors_student_id_fk" ON "public"."academic_advisors"("student_id");

-- CreateIndex
CREATE INDEX "idx_academic_departments_chair_id_fk" ON "public"."academic_departments"("chair_id");

-- CreateIndex
CREATE INDEX "idx_academic_departments_deputy_chair_id_fk" ON "public"."academic_departments"("deputy_chair_id");

-- CreateIndex
CREATE INDEX "idx_academic_departments_faculty" ON "public"."academic_departments"("faculty_id");

-- CreateIndex
CREATE INDEX "idx_academic_departments_tenant" ON "public"."academic_departments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_departments_tenant_id_code_key" ON "public"."academic_departments"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "idx_academic_programs_coordinator_id_fk" ON "public"."academic_programs"("coordinator_id");

-- CreateIndex
CREATE INDEX "idx_academic_programs_department" ON "public"."academic_programs"("department_id");

-- CreateIndex
CREATE INDEX "idx_academic_programs_dept" ON "public"."academic_programs"("department_id");

-- CreateIndex
CREATE INDEX "idx_academic_programs_tenant" ON "public"."academic_programs"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_programs_tenant_id_code_key" ON "public"."academic_programs"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "idx_academic_years_created_at" ON "public"."academic_years"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_academic_years_tenant" ON "public"."academic_years"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_tenant_id_name_key" ON "public"."academic_years"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "idx_activity_assessments_date" ON "public"."activity_assessments"("assessment_date" DESC);

-- CreateIndex
CREATE INDEX "idx_activity_assessments_student" ON "public"."activity_assessments"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_activity_participants_activity_id" ON "public"."activity_participants"("activity_id");

-- CreateIndex
CREATE INDEX "idx_activity_participants_participant_id" ON "public"."activity_participants"("participant_id");

-- CreateIndex
CREATE INDEX "idx_activity_participation_activity" ON "public"."activity_participation"("activity_id");

-- CreateIndex
CREATE INDEX "idx_activity_participation_student" ON "public"."activity_participation"("student_id");

-- CreateIndex
CREATE INDEX "idx_activity_participation_tenant" ON "public"."activity_participation"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_activity_participation_year" ON "public"."activity_participation"("academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "activity_participation_activity_id_student_id_academic_year_key" ON "public"."activity_participation"("activity_id", "student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_activity_sessions_activity" ON "public"."activity_sessions"("activity_id");

-- CreateIndex
CREATE INDEX "idx_activity_sessions_date" ON "public"."activity_sessions"("session_date" DESC);

-- CreateIndex
CREATE INDEX "idx_activity_sessions_tenant" ON "public"."activity_sessions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "admission_number_settings_tenant_id_key" ON "public"."admission_number_settings"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_settings_tenant_id_feature_key_key" ON "public"."ai_settings"("tenant_id", "feature_key");

-- CreateIndex
CREATE UNIQUE INDEX "alumni_student_id_key" ON "public"."alumni"("student_id");

-- CreateIndex
CREATE INDEX "idx_alumni_created_at" ON "public"."alumni"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_graduation_year" ON "public"."alumni"("graduation_year" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_last_class_id_fk" ON "public"."alumni"("last_class_id");

-- CreateIndex
CREATE INDEX "idx_alumni_status" ON "public"."alumni"("status");

-- CreateIndex
CREATE INDEX "idx_alumni_tenant" ON "public"."alumni"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_alumni_contributions_alumni" ON "public"."alumni_contributions"("alumni_id");

-- CreateIndex
CREATE INDEX "idx_alumni_contributions_amount" ON "public"."alumni_contributions"("tenant_id", "amount" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_contributions_date" ON "public"."alumni_contributions"("contribution_date" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_contributions_tenant" ON "public"."alumni_contributions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_alumni_contributions_type" ON "public"."alumni_contributions"("contribution_type");

-- CreateIndex
CREATE INDEX "idx_alumni_employment_alumni" ON "public"."alumni_employment"("alumni_id");

-- CreateIndex
CREATE INDEX "idx_alumni_employment_created_at" ON "public"."alumni_employment"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_event_registrations_alumni" ON "public"."alumni_event_registrations"("alumni_id");

-- CreateIndex
CREATE INDEX "idx_alumni_event_registrations_event" ON "public"."alumni_event_registrations"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "alumni_event_registrations_event_id_alumni_id_key" ON "public"."alumni_event_registrations"("event_id", "alumni_id");

-- CreateIndex
CREATE INDEX "idx_alumni_events_created_at" ON "public"."alumni_events"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_alumni_events_organizer_id_fk" ON "public"."alumni_events"("organizer_id");

-- CreateIndex
CREATE INDEX "idx_alumni_events_tenant" ON "public"."alumni_events"("tenant_id", "event_date" DESC);

-- CreateIndex
CREATE INDEX "idx_analytics_events_created" ON "public"."analytics_events"("created_at");

-- CreateIndex
CREATE INDEX "idx_analytics_events_created_at" ON "public"."analytics_events"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_analytics_events_tenant" ON "public"."analytics_events"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_analytics_events_type" ON "public"."analytics_events"("event_type");

-- CreateIndex
CREATE INDEX "idx_analytics_events_user" ON "public"."analytics_events"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_monthly_metrics_report_month_key" ON "public"."analytics_monthly_metrics"("report_month");

-- CreateIndex
CREATE INDEX "idx_announcements_author_id_fk" ON "public"."announcements"("author_id");

-- CreateIndex
CREATE INDEX "idx_announcements_created_at" ON "public"."announcements"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_announcements_published" ON "public"."announcements"("is_published", "publish_at");

-- CreateIndex
CREATE INDEX "idx_announcements_target_class_id_fk" ON "public"."announcements"("target_class_id");

-- CreateIndex
CREATE INDEX "idx_announcements_target_grade_id_fk" ON "public"."announcements"("target_grade_id");

-- CreateIndex
CREATE INDEX "idx_announcements_tenant" ON "public"."announcements"("tenant_id", "publish_at" DESC);

-- CreateIndex
CREATE INDEX "idx_announcements_tenant_date" ON "public"."announcements"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_api_keys_prefix" ON "public"."api_keys"("key_prefix");

-- CreateIndex
CREATE INDEX "idx_api_keys_tenant" ON "public"."api_keys"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_assessment_types_organization_id" ON "public"."assessment_types"("organization_id");

-- CreateIndex
CREATE INDEX "idx_assessment_types_tenant" ON "public"."assessment_types"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_types_tenant_id_organization_id_code_key" ON "public"."assessment_types"("tenant_id", "organization_id", "code");

-- CreateIndex
CREATE INDEX "idx_assessments_class" ON "public"."assessments"("class_section_id");

-- CreateIndex
CREATE INDEX "idx_assessments_course" ON "public"."assessments"("course_id");

-- CreateIndex
CREATE INDEX "idx_assessments_created_at" ON "public"."assessments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_assessments_published" ON "public"."assessments"("tenant_id", "is_published");

-- CreateIndex
CREATE INDEX "idx_assessments_subject" ON "public"."assessments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_assessments_tenant" ON "public"."assessments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_assessments_term" ON "public"."assessments"("term_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_asset_id" ON "public"."asset_assignments"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_assigned_to" ON "public"."asset_assignments"("assigned_to");

-- CreateIndex
CREATE INDEX "idx_asset_assignments_created_by_fk" ON "public"."asset_assignments"("created_by");

-- CreateIndex
CREATE INDEX "idx_asset_categories_org" ON "public"."asset_categories"("organization_id");

-- CreateIndex
CREATE INDEX "idx_asset_categories_tenant" ON "public"."asset_categories"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "asset_categories_tenant_id_category_name_key" ON "public"."asset_categories"("tenant_id", "category_name");

-- CreateIndex
CREATE INDEX "idx_asset_maintenance_asset" ON "public"."asset_maintenance"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_maintenance_date" ON "public"."asset_maintenance"("maintenance_date" DESC);

-- CreateIndex
CREATE INDEX "idx_asset_transfers_approved_by_fk" ON "public"."asset_transfers"("approved_by");

-- CreateIndex
CREATE INDEX "idx_asset_transfers_asset" ON "public"."asset_transfers"("asset_id");

-- CreateIndex
CREATE INDEX "idx_asset_transfers_date" ON "public"."asset_transfers"("transfer_date" DESC);

-- CreateIndex
CREATE INDEX "idx_asset_transfers_from_user" ON "public"."asset_transfers"("from_user");

-- CreateIndex
CREATE INDEX "idx_asset_transfers_to_user" ON "public"."asset_transfers"("to_user");

-- CreateIndex
CREATE INDEX "idx_assets_category" ON "public"."assets"("asset_category_id");

-- CreateIndex
CREATE INDEX "idx_assets_org" ON "public"."assets"("organization_id");

-- CreateIndex
CREATE INDEX "idx_assets_status" ON "public"."assets"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_assets_tenant" ON "public"."assets"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "assets_tenant_id_asset_code_key" ON "public"."assets"("tenant_id", "asset_code");

-- CreateIndex
CREATE INDEX "idx_assignment_files_assignment" ON "public"."assignment_files"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_assignment_reminder_rules_assignment" ON "public"."assignment_reminder_rules"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_assignment" ON "public"."assignment_submissions"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_created_at" ON "public"."assignment_submissions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_graded_by_fk" ON "public"."assignment_submissions"("graded_by");

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_student" ON "public"."assignment_submissions"("student_id", "status");

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_tenant_id_fk" ON "public"."assignment_submissions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignment_submissions_assignment_id_student_id_key" ON "public"."assignment_submissions"("assignment_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_assignments_class" ON "public"."assignments"("class_id");

-- CreateIndex
CREATE INDEX "idx_assignments_due" ON "public"."assignments"("due_date");

-- CreateIndex
CREATE INDEX "idx_assignments_subject" ON "public"."assignments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_attachment_logbooks_attachment" ON "public"."attachment_logbooks"("attachment_id", "entry_date" DESC);

-- CreateIndex
CREATE INDEX "idx_attachment_logbooks_created_at" ON "public"."attachment_logbooks"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_attachment_logbooks_tenant_id_fk" ON "public"."attachment_logbooks"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_approved_by_fk" ON "public"."attachment_placements"("approved_by");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_institution_supervisor_id_fk" ON "public"."attachment_placements"("institution_supervisor_id");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_partner" ON "public"."attachment_placements"("partner_id");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_status" ON "public"."attachment_placements"("status");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_student" ON "public"."attachment_placements"("student_id");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_tenant" ON "public"."attachment_placements"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_attachment_placements_trade_department_id_fk" ON "public"."attachment_placements"("trade_department_id");

-- CreateIndex
CREATE INDEX "idx_attendance_date" ON "public"."attendance"("date");

-- CreateIndex
CREATE INDEX "idx_attendance_student" ON "public"."attendance"("student_id");

-- CreateIndex
CREATE INDEX "idx_attendance_tenant" ON "public"."attendance"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_attendance_entries_created_at" ON "public"."attendance_entries"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_attendance_entries_record" ON "public"."attendance_entries"("attendance_record_id");

-- CreateIndex
CREATE INDEX "idx_attendance_entries_status" ON "public"."attendance_entries"("tenant_id", "student_id", "status");

-- CreateIndex
CREATE INDEX "idx_attendance_entries_student" ON "public"."attendance_entries"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_entries_attendance_record_id_student_id_key" ON "public"."attendance_entries"("attendance_record_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_attendance_patterns_student" ON "public"."attendance_patterns"("student_id");

-- CreateIndex
CREATE INDEX "idx_attendance_records_class" ON "public"."attendance_records"("class_id", "date");

-- CreateIndex
CREATE INDEX "idx_attendance_records_created_at" ON "public"."attendance_records"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_attendance_records_date" ON "public"."attendance_records"("tenant_id", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_attendance_records_marked_by_fk" ON "public"."attendance_records"("marked_by");

-- CreateIndex
CREATE INDEX "idx_attendance_records_status" ON "public"."attendance_records"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_tenant_id_class_id_date_key" ON "public"."attendance_records"("tenant_id", "class_id", "date");

-- CreateIndex
CREATE INDEX "idx_audit_logs_action" ON "public"."audit_logs"("action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_logs_created_at" ON "public"."audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_logs_resource" ON "public"."audit_logs"("resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_tenant" ON "public"."audit_logs"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_logs_tenant_action" ON "public"."audit_logs"("tenant_id", "action");

-- CreateIndex
CREATE INDEX "idx_audit_logs_user_date" ON "public"."audit_logs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_bank_account_settings_created_at" ON "public"."bank_account_settings"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_bank_account_settings_tenant" ON "public"."bank_account_settings"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "bank_account_settings_tenant_id_account_number_key" ON "public"."bank_account_settings"("tenant_id", "account_number");

-- CreateIndex
CREATE INDEX "idx_bece_prep_modules_subject" ON "public"."bece_prep_modules"("tenant_id", "subject");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_dorm" ON "public"."bed_allocations"("dormitory_id");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_room" ON "public"."bed_allocations"("dormitory_room_id");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_status" ON "public"."bed_allocations"("status");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_student" ON "public"."bed_allocations"("student_id");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_tenant" ON "public"."bed_allocations"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_bed_allocations_year" ON "public"."bed_allocations"("academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "bed_allocations_dormitory_room_id_bed_number_academic_year__key" ON "public"."bed_allocations"("dormitory_room_id", "bed_number", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "bed_allocations_student_id_academic_year_id_key" ON "public"."bed_allocations"("student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_created_at" ON "public"."behavior_incidents"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_date" ON "public"."behavior_incidents"("incident_date");

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_reported_by_fk" ON "public"."behavior_incidents"("reported_by");

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_severity" ON "public"."behavior_incidents"("severity");

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_status" ON "public"."behavior_incidents"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_behavior_incidents_student" ON "public"."behavior_incidents"("student_id");

-- CreateIndex
CREATE INDEX "idx_book_loans_borrower" ON "public"."book_loans"("borrower_id");

-- CreateIndex
CREATE INDEX "idx_book_loans_status" ON "public"."book_loans"("status");

-- CreateIndex
CREATE INDEX "idx_book_loans_tenant" ON "public"."book_loans"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_broadcast_logs_approved_by_fk" ON "public"."broadcast_logs"("approved_by");

-- CreateIndex
CREATE INDEX "idx_broadcast_logs_initiated_by_fk" ON "public"."broadcast_logs"("initiated_by");

-- CreateIndex
CREATE INDEX "idx_broadcast_logs_template_id_fk" ON "public"."broadcast_logs"("template_id");

-- CreateIndex
CREATE INDEX "idx_broadcast_logs_tenant_id_fk" ON "public"."broadcast_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_broadcast_message_logs_broadcast_id" ON "public"."broadcast_message_logs"("broadcast_id");

-- CreateIndex
CREATE INDEX "idx_broadcast_message_logs_created_at" ON "public"."broadcast_message_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_broadcast_message_logs_recipient" ON "public"."broadcast_message_logs"("recipient");

-- CreateIndex
CREATE INDEX "idx_broadcast_message_logs_status" ON "public"."broadcast_message_logs"("status");

-- CreateIndex
CREATE INDEX "idx_broadcast_message_logs_tenant_id" ON "public"."broadcast_message_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_calendar_event_attendees_event" ON "public"."calendar_event_attendees"("event_id");

-- CreateIndex
CREATE INDEX "idx_calendar_event_attendees_status" ON "public"."calendar_event_attendees"("response_status");

-- CreateIndex
CREATE INDEX "idx_calendar_event_attendees_tenant" ON "public"."calendar_event_attendees"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_calendar_event_attendees_user" ON "public"."calendar_event_attendees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_event_attendees_event_id_user_id_key" ON "public"."calendar_event_attendees"("event_id", "user_id");

-- CreateIndex
CREATE INDEX "idx_calendar_events_class_section" ON "public"."calendar_events"("class_section_id");

-- CreateIndex
CREATE INDEX "idx_calendar_events_country" ON "public"."calendar_events"("country_code");

-- CreateIndex
CREATE INDEX "idx_calendar_events_created_at" ON "public"."calendar_events"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_calendar_events_dates" ON "public"."calendar_events"("start_date", "end_date");

-- CreateIndex
CREATE INDEX "idx_calendar_events_event_type" ON "public"."calendar_events"("event_type");

-- CreateIndex
CREATE INDEX "idx_calendar_events_org" ON "public"."calendar_events"("organization_id", "event_type");

-- CreateIndex
CREATE INDEX "idx_calendar_events_target_class_id_fk" ON "public"."calendar_events"("target_class_id");

-- CreateIndex
CREATE INDEX "idx_calendar_events_target_grade_id_fk" ON "public"."calendar_events"("target_grade_id");

-- CreateIndex
CREATE INDEX "idx_calendar_events_tenant" ON "public"."calendar_events"("tenant_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "idx_career_assessments_date" ON "public"."career_assessments"("assessment_date" DESC);

-- CreateIndex
CREATE INDEX "idx_career_assessments_student" ON "public"."career_assessments"("student_id");

-- CreateIndex
CREATE INDEX "idx_career_exploration_date" ON "public"."career_exploration_activities"("tenant_id", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_child_milestone_progress_status" ON "public"."child_milestone_progress"("status");

-- CreateIndex
CREATE INDEX "idx_child_milestone_progress_student" ON "public"."child_milestone_progress"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "child_milestone_progress_student_id_milestone_id_key" ON "public"."child_milestone_progress"("student_id", "milestone_id");

-- CreateIndex
CREATE INDEX "idx_class_sections_academic_year" ON "public"."class_sections"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_class_sections_class_id_fk" ON "public"."class_sections"("class_id");

-- CreateIndex
CREATE INDEX "idx_class_sections_grade_level_id_fk" ON "public"."class_sections"("grade_level_id");

-- CreateIndex
CREATE INDEX "idx_class_sections_program" ON "public"."class_sections"("program_id");

-- CreateIndex
CREATE INDEX "idx_class_sections_tenant" ON "public"."class_sections"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_sections_tenant_id_name_academic_year_id_key" ON "public"."class_sections"("tenant_id", "name", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_subject_teachers_class_id_subject_id_teacher_id_acade_key" ON "public"."class_subject_teachers"("class_id", "subject_id", "teacher_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_class_subjects_subject_id_fk" ON "public"."class_subjects"("subject_id");

-- CreateIndex
CREATE INDEX "idx_class_subjects_teacher_id_fk" ON "public"."class_subjects"("teacher_id");

-- CreateIndex
CREATE INDEX "idx_class_subjects_tenant_id_fk" ON "public"."class_subjects"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_subjects_class_section_id_subject_id_key" ON "public"."class_subjects"("class_section_id", "subject_id");

-- CreateIndex
CREATE INDEX "idx_classes_academic_year" ON "public"."classes"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_classes_class_teacher_fk" ON "public"."classes"("class_teacher_id");

-- CreateIndex
CREATE INDEX "idx_classes_created_at" ON "public"."classes"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_classes_grade_level" ON "public"."classes"("grade_level_id");

-- CreateIndex
CREATE INDEX "idx_classes_org" ON "public"."classes"("organization_id");

-- CreateIndex
CREATE INDEX "idx_classes_tenant" ON "public"."classes"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "classes_tenant_id_academic_year_id_name_key" ON "public"."classes"("tenant_id", "academic_year_id", "name");

-- CreateIndex
CREATE INDEX "idx_clinic_visits_attended_by" ON "public"."clinic_visits"("attended_by");

-- CreateIndex
CREATE INDEX "idx_clinic_visits_created_at" ON "public"."clinic_visits"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_clinic_visits_date" ON "public"."clinic_visits"("visit_date");

-- CreateIndex
CREATE INDEX "idx_clinic_visits_student" ON "public"."clinic_visits"("student_id");

-- CreateIndex
CREATE INDEX "idx_clinic_visits_tenant_id_fk" ON "public"."clinic_visits"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_club_memberships_club" ON "public"."club_memberships"("club_id");

-- CreateIndex
CREATE INDEX "idx_club_memberships_student" ON "public"."club_memberships"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "club_memberships_club_id_student_id_academic_year_id_key" ON "public"."club_memberships"("club_id", "student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_communication_logs_created_at" ON "public"."communication_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_communication_logs_recipient" ON "public"."communication_logs"("recipient_type", "recipient_id");

-- CreateIndex
CREATE INDEX "idx_communication_logs_status" ON "public"."communication_logs"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_communication_logs_tenant" ON "public"."communication_logs"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_communication_permissions_user" ON "public"."communication_permissions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_permissions_tenant_id_user_id_key" ON "public"."communication_permissions"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_settings_tenant_id_channel_key" ON "public"."communication_settings"("tenant_id", "channel");

-- CreateIndex
CREATE INDEX "idx_communication_templates_created_by_fk" ON "public"."communication_templates"("created_by");

-- CreateIndex
CREATE INDEX "idx_communication_templates_tenant_id_fk" ON "public"."communication_templates"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_communications_status" ON "public"."communications"("status");

-- CreateIndex
CREATE INDEX "idx_communications_tenant" ON "public"."communications"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_assessor_id_fk" ON "public"."competency_assessments"("assessor_id");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_created_at" ON "public"."competency_assessments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_competency_assessments_enrollment_id_fk" ON "public"."competency_assessments"("enrollment_id");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_result" ON "public"."competency_assessments"("student_id", "overall_result");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_student" ON "public"."competency_assessments"("student_id");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_tenant_id_fk" ON "public"."competency_assessments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_competency_assessments_unit" ON "public"."competency_assessments"("unit_id");

-- CreateIndex
CREATE INDEX "idx_competency_units_created_at" ON "public"."competency_units"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_competency_units_program" ON "public"."competency_units"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "competency_units_tenant_id_unit_code_key" ON "public"."competency_units"("tenant_id", "unit_code");

-- CreateIndex
CREATE INDEX "idx_conversation_messages_conv" ON "public"."conversation_messages"("conversation_id");

-- CreateIndex
CREATE INDEX "idx_conversation_participants_conv" ON "public"."conversation_participants"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_participants_conversation_id_user_id_key" ON "public"."conversation_participants"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "idx_conversations_tenant" ON "public"."conversations"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_counseling_sessions_counselor" ON "public"."counseling_sessions"("counselor_id");

-- CreateIndex
CREATE INDEX "idx_counseling_sessions_date" ON "public"."counseling_sessions"("session_date" DESC);

-- CreateIndex
CREATE INDEX "idx_counseling_sessions_status" ON "public"."counseling_sessions"("status");

-- CreateIndex
CREATE INDEX "idx_counseling_sessions_student" ON "public"."counseling_sessions"("student_id");

-- CreateIndex
CREATE INDEX "idx_counseling_sessions_tenant" ON "public"."counseling_sessions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_country_calendar_settings_country" ON "public"."country_calendar_settings"("country_code");

-- CreateIndex
CREATE INDEX "idx_country_calendar_settings_tenant" ON "public"."country_calendar_settings"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "country_calendar_settings_tenant_id_country_code_key" ON "public"."country_calendar_settings"("tenant_id", "country_code");

-- CreateIndex
CREATE INDEX "idx_country_presets_created_at" ON "public"."country_presets"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_course_enrollments_section" ON "public"."course_enrollments"("section_id");

-- CreateIndex
CREATE INDEX "idx_course_enrollments_student" ON "public"."course_enrollments"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_enrollments_section_id_student_id_key" ON "public"."course_enrollments"("section_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_class_id_fk" ON "public"."course_materials"("class_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_course" ON "public"."course_materials"("course_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_created_at" ON "public"."course_materials"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_course_materials_organization_id_fk" ON "public"."course_materials"("organization_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_subject" ON "public"."course_materials"("subject_id", "class_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_tenant" ON "public"."course_materials"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_course_materials_uploaded_by_fk" ON "public"."course_materials"("uploaded_by");

-- CreateIndex
CREATE INDEX "idx_course_offerings_academic_year_id_fk" ON "public"."course_offerings"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_course_offerings_course" ON "public"."course_offerings"("course_id", "academic_year_id", "semester");

-- CreateIndex
CREATE INDEX "idx_course_offerings_created_at" ON "public"."course_offerings"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_course_offerings_lecturer" ON "public"."course_offerings"("lecturer_id");

-- CreateIndex
CREATE INDEX "idx_course_offerings_tenant" ON "public"."course_offerings"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_course_prerequisites_course" ON "public"."course_prerequisites"("course_id");

-- CreateIndex
CREATE INDEX "idx_course_prerequisites_created_at" ON "public"."course_prerequisites"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_course_prerequisites_prerequisite_course_id_fk" ON "public"."course_prerequisites"("prerequisite_course_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_prerequisites_course_id_prerequisite_course_id_key" ON "public"."course_prerequisites"("course_id", "prerequisite_course_id");

-- CreateIndex
CREATE INDEX "idx_course_sections_course" ON "public"."course_sections"("course_id");

-- CreateIndex
CREATE INDEX "idx_course_sections_instructor" ON "public"."course_sections"("instructor_id");

-- CreateIndex
CREATE INDEX "idx_course_sections_tenant" ON "public"."course_sections"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_sections_tenant_id_course_id_academic_year_id_semest_key" ON "public"."course_sections"("tenant_id", "course_id", "academic_year_id", "semester", "section_number");

-- CreateIndex
CREATE INDEX "idx_courses_created_at" ON "public"."courses"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_courses_level" ON "public"."courses"("level", "is_active");

-- CreateIndex
CREATE INDEX "idx_courses_tenant" ON "public"."courses"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "courses_tenant_id_course_code_key" ON "public"."courses"("tenant_id", "course_code");

-- CreateIndex
CREATE INDEX "idx_credit_note_applications_applied_by_fk" ON "public"."credit_note_applications"("applied_by");

-- CreateIndex
CREATE INDEX "idx_credit_note_applications_credit_note_id_fk" ON "public"."credit_note_applications"("credit_note_id");

-- CreateIndex
CREATE INDEX "idx_credit_note_applications_invoice_id_fk" ON "public"."credit_note_applications"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_credit_notes_created_by_fk" ON "public"."credit_notes"("created_by");

-- CreateIndex
CREATE INDEX "idx_credit_notes_refund_id_fk" ON "public"."credit_notes"("refund_id");

-- CreateIndex
CREATE INDEX "idx_credit_notes_student" ON "public"."credit_notes"("student_id");

-- CreateIndex
CREATE INDEX "idx_credit_notes_tenant" ON "public"."credit_notes"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "currency_rates_from_currency_to_currency_effective_date_key" ON "public"."currency_rates"("from_currency", "to_currency", "effective_date");

-- CreateIndex
CREATE INDEX "idx_daily_activity_reports_date" ON "public"."daily_activity_reports"("report_date" DESC);

-- CreateIndex
CREATE INDEX "idx_daily_activity_reports_student" ON "public"."daily_activity_reports"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_activity_reports_student_id_report_date_key" ON "public"."daily_activity_reports"("student_id", "report_date");

-- CreateIndex
CREATE INDEX "idx_data_export_requests_status" ON "public"."data_export_requests"("status");

-- CreateIndex
CREATE INDEX "idx_data_export_requests_tenant_id" ON "public"."data_export_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_data_export_requests_user_id" ON "public"."data_export_requests"("user_id");

-- CreateIndex
CREATE INDEX "idx_departments_created_at" ON "public"."departments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_departments_tenant" ON "public"."departments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_tenant_id_name_key" ON "public"."departments"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "idx_developmental_milestones_domain" ON "public"."developmental_milestones"("domain");

-- CreateIndex
CREATE INDEX "idx_developmental_milestones_tenant" ON "public"."developmental_milestones"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_actions_created_by_fk" ON "public"."disciplinary_actions"("created_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_actions_record_id" ON "public"."disciplinary_actions"("record_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_actions_reviewed_by_fk" ON "public"."disciplinary_actions"("reviewed_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_hearings_date" ON "public"."disciplinary_hearings"("hearing_date" DESC);

-- CreateIndex
CREATE INDEX "idx_disciplinary_hearings_decision" ON "public"."disciplinary_hearings"("tenant_id", "decision");

-- CreateIndex
CREATE INDEX "idx_disciplinary_hearings_incident" ON "public"."disciplinary_hearings"("incident_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_hearings_presided_by_fk" ON "public"."disciplinary_hearings"("presided_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_hearings_tenant" ON "public"."disciplinary_hearings"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_incidents_reported_by_fk" ON "public"."disciplinary_incidents"("reported_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_incidents_student_id_fk" ON "public"."disciplinary_incidents"("student_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_incidents_tenant_id_fk" ON "public"."disciplinary_incidents"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_records_reported_by" ON "public"."disciplinary_records"("reported_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_records_student_id" ON "public"."disciplinary_records"("student_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_hearing" ON "public"."disciplinary_sanctions"("hearing_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_imposed_by_fk" ON "public"."disciplinary_sanctions"("imposed_by");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_incident" ON "public"."disciplinary_sanctions"("incident_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_status" ON "public"."disciplinary_sanctions"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_student" ON "public"."disciplinary_sanctions"("student_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_tenant" ON "public"."disciplinary_sanctions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_disciplinary_sanctions_type" ON "public"."disciplinary_sanctions"("sanction_type");

-- CreateIndex
CREATE INDEX "idx_discipline_actions_assigned_by_fk" ON "public"."discipline_actions"("assigned_by");

-- CreateIndex
CREATE INDEX "idx_discipline_actions_completed" ON "public"."discipline_actions"("completed");

-- CreateIndex
CREATE INDEX "idx_discipline_actions_created_at" ON "public"."discipline_actions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_discipline_actions_date" ON "public"."discipline_actions"("action_date");

-- CreateIndex
CREATE INDEX "idx_discipline_actions_incident" ON "public"."discipline_actions"("incident_id");

-- CreateIndex
CREATE INDEX "idx_discipline_actions_tenant_id_fk" ON "public"."discipline_actions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_discussion_forums_class" ON "public"."discussion_forums"("class_id");

-- CreateIndex
CREATE INDEX "idx_discussion_forums_course" ON "public"."discussion_forums"("course_id");

-- CreateIndex
CREATE INDEX "idx_discussion_forums_created_at" ON "public"."discussion_forums"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_discussion_forums_created_by_fk" ON "public"."discussion_forums"("created_by");

-- CreateIndex
CREATE INDEX "idx_discussion_forums_subject_id_fk" ON "public"."discussion_forums"("subject_id");

-- CreateIndex
CREATE INDEX "idx_discussion_forums_tenant_id_fk" ON "public"."discussion_forums"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_documents_category" ON "public"."documents"("tenant_id", "category");

-- CreateIndex
CREATE INDEX "idx_documents_created_at" ON "public"."documents"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_documents_related" ON "public"."documents"("related_entity_type", "related_entity_id");

-- CreateIndex
CREATE INDEX "idx_documents_tenant" ON "public"."documents"("tenant_id", "is_archived");

-- CreateIndex
CREATE INDEX "idx_documents_uploaded_by_fk" ON "public"."documents"("uploaded_by");

-- CreateIndex
CREATE INDEX "idx_dormitories_assistant_warden_id_fk" ON "public"."dormitories"("assistant_warden_id");

-- CreateIndex
CREATE INDEX "idx_dormitories_org" ON "public"."dormitories"("organization_id");

-- CreateIndex
CREATE INDEX "idx_dormitories_tenant" ON "public"."dormitories"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_dormitories_warden" ON "public"."dormitories"("warden_id");

-- CreateIndex
CREATE UNIQUE INDEX "dormitories_tenant_id_organization_id_name_key" ON "public"."dormitories"("tenant_id", "organization_id", "name");

-- CreateIndex
CREATE INDEX "idx_dormitory_assignments_academic_year_id_fk" ON "public"."dormitory_assignments"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_dormitory_assignments_dormitory_id" ON "public"."dormitory_assignments"("dormitory_id");

-- CreateIndex
CREATE INDEX "idx_dormitory_assignments_student_id" ON "public"."dormitory_assignments"("student_id");

-- CreateIndex
CREATE INDEX "idx_dormitory_assignments_term_id_fk" ON "public"."dormitory_assignments"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "dormitory_assignments_dormitory_id_room_number_bed_number_a_key" ON "public"."dormitory_assignments"("dormitory_id", "room_number", "bed_number", "academic_year_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_dormitory_rooms_dorm" ON "public"."dormitory_rooms"("dormitory_id");

-- CreateIndex
CREATE INDEX "idx_dormitory_rooms_tenant_id_fk" ON "public"."dormitory_rooms"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "dormitory_rooms_dormitory_id_room_number_key" ON "public"."dormitory_rooms"("dormitory_id", "room_number");

-- CreateIndex
CREATE INDEX "idx_driver_vehicle_assignments_driver" ON "public"."driver_vehicle_assignments"("driver_id");

-- CreateIndex
CREATE INDEX "idx_driver_vehicle_assignments_route" ON "public"."driver_vehicle_assignments"("route_id");

-- CreateIndex
CREATE INDEX "idx_driver_vehicle_assignments_tenant" ON "public"."driver_vehicle_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_driver_vehicle_assignments_vehicle" ON "public"."driver_vehicle_assignments"("vehicle_id");

-- CreateIndex
CREATE INDEX "idx_email_logs_recipient" ON "public"."email_logs"("recipient_email");

-- CreateIndex
CREATE INDEX "idx_email_logs_status" ON "public"."email_logs"("status");

-- CreateIndex
CREATE INDEX "idx_email_logs_tenant_id" ON "public"."email_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_equipment_usage_log_equipment_id_fk" ON "public"."equipment_usage_log"("equipment_id");

-- CreateIndex
CREATE INDEX "idx_equipment_usage_log_student_id_fk" ON "public"."equipment_usage_log"("student_id");

-- CreateIndex
CREATE INDEX "idx_equipment_usage_log_user_id_fk" ON "public"."equipment_usage_log"("user_id");

-- CreateIndex
CREATE INDEX "idx_error_logs_created" ON "public"."error_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_error_logs_resolved" ON "public"."error_logs"("resolved");

-- CreateIndex
CREATE INDEX "idx_error_logs_resolved_by_fk" ON "public"."error_logs"("resolved_by");

-- CreateIndex
CREATE INDEX "idx_error_logs_severity" ON "public"."error_logs"("severity");

-- CreateIndex
CREATE INDEX "idx_error_logs_tenant" ON "public"."error_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_error_logs_user" ON "public"."error_logs"("user_id");

-- CreateIndex
CREATE INDEX "idx_exam_periods_organization_id_fk" ON "public"."exam_periods"("organization_id");

-- CreateIndex
CREATE INDEX "idx_exam_periods_semester" ON "public"."exam_periods"("semester_id");

-- CreateIndex
CREATE INDEX "idx_exam_periods_tenant_id_fk" ON "public"."exam_periods"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_exam_prep_modules_exam" ON "public"."exam_prep_modules"("exam_name");

-- CreateIndex
CREATE INDEX "idx_exam_prep_modules_subject" ON "public"."exam_prep_modules"("subject_id");

-- CreateIndex
CREATE INDEX "idx_exam_seating_created_at" ON "public"."exam_seating"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_exam_seating_entry" ON "public"."exam_seating"("exam_timetable_entry_id");

-- CreateIndex
CREATE INDEX "idx_exam_seating_room" ON "public"."exam_seating"("room");

-- CreateIndex
CREATE INDEX "idx_exam_seating_student" ON "public"."exam_seating"("student_id");

-- CreateIndex
CREATE INDEX "idx_exam_seating_tenant_id_fk" ON "public"."exam_seating"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_seating_exam_timetable_entry_id_room_seat_number_key" ON "public"."exam_seating"("exam_timetable_entry_id", "room", "seat_number");

-- CreateIndex
CREATE UNIQUE INDEX "exam_seating_exam_timetable_entry_id_student_id_key" ON "public"."exam_seating"("exam_timetable_entry_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_academic_year_id_fk" ON "public"."exam_sessions"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_created_at" ON "public"."exam_sessions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_exam_sessions_created_by_fk" ON "public"."exam_sessions"("created_by");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_dates" ON "public"."exam_sessions"("start_date", "end_date");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_organization_id_fk" ON "public"."exam_sessions"("organization_id");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_status" ON "public"."exam_sessions"("status");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_tenant" ON "public"."exam_sessions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_exam_sessions_term_id_fk" ON "public"."exam_sessions"("term_id");

-- CreateIndex
CREATE INDEX "idx_exam_timetable_date" ON "public"."exam_timetable_entries"("exam_date");

-- CreateIndex
CREATE INDEX "idx_exam_timetable_entries_created_at" ON "public"."exam_timetable_entries"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_exam_timetable_entries_grade_level_id_fk" ON "public"."exam_timetable_entries"("grade_level_id");

-- CreateIndex
CREATE INDEX "idx_exam_timetable_entries_tenant_id_fk" ON "public"."exam_timetable_entries"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_exam_timetable_session" ON "public"."exam_timetable_entries"("exam_session_id");

-- CreateIndex
CREATE INDEX "idx_exam_timetable_subject" ON "public"."exam_timetable_entries"("subject_id");

-- CreateIndex
CREATE INDEX "idx_exam_venue_allocations_tenant_id_fk" ON "public"."exam_venue_allocations"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_exam_venue_allocations_tertiary_exam_timetable_id_fk" ON "public"."exam_venue_allocations"("tertiary_exam_timetable_id");

-- CreateIndex
CREATE INDEX "idx_exam_venue_allocations_venue" ON "public"."exam_venue_allocations"("exam_venue_id");

-- CreateIndex
CREATE INDEX "idx_exam_venues_org" ON "public"."exam_venues"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_venues_tenant_id_organization_id_venue_code_key" ON "public"."exam_venues"("tenant_id", "organization_id", "venue_code");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_approved_by_fk" ON "public"."exeat_requests"("approved_by");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_dates" ON "public"."exeat_requests"("leave_start", "leave_end");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_requested_by_fk" ON "public"."exeat_requests"("requested_by");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_sign_in_by_fk" ON "public"."exeat_requests"("sign_in_by");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_sign_out_by_fk" ON "public"."exeat_requests"("sign_out_by");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_status" ON "public"."exeat_requests"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_student" ON "public"."exeat_requests"("student_id");

-- CreateIndex
CREATE INDEX "idx_exeat_requests_tenant" ON "public"."exeat_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_extra_curricular_activities_academic_year_id_fk" ON "public"."extra_curricular_activities"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_extra_curricular_activities_coordinator" ON "public"."extra_curricular_activities"("coordinator_id");

-- CreateIndex
CREATE INDEX "idx_extra_curricular_activities_org" ON "public"."extra_curricular_activities"("organization_id");

-- CreateIndex
CREATE INDEX "idx_extra_curricular_activities_tenant" ON "public"."extra_curricular_activities"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_extra_curricular_activities_type" ON "public"."extra_curricular_activities"("activity_type");

-- CreateIndex
CREATE INDEX "idx_facilities_status" ON "public"."facilities"("status");

-- CreateIndex
CREATE INDEX "idx_facilities_tenant" ON "public"."facilities"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_facilities_type" ON "public"."facilities"("type");

-- CreateIndex
CREATE INDEX "idx_faculties_dean" ON "public"."faculties"("dean_id");

-- CreateIndex
CREATE INDEX "idx_faculties_org" ON "public"."faculties"("organization_id");

-- CreateIndex
CREATE INDEX "idx_faculties_tenant" ON "public"."faculties"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "faculties_tenant_id_organization_id_faculty_code_key" ON "public"."faculties"("tenant_id", "organization_id", "faculty_code");

-- CreateIndex
CREATE INDEX "idx_fee_structures_academic_year" ON "public"."fee_structures"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_fee_structures_created_at" ON "public"."fee_structures"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_fee_structures_grade_level" ON "public"."fee_structures"("grade_level_id");

-- CreateIndex
CREATE INDEX "idx_fee_structures_organization_id_fk" ON "public"."fee_structures"("organization_id");

-- CreateIndex
CREATE INDEX "idx_fee_structures_tenant" ON "public"."fee_structures"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_feeding_logs_date" ON "public"."feeding_logs"("log_date" DESC);

-- CreateIndex
CREATE INDEX "idx_feeding_logs_student" ON "public"."feeding_logs"("student_id");

-- CreateIndex
CREATE INDEX "idx_food_orders_status" ON "public"."food_orders"("status");

-- CreateIndex
CREATE INDEX "idx_food_orders_tenant" ON "public"."food_orders"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_form_ranking_history_student" ON "public"."form_ranking_history"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_form_ranking_history_term" ON "public"."form_ranking_history"("tenant_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_form_streams_grade" ON "public"."form_streams"("grade_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "form_streams_grade_level_id_academic_year_id_stream_name_key" ON "public"."form_streams"("grade_level_id", "academic_year_id", "stream_name");

-- CreateIndex
CREATE INDEX "idx_forum_posts_author" ON "public"."forum_posts"("author_id");

-- CreateIndex
CREATE INDEX "idx_forum_posts_created_at" ON "public"."forum_posts"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_forum_posts_forum" ON "public"."forum_posts"("forum_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_forum_posts_parent" ON "public"."forum_posts"("parent_post_id");

-- CreateIndex
CREATE INDEX "idx_forum_posts_tenant_id_fk" ON "public"."forum_posts"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_forum_replies_created_at" ON "public"."forum_replies"("topic_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_forum_replies_created_by" ON "public"."forum_replies"("created_by");

-- CreateIndex
CREATE INDEX "idx_forum_replies_parent" ON "public"."forum_replies"("parent_reply_id");

-- CreateIndex
CREATE INDEX "idx_forum_replies_topic" ON "public"."forum_replies"("topic_id");

-- CreateIndex
CREATE INDEX "idx_forum_topics_activity" ON "public"."forum_topics"("forum_id", "last_activity_at" DESC);

-- CreateIndex
CREATE INDEX "idx_forum_topics_created_by" ON "public"."forum_topics"("created_by");

-- CreateIndex
CREATE INDEX "idx_forum_topics_forum" ON "public"."forum_topics"("forum_id");

-- CreateIndex
CREATE INDEX "idx_forum_topics_last_activity_by_fk" ON "public"."forum_topics"("last_activity_by");

-- CreateIndex
CREATE INDEX "idx_forum_topics_tags" ON "public"."forum_topics" USING GIN ("tags");

-- CreateIndex
CREATE INDEX "idx_fuel_logs_date" ON "public"."fuel_logs"("date" DESC);

-- CreateIndex
CREATE INDEX "idx_fuel_logs_tenant" ON "public"."fuel_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_fuel_logs_vehicle" ON "public"."fuel_logs"("vehicle_id");

-- CreateIndex
CREATE INDEX "idx_gate_passes_approved_by_fk" ON "public"."gate_passes"("approved_by");

-- CreateIndex
CREATE INDEX "idx_gate_passes_requested_by_fk" ON "public"."gate_passes"("requested_by");

-- CreateIndex
CREATE INDEX "idx_gate_passes_staff_id_fk" ON "public"."gate_passes"("staff_id");

-- CreateIndex
CREATE INDEX "idx_gate_passes_status" ON "public"."gate_passes"("status");

-- CreateIndex
CREATE INDEX "idx_gate_passes_student" ON "public"."gate_passes"("student_id");

-- CreateIndex
CREATE INDEX "idx_gate_passes_tenant" ON "public"."gate_passes"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_grade_levels_created_at" ON "public"."grade_levels"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_grade_levels_org" ON "public"."grade_levels"("organization_id");

-- CreateIndex
CREATE INDEX "idx_grade_levels_tenant" ON "public"."grade_levels"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_tenant_id_organization_id_code_key" ON "public"."grade_levels"("tenant_id", "organization_id", "code");

-- CreateIndex
CREATE INDEX "idx_grade_trends_student" ON "public"."grade_trends"("student_id");

-- CreateIndex
CREATE INDEX "idx_grades_assessment" ON "public"."grades"("assessment_id");

-- CreateIndex
CREATE INDEX "idx_grades_class_subject" ON "public"."grades"("class_section_id", "subject_id", "assessment_id");

-- CreateIndex
CREATE INDEX "idx_grades_created_at" ON "public"."grades"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_grades_entered_by_fk" ON "public"."grades"("entered_by");

-- CreateIndex
CREATE INDEX "idx_grades_student" ON "public"."grades"("student_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_grades_student_subject" ON "public"."grades"("student_id", "subject_id");

-- CreateIndex
CREATE INDEX "idx_grades_subject_id_fk" ON "public"."grades"("subject_id");

-- CreateIndex
CREATE INDEX "idx_grades_tenant_id_fk" ON "public"."grades"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_grades_term" ON "public"."grades"("term_id");

-- CreateIndex
CREATE INDEX "idx_grades_verified_by_fk" ON "public"."grades"("verified_by");

-- CreateIndex
CREATE UNIQUE INDEX "grades_student_id_subject_id_assessment_id_term_id_key" ON "public"."grades"("student_id", "subject_id", "assessment_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_grading_scales_created_at" ON "public"."grading_scales"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_grading_scales_org" ON "public"."grading_scales"("organization_id");

-- CreateIndex
CREATE INDEX "idx_grading_scales_tenant" ON "public"."grading_scales"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_grading_systems_created_at" ON "public"."grading_systems"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_grading_systems_tenant" ON "public"."grading_systems"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "grading_systems_tenant_id_system_type_key" ON "public"."grading_systems"("tenant_id", "system_type");

-- CreateIndex
CREATE INDEX "idx_guardians_created_at" ON "public"."guardians"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_guardians_email" ON "public"."guardians"("email");

-- CreateIndex
CREATE INDEX "idx_guardians_phone" ON "public"."guardians"("tenant_id", "phone_primary");

-- CreateIndex
CREATE INDEX "idx_guardians_tenant" ON "public"."guardians"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_guardians_user" ON "public"."guardians"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "hod_assignments_department_id_user_id_start_date_key" ON "public"."hod_assignments"("department_id", "user_id", "start_date");

-- CreateIndex
CREATE INDEX "idx_homework_assignments_class" ON "public"."homework_assignments"("class_id");

-- CreateIndex
CREATE INDEX "idx_homework_assignments_due" ON "public"."homework_assignments"("due_date");

-- CreateIndex
CREATE INDEX "idx_homework_assignments_tenant" ON "public"."homework_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_homework_submissions_status" ON "public"."homework_submissions"("status");

-- CreateIndex
CREATE INDEX "idx_homework_submissions_student" ON "public"."homework_submissions"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_homework_id_student_id_key" ON "public"."homework_submissions"("homework_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_hostel_allocations_room" ON "public"."hostel_allocations"("hostel_room_id");

-- CreateIndex
CREATE INDEX "idx_hostel_allocations_semester" ON "public"."hostel_allocations"("semester_id");

-- CreateIndex
CREATE INDEX "idx_hostel_allocations_status" ON "public"."hostel_allocations"("status");

-- CreateIndex
CREATE INDEX "idx_hostel_allocations_student" ON "public"."hostel_allocations"("student_program_enrollment_id");

-- CreateIndex
CREATE INDEX "idx_hostel_allocations_tenant" ON "public"."hostel_allocations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_allocations_hostel_room_id_bed_number_semester_id_key" ON "public"."hostel_allocations"("hostel_room_id", "bed_number", "semester_id");

-- CreateIndex
CREATE INDEX "idx_hostel_rooms_hostel" ON "public"."hostel_rooms"("hostel_id");

-- CreateIndex
CREATE INDEX "idx_hostel_rooms_tenant_id_fk" ON "public"."hostel_rooms"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "hostel_rooms_hostel_id_room_number_key" ON "public"."hostel_rooms"("hostel_id", "room_number");

-- CreateIndex
CREATE INDEX "idx_house_points_academic_year" ON "public"."house_points"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_house_points_awarded_by_fk" ON "public"."house_points"("awarded_by");

-- CreateIndex
CREATE INDEX "idx_house_points_created_at" ON "public"."house_points"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_house_points_date" ON "public"."house_points"("awarded_date");

-- CreateIndex
CREATE INDEX "idx_house_points_house" ON "public"."house_points"("house_id");

-- CreateIndex
CREATE INDEX "idx_house_points_student" ON "public"."house_points"("student_id");

-- CreateIndex
CREATE INDEX "idx_house_points_tenant_id_fk" ON "public"."house_points"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_houses_created_at" ON "public"."houses"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_houses_house_master_id_fk" ON "public"."houses"("house_master_id");

-- CreateIndex
CREATE INDEX "idx_houses_org" ON "public"."houses"("organization_id");

-- CreateIndex
CREATE INDEX "idx_houses_tenant" ON "public"."houses"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "houses_tenant_id_organization_id_name_key" ON "public"."houses"("tenant_id", "organization_id", "name");

-- CreateIndex
CREATE INDEX "idx_immunization_date" ON "public"."immunization_records"("administration_date");

-- CreateIndex
CREATE INDEX "idx_immunization_records_created_at" ON "public"."immunization_records"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_immunization_records_tenant_id_fk" ON "public"."immunization_records"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_immunization_student" ON "public"."immunization_records"("student_id");

-- CreateIndex
CREATE INDEX "idx_immunization_vaccine" ON "public"."immunization_records"("vaccine_name");

-- CreateIndex
CREATE INDEX "idx_industry_attachments_approved_by_fk" ON "public"."industry_attachments"("approved_by");

-- CreateIndex
CREATE INDEX "idx_industry_attachments_created_at" ON "public"."industry_attachments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_industry_attachments_enrollment_id_fk" ON "public"."industry_attachments"("enrollment_id");

-- CreateIndex
CREATE INDEX "idx_industry_attachments_status" ON "public"."industry_attachments"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_industry_attachments_student" ON "public"."industry_attachments"("student_id");

-- CreateIndex
CREATE INDEX "idx_industry_partners_active" ON "public"."industry_partners"("tenant_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_industry_partners_tenant" ON "public"."industry_partners"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_instructor_unit_assignments_instructor" ON "public"."instructor_unit_assignments"("instructor_id");

-- CreateIndex
CREATE INDEX "idx_instructor_unit_assignments_tenant" ON "public"."instructor_unit_assignments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "instructor_unit_assignments_instructor_id_competency_unit_i_key" ON "public"."instructor_unit_assignments"("instructor_id", "competency_unit_id", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "integration_settings_tenant_id_integration_type_provider_key" ON "public"."integration_settings"("tenant_id", "integration_type", "provider");

-- CreateIndex
CREATE INDEX "integrations_is_active_idx" ON "public"."integrations"("is_active");

-- CreateIndex
CREATE INDEX "integrations_service_idx" ON "public"."integrations"("service");

-- CreateIndex
CREATE INDEX "integrations_tenant_id_idx" ON "public"."integrations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "integrations_tenant_id_provider_key" ON "public"."integrations"("tenant_id", "provider");

-- CreateIndex
CREATE INDEX "idx_inventory_items_category" ON "public"."inventory_items"("category");

-- CreateIndex
CREATE INDEX "idx_inventory_items_org" ON "public"."inventory_items"("organization_id");

-- CreateIndex
CREATE INDEX "idx_inventory_items_tenant" ON "public"."inventory_items"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_tenant_id_item_code_key" ON "public"."inventory_items"("tenant_id", "item_code");

-- CreateIndex
CREATE INDEX "idx_invigilator_assignments_created_at" ON "public"."invigilator_assignments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_invigilator_assignments_tenant_id_fk" ON "public"."invigilator_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_invigilator_entry" ON "public"."invigilator_assignments"("exam_timetable_entry_id");

-- CreateIndex
CREATE INDEX "idx_invigilator_staff" ON "public"."invigilator_assignments"("staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "invigilator_assignments_exam_timetable_entry_id_staff_id_key" ON "public"."invigilator_assignments"("exam_timetable_entry_id", "staff_id");

-- CreateIndex
CREATE INDEX "idx_invoice_items_created_at" ON "public"."invoice_items"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_invoice_items_fee_structure_id_fk" ON "public"."invoice_items"("fee_structure_id");

-- CreateIndex
CREATE INDEX "idx_invoice_items_invoice" ON "public"."invoice_items"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_invoice_items_tenant_id_fk" ON "public"."invoice_items"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_invoices_academic_year_id_fk" ON "public"."invoices"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_invoices_created_at" ON "public"."invoices"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_invoices_created_by_fk" ON "public"."invoices"("created_by");

-- CreateIndex
CREATE INDEX "idx_invoices_organization" ON "public"."invoices"("organization_id");

-- CreateIndex
CREATE INDEX "idx_invoices_status" ON "public"."invoices"("tenant_id", "status", "due_date");

-- CreateIndex
CREATE INDEX "idx_invoices_student_status" ON "public"."invoices"("student_id", "status");

-- CreateIndex
CREATE INDEX "idx_invoices_tenant" ON "public"."invoices"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_invoices_term" ON "public"."invoices"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_invoice_number_key" ON "public"."invoices"("tenant_id", "invoice_number");

-- CreateIndex
CREATE INDEX "idx_it_devices_status" ON "public"."it_devices"("status");

-- CreateIndex
CREATE INDEX "idx_it_devices_tenant" ON "public"."it_devices"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_it_devices_type" ON "public"."it_devices"("type");

-- CreateIndex
CREATE UNIQUE INDEX "it_devices_tenant_id_asset_tag_key" ON "public"."it_devices"("tenant_id", "asset_tag");

-- CreateIndex
CREATE INDEX "idx_it_tickets_assigned" ON "public"."it_tickets"("assigned_to");

-- CreateIndex
CREATE INDEX "idx_it_tickets_priority" ON "public"."it_tickets"("priority");

-- CreateIndex
CREATE INDEX "idx_it_tickets_status" ON "public"."it_tickets"("status");

-- CreateIndex
CREATE INDEX "idx_it_tickets_tenant" ON "public"."it_tickets"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_jss_practical_assessments_class" ON "public"."jss_practical_assessments"("tenant_id", "class_id");

-- CreateIndex
CREATE INDEX "idx_jss_practical_scores_student" ON "public"."jss_practical_scores"("tenant_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "jss_practical_scores_assessment_id_student_id_key" ON "public"."jss_practical_scores"("assessment_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_kcpe_prep_modules_subject" ON "public"."kcpe_prep_modules"("tenant_id", "subject");

-- CreateIndex
CREATE INDEX "idx_kcpe_student_progress_student" ON "public"."kcpe_student_progress"("tenant_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "kcpe_student_progress_student_id_module_id_key" ON "public"."kcpe_student_progress"("student_id", "module_id");

-- CreateIndex
CREATE INDEX "idx_kitchen_inventory_category" ON "public"."kitchen_inventory"("category");

-- CreateIndex
CREATE INDEX "idx_kitchen_inventory_tenant" ON "public"."kitchen_inventory"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_lab_chemicals_category" ON "public"."lab_chemicals"("category");

-- CreateIndex
CREATE INDEX "idx_lab_chemicals_tenant" ON "public"."lab_chemicals"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_lab_equipment_status" ON "public"."lab_equipment"("status");

-- CreateIndex
CREATE INDEX "idx_lab_equipment_tenant" ON "public"."lab_equipment"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_equipment_tenant_id_asset_code_key" ON "public"."lab_equipment"("tenant_id", "asset_code");

-- CreateIndex
CREATE INDEX "idx_lab_maintenance_equipment" ON "public"."lab_maintenance"("equipment_id");

-- CreateIndex
CREATE INDEX "idx_lab_maintenance_scheduled" ON "public"."lab_maintenance"("scheduled_date");

-- CreateIndex
CREATE INDEX "idx_lab_maintenance_status" ON "public"."lab_maintenance"("status");

-- CreateIndex
CREATE UNIQUE INDEX "leave_balances_tenant_id_staff_id_leave_type_academic_year__key" ON "public"."leave_balances"("tenant_id", "staff_id", "leave_type", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_library_books_category" ON "public"."library_books"("tenant_id", "category", "is_active");

-- CreateIndex
CREATE INDEX "idx_library_books_created_at" ON "public"."library_books"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_library_books_org" ON "public"."library_books"("organization_id");

-- CreateIndex
CREATE INDEX "idx_library_books_tenant" ON "public"."library_books"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_library_borrowings_book" ON "public"."library_borrowings"("book_id", "status");

-- CreateIndex
CREATE INDEX "idx_library_borrowings_borrower" ON "public"."library_borrowings"("borrower_type", "borrower_id", "status");

-- CreateIndex
CREATE INDEX "idx_library_borrowings_created_at" ON "public"."library_borrowings"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_library_borrowings_issued_by_fk" ON "public"."library_borrowings"("issued_by");

-- CreateIndex
CREATE INDEX "idx_library_borrowings_returned_to_fk" ON "public"."library_borrowings"("returned_to");

-- CreateIndex
CREATE INDEX "idx_library_borrowings_tenant_id_fk" ON "public"."library_borrowings"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_library_fines_borrowing" ON "public"."library_fines"("borrowing_id");

-- CreateIndex
CREATE INDEX "idx_library_fines_status" ON "public"."library_fines"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_library_fines_student" ON "public"."library_fines"("student_id");

-- CreateIndex
CREATE INDEX "idx_library_fines_tenant" ON "public"."library_fines"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_library_fines_waived_by_fk" ON "public"."library_fines"("waived_by");

-- CreateIndex
CREATE INDEX "idx_library_reservations_book" ON "public"."library_reservations"("book_id");

-- CreateIndex
CREATE INDEX "idx_library_reservations_staff" ON "public"."library_reservations"("staff_id");

-- CreateIndex
CREATE INDEX "idx_library_reservations_status" ON "public"."library_reservations"("status");

-- CreateIndex
CREATE INDEX "idx_library_reservations_student" ON "public"."library_reservations"("student_id");

-- CreateIndex
CREATE INDEX "idx_library_reservations_tenant" ON "public"."library_reservations"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_class" ON "public"."lms_assignments"("class_id");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_course" ON "public"."lms_assignments"("course_id");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_course_offering_id_fk" ON "public"."lms_assignments"("course_offering_id");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_created_at" ON "public"."lms_assignments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_lms_assignments_created_by_fk" ON "public"."lms_assignments"("created_by");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_subject_id_fk" ON "public"."lms_assignments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_lms_assignments_tenant" ON "public"."lms_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_logbook_entries_date" ON "public"."logbook_entries"("entry_date");

-- CreateIndex
CREATE INDEX "idx_logbook_entries_placement" ON "public"."logbook_entries"("placement_id");

-- CreateIndex
CREATE INDEX "idx_logbook_entries_student_id_fk" ON "public"."logbook_entries"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "logbook_entries_placement_id_entry_date_key" ON "public"."logbook_entries"("placement_id", "entry_date");

-- CreateIndex
CREATE INDEX "idx_maintenance_requests_facility" ON "public"."maintenance_requests"("facility_id");

-- CreateIndex
CREATE INDEX "idx_maintenance_requests_priority" ON "public"."maintenance_requests"("priority");

-- CreateIndex
CREATE INDEX "idx_maintenance_requests_status" ON "public"."maintenance_requests"("status");

-- CreateIndex
CREATE INDEX "idx_maintenance_requests_tenant" ON "public"."maintenance_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_meal_plans_date" ON "public"."meal_plans"("date");

-- CreateIndex
CREATE INDEX "idx_meal_plans_tenant" ON "public"."meal_plans"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "meal_plans_tenant_id_date_meal_type_key" ON "public"."meal_plans"("tenant_id", "date", "meal_type");

-- CreateIndex
CREATE UNIQUE INDEX "mean_score_cache_tenant_id_entity_type_entity_id_subject_id_key" ON "public"."mean_score_cache"("tenant_id", "entity_type", "entity_id", "subject_id", "academic_year_id", "term_id");

-- CreateIndex
CREATE UNIQUE INDEX "medical_records_student_id_key" ON "public"."medical_records"("student_id");

-- CreateIndex
CREATE INDEX "idx_medical_records_tenant_id_fk" ON "public"."medical_records"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_mess_bills_allocation" ON "public"."mess_bills"("hostel_allocation_id");

-- CreateIndex
CREATE INDEX "idx_mess_bills_payment_status" ON "public"."mess_bills"("payment_status");

-- CreateIndex
CREATE INDEX "idx_mess_bills_period" ON "public"."mess_bills"("billing_period_start", "billing_period_end");

-- CreateIndex
CREATE INDEX "idx_mess_bills_tenant" ON "public"."mess_bills"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_message_approvals_message_id_fk" ON "public"."message_approvals"("message_id");

-- CreateIndex
CREATE INDEX "idx_message_approvals_requested_by_fk" ON "public"."message_approvals"("requested_by");

-- CreateIndex
CREATE INDEX "idx_message_approvals_reviewed_by_fk" ON "public"."message_approvals"("reviewed_by");

-- CreateIndex
CREATE INDEX "idx_message_approvals_reviewer_id_fk" ON "public"."message_approvals"("reviewer_id");

-- CreateIndex
CREATE INDEX "idx_message_approvals_tenant_id_fk" ON "public"."message_approvals"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_opt_ins_tenant_id_user_id_channel_key" ON "public"."message_opt_ins"("tenant_id", "user_id", "channel");

-- CreateIndex
CREATE INDEX "idx_message_recipients_created_at" ON "public"."message_recipients"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_message_recipients_message" ON "public"."message_recipients"("message_id");

-- CreateIndex
CREATE INDEX "idx_message_recipients_recipient" ON "public"."message_recipients"("recipient_id", "read_at");

-- CreateIndex
CREATE INDEX "idx_message_templates_created_at" ON "public"."message_templates"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_message_templates_tenant" ON "public"."message_templates"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_templates_tenant_id_name_language_key" ON "public"."message_templates"("tenant_id", "name", "language");

-- CreateIndex
CREATE INDEX "idx_messages_created_at" ON "public"."messages"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_parent" ON "public"."messages"("parent_message_id");

-- CreateIndex
CREATE INDEX "idx_messages_sender" ON "public"."messages"("sender_id", "sent_at" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_sender_created" ON "public"."messages"("sender_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_messages_tenant" ON "public"."messages"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "mfa_settings_user_id_method_key" ON "public"."mfa_settings"("user_id", "method");

-- CreateIndex
CREATE UNIQUE INDEX "mpesa_settings_tenant_id_key" ON "public"."mpesa_settings"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_nap_logs_date" ON "public"."nap_logs"("log_date" DESC);

-- CreateIndex
CREATE INDEX "idx_nap_logs_student" ON "public"."nap_logs"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "public"."notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "idx_notification_preferences_created_at" ON "public"."notification_preferences"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notification_preferences_user" ON "public"."notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "idx_notifications_created_at" ON "public"."notifications"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notifications_tenant_id_fk" ON "public"."notifications"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_notifications_user" ON "public"."notifications"("recipient_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_onboarding_analytics_created" ON "public"."onboarding_analytics"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_onboarding_analytics_event" ON "public"."onboarding_analytics"("event_type");

-- CreateIndex
CREATE INDEX "idx_onboarding_analytics_step" ON "public"."onboarding_analytics"("step_name");

-- CreateIndex
CREATE INDEX "idx_onboarding_analytics_tenant" ON "public"."onboarding_analytics"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_onboarding_state_created_at" ON "public"."onboarding_state"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_onboarding_state_tenant" ON "public"."onboarding_state"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_onboarding_state_user" ON "public"."onboarding_state"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_state_user_persona_unique" ON "public"."onboarding_state"("user_id", "persona");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_availability" ON "public"."online_quizzes"("available_from", "available_until");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_class" ON "public"."online_quizzes"("class_id");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_course" ON "public"."online_quizzes"("course_offering_id");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_created_by_fk" ON "public"."online_quizzes"("created_by");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_org" ON "public"."online_quizzes"("organization_id");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_published" ON "public"."online_quizzes"("tenant_id", "is_published");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_subject" ON "public"."online_quizzes"("subject_id");

-- CreateIndex
CREATE INDEX "idx_online_quizzes_tenant" ON "public"."online_quizzes"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_organizations_created_at" ON "public"."organizations"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_organizations_parent_organization_id_fk" ON "public"."organizations"("parent_organization_id");

-- CreateIndex
CREATE INDEX "idx_organizations_tenant" ON "public"."organizations"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_parent_student_links_parent" ON "public"."parent_student_links"("parent_id");

-- CreateIndex
CREATE INDEX "idx_parent_student_links_student" ON "public"."parent_student_links"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "parent_student_links_tenant_id_parent_id_student_id_key" ON "public"."parent_student_links"("tenant_id", "parent_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_partner_contacts_partner_id_fk" ON "public"."partner_contacts"("partner_id");

-- CreateIndex
CREATE INDEX "idx_patrol_rounds_guard" ON "public"."patrol_rounds"("guard_id");

-- CreateIndex
CREATE INDEX "idx_patrol_rounds_tenant" ON "public"."patrol_rounds"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_payment_allocations_created_at" ON "public"."payment_allocations"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_payment_allocations_invoice" ON "public"."payment_allocations"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_payment_allocations_payment" ON "public"."payment_allocations"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_gateway_settings_tenant_id_gateway_key" ON "public"."payment_gateway_settings"("tenant_id", "gateway");

-- CreateIndex
CREATE INDEX "idx_payment_installments_payment_id_fk" ON "public"."payment_installments"("payment_id");

-- CreateIndex
CREATE INDEX "idx_payment_installments_plan" ON "public"."payment_installments"("payment_plan_id");

-- CreateIndex
CREATE INDEX "idx_payment_installments_status" ON "public"."payment_installments"("status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_installments_payment_plan_id_installment_number_key" ON "public"."payment_installments"("payment_plan_id", "installment_number");

-- CreateIndex
CREATE INDEX "idx_payment_plans_created_by_fk" ON "public"."payment_plans"("created_by");

-- CreateIndex
CREATE INDEX "idx_payment_plans_invoice_id_fk" ON "public"."payment_plans"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_payment_plans_status" ON "public"."payment_plans"("status");

-- CreateIndex
CREATE INDEX "idx_payment_plans_student" ON "public"."payment_plans"("student_id");

-- CreateIndex
CREATE INDEX "idx_payment_plans_tenant" ON "public"."payment_plans"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_payment_transactions_status" ON "public"."payment_transactions"("status");

-- CreateIndex
CREATE INDEX "idx_payment_transactions_tenant" ON "public"."payment_transactions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_payments_created_at" ON "public"."payments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_payments_date" ON "public"."payments"("payment_date");

-- CreateIndex
CREATE INDEX "idx_payments_guardian_id_fk" ON "public"."payments"("guardian_id");

-- CreateIndex
CREATE INDEX "idx_payments_invoice_id" ON "public"."payments"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_payments_organization" ON "public"."payments"("organization_id");

-- CreateIndex
CREATE INDEX "idx_payments_processed_by_fk" ON "public"."payments"("processed_by");

-- CreateIndex
CREATE INDEX "idx_payments_reference" ON "public"."payments"("payment_reference");

-- CreateIndex
CREATE INDEX "idx_payments_status" ON "public"."payments"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_payments_student" ON "public"."payments"("student_id", "payment_date" DESC);

-- CreateIndex
CREATE INDEX "idx_payments_tenant" ON "public"."payments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_tenant_id_receipt_number_key" ON "public"."payments"("tenant_id", "receipt_number");

-- CreateIndex
CREATE UNIQUE INDEX "pending_parent_accounts_activation_token_key" ON "public"."pending_parent_accounts"("activation_token");

-- CreateIndex
CREATE INDEX "idx_pending_parent_accounts_student_id_fk" ON "public"."pending_parent_accounts"("student_id");

-- CreateIndex
CREATE INDEX "pending_parent_accounts_email_idx" ON "public"."pending_parent_accounts"("email");

-- CreateIndex
CREATE INDEX "pending_parent_accounts_expires_idx" ON "public"."pending_parent_accounts"("expires_at");

-- CreateIndex
CREATE INDEX "pending_parent_accounts_tenant_idx" ON "public"."pending_parent_accounts"("tenant_id");

-- CreateIndex
CREATE INDEX "pending_parent_accounts_token_idx" ON "public"."pending_parent_accounts"("activation_token");

-- CreateIndex
CREATE UNIQUE INDEX "pending_parent_accounts_email_tenant_unique" ON "public"."pending_parent_accounts"("email", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_name_key" ON "public"."permissions"("name");

-- CreateIndex
CREATE INDEX "idx_permissions_created_at" ON "public"."permissions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_permissions_resource" ON "public"."permissions"("resource");

-- CreateIndex
CREATE UNIQUE INDEX "plan_catalog_name_key" ON "public"."plan_catalog"("name");

-- CreateIndex
CREATE UNIQUE INDEX "plan_definitions_tier_key" ON "public"."plan_definitions"("tier");

-- CreateIndex
CREATE INDEX "idx_plan_definitions_status" ON "public"."plan_definitions"("status");

-- CreateIndex
CREATE INDEX "idx_plan_definitions_tier" ON "public"."plan_definitions"("tier");

-- CreateIndex
CREATE INDEX "idx_plan_entitlements_feature" ON "public"."plan_entitlements"("feature_key");

-- CreateIndex
CREATE INDEX "idx_plan_entitlements_tier" ON "public"."plan_entitlements"("plan_tier");

-- CreateIndex
CREATE UNIQUE INDEX "plan_entitlements_plan_tier_feature_key_key" ON "public"."plan_entitlements"("plan_tier", "feature_key");

-- CreateIndex
CREATE INDEX "idx_plan_features_plan" ON "public"."plan_features"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "plan_features_plan_id_feature_key_key" ON "public"."plan_features"("plan_id", "feature_key");

-- CreateIndex
CREATE INDEX "idx_plan_templates_name" ON "public"."plan_templates"("name");

-- CreateIndex
CREATE INDEX "idx_plan_templates_pricing" ON "public"."plan_templates" USING GIN ("pricing");

-- CreateIndex
CREATE INDEX "idx_plan_templates_status" ON "public"."plan_templates"("status");

-- CreateIndex
CREATE UNIQUE INDEX "platform_settings_key_key" ON "public"."platform_settings"("key");

-- CreateIndex
CREATE INDEX "idx_practical_assessment_scores_student" ON "public"."practical_assessment_scores"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "practical_assessment_scores_assessment_id_student_id_key" ON "public"."practical_assessment_scores"("assessment_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_practical_assessments_class" ON "public"."practical_assessments"("class_id");

-- CreateIndex
CREATE INDEX "idx_practical_assessments_subject" ON "public"."practical_assessments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_prefect_board_year" ON "public"."prefect_board"("tenant_id", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "prefect_board_academic_year_id_student_id_position_key" ON "public"."prefect_board"("academic_year_id", "student_id", "position");

-- CreateIndex
CREATE INDEX "idx_prefect_duty_roster_date" ON "public"."prefect_duty_roster"("tenant_id", "duty_date");

-- CreateIndex
CREATE INDEX "idx_profiles_created_at" ON "public"."profiles"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_profiles_email" ON "public"."profiles"("email");

-- CreateIndex
CREATE INDEX "idx_profiles_school" ON "public"."profiles"("school_id");

-- CreateIndex
CREATE INDEX "idx_profiles_tenant" ON "public"."profiles"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_program_courses_course" ON "public"."program_courses"("course_id");

-- CreateIndex
CREATE INDEX "idx_program_courses_created_at" ON "public"."program_courses"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_program_courses_program" ON "public"."program_courses"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_courses_program_id_course_id_key" ON "public"."program_courses"("program_id", "course_id");

-- CreateIndex
CREATE INDEX "idx_programs_created_at" ON "public"."programs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_programs_org" ON "public"."programs"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_programs_tenant" ON "public"."programs"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "programs_tenant_id_program_code_key" ON "public"."programs"("tenant_id", "program_code");

-- CreateIndex
CREATE INDEX "idx_purchase_orders_status" ON "public"."purchase_orders"("status");

-- CreateIndex
CREATE INDEX "idx_purchase_orders_supplier" ON "public"."purchase_orders"("supplier_id");

-- CreateIndex
CREATE INDEX "idx_purchase_orders_tenant" ON "public"."purchase_orders"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_tenant_id_po_number_key" ON "public"."purchase_orders"("tenant_id", "po_number");

-- CreateIndex
CREATE INDEX "idx_purchase_requisitions_priority" ON "public"."purchase_requisitions"("priority");

-- CreateIndex
CREATE INDEX "idx_purchase_requisitions_status" ON "public"."purchase_requisitions"("status");

-- CreateIndex
CREATE INDEX "idx_purchase_requisitions_tenant" ON "public"."purchase_requisitions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_quiz_attempts_graded_by_fk" ON "public"."quiz_attempts"("graded_by");

-- CreateIndex
CREATE INDEX "idx_quiz_attempts_quiz" ON "public"."quiz_attempts"("quiz_id");

-- CreateIndex
CREATE INDEX "idx_quiz_attempts_status" ON "public"."quiz_attempts"("status");

-- CreateIndex
CREATE INDEX "idx_quiz_attempts_student" ON "public"."quiz_attempts"("student_id");

-- CreateIndex
CREATE INDEX "idx_quiz_attempts_student_quiz" ON "public"."quiz_attempts"("student_id", "quiz_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_quiz_id_student_id_attempt_number_key" ON "public"."quiz_attempts"("quiz_id", "student_id", "attempt_number");

-- CreateIndex
CREATE INDEX "idx_quiz_questions_order" ON "public"."quiz_questions"("quiz_id", "display_order");

-- CreateIndex
CREATE INDEX "idx_quiz_questions_quiz" ON "public"."quiz_questions"("quiz_id");

-- CreateIndex
CREATE INDEX "idx_rate_limit_configs_endpoint" ON "public"."rate_limit_configs"("endpoint_key");

-- CreateIndex
CREATE INDEX "idx_rate_limit_configs_tenant" ON "public"."rate_limit_configs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_reading_levels_date" ON "public"."reading_levels"("assessment_date" DESC);

-- CreateIndex
CREATE INDEX "idx_reading_levels_student" ON "public"."reading_levels"("student_id");

-- CreateIndex
CREATE INDEX "idx_reading_levels_tenant" ON "public"."reading_levels"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_refunds_approved_by_fk" ON "public"."refunds"("approved_by");

-- CreateIndex
CREATE INDEX "idx_refunds_payment_id_fk" ON "public"."refunds"("payment_id");

-- CreateIndex
CREATE INDEX "idx_refunds_requested_by_fk" ON "public"."refunds"("requested_by");

-- CreateIndex
CREATE INDEX "idx_refunds_status" ON "public"."refunds"("status");

-- CreateIndex
CREATE INDEX "idx_refunds_student" ON "public"."refunds"("student_id");

-- CreateIndex
CREATE INDEX "idx_refunds_tenant" ON "public"."refunds"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "research_members_project_id_member_id_key" ON "public"."research_members"("project_id", "member_id");

-- CreateIndex
CREATE INDEX "idx_research_projects_co_supervisor_id_fk" ON "public"."research_projects"("co_supervisor_id");

-- CreateIndex
CREATE INDEX "idx_research_projects_status" ON "public"."research_projects"("status");

-- CreateIndex
CREATE INDEX "idx_research_projects_student" ON "public"."research_projects"("student_program_enrollment_id");

-- CreateIndex
CREATE INDEX "idx_research_projects_supervisor" ON "public"."research_projects"("supervisor_id");

-- CreateIndex
CREATE INDEX "idx_research_projects_tenant" ON "public"."research_projects"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_risk_alerts_student" ON "public"."risk_alerts"("student_id");

-- CreateIndex
CREATE INDEX "idx_role_permissions_created_at" ON "public"."role_permissions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_role_permissions_permission_id_fk" ON "public"."role_permissions"("permission_id");

-- CreateIndex
CREATE INDEX "idx_role_permissions_role" ON "public"."role_permissions"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_role_id_permission_id_key" ON "public"."role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "idx_roles_created_at" ON "public"."roles"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_roles_tenant" ON "public"."roles"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_roles_type" ON "public"."roles"("type");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenant_id_name_key" ON "public"."roles"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "idx_route_stops_created_at" ON "public"."route_stops"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_route_stops_route" ON "public"."route_stops"("route_id", "stop_order");

-- CreateIndex
CREATE INDEX "idx_route_stops_tenant_id_fk" ON "public"."route_stops"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "route_stops_route_id_stop_order_key" ON "public"."route_stops"("route_id", "stop_order");

-- CreateIndex
CREATE INDEX "idx_scheduled_jobs_status" ON "public"."scheduled_jobs"("status");

-- CreateIndex
CREATE INDEX "idx_scheduled_jobs_tenant" ON "public"."scheduled_jobs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_scholarships_academic_year_id_fk" ON "public"."scholarships"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_scholarships_created_at" ON "public"."scholarships"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_scholarships_tenant" ON "public"."scholarships"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "schools_code_key" ON "public"."schools"("code");

-- CreateIndex
CREATE INDEX "idx_schools_organization_id" ON "public"."schools"("organization_id");

-- CreateIndex
CREATE INDEX "idx_schools_principal_id" ON "public"."schools"("principal_id");

-- CreateIndex
CREATE INDEX "idx_schools_tenant_id" ON "public"."schools"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "section_instructors_section_id_instructor_id_key" ON "public"."section_instructors"("section_id", "instructor_id");

-- CreateIndex
CREATE INDEX "idx_security_audit_log_resolved_by_fk" ON "public"."security_audit_log"("resolved_by");

-- CreateIndex
CREATE INDEX "idx_security_audit_log_tenant_id_fk" ON "public"."security_audit_log"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_security_audit_log_user_id_fk" ON "public"."security_audit_log"("user_id");

-- CreateIndex
CREATE INDEX "idx_security_events_tenant" ON "public"."security_events"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_security_events_type" ON "public"."security_events"("event_type");

-- CreateIndex
CREATE INDEX "idx_security_incidents_reported_by_fk" ON "public"."security_incidents"("reported_by");

-- CreateIndex
CREATE INDEX "idx_security_incidents_resolved_by_fk" ON "public"."security_incidents"("resolved_by");

-- CreateIndex
CREATE INDEX "idx_security_incidents_status" ON "public"."security_incidents"("status");

-- CreateIndex
CREATE INDEX "idx_security_incidents_tenant" ON "public"."security_incidents"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_semesters_tenant" ON "public"."semesters"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_semesters_year" ON "public"."semesters"("academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "semesters_tenant_id_academic_year_id_semester_number_key" ON "public"."semesters"("tenant_id", "academic_year_id", "semester_number");

-- CreateIndex
CREATE INDEX "idx_sms_logs_created_at" ON "public"."sms_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_sms_logs_phone_number" ON "public"."sms_logs"("phone_number");

-- CreateIndex
CREATE INDEX "idx_sms_logs_status" ON "public"."sms_logs"("status");

-- CreateIndex
CREATE INDEX "idx_sms_logs_tenant_id" ON "public"."sms_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_sms_messages_status" ON "public"."sms_messages"("status");

-- CreateIndex
CREATE INDEX "idx_sms_messages_tenant" ON "public"."sms_messages"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_sports_events_date" ON "public"."sports_events"("event_date");

-- CreateIndex
CREATE INDEX "idx_sports_events_team_id" ON "public"."sports_events"("team_id");

-- CreateIndex
CREATE INDEX "idx_sports_events_tenant_id" ON "public"."sports_events"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_sports_team_members_student_id" ON "public"."sports_team_members"("student_id");

-- CreateIndex
CREATE INDEX "idx_sports_team_members_team_id" ON "public"."sports_team_members"("team_id");

-- CreateIndex
CREATE INDEX "idx_sports_team_members_tenant_id" ON "public"."sports_team_members"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "sports_team_members_team_id_student_id_key" ON "public"."sports_team_members"("team_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_sports_teams_sport" ON "public"."sports_teams"("sport");

-- CreateIndex
CREATE INDEX "idx_sports_teams_tenant_id" ON "public"."sports_teams"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_user_id_key" ON "public"."staff"("user_id");

-- CreateIndex
CREATE INDEX "idx_staff_created_at" ON "public"."staff"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_staff_status" ON "public"."staff"("tenant_id", "employment_status");

-- CreateIndex
CREATE INDEX "idx_staff_type" ON "public"."staff"("organization_id", "employee_type");

-- CreateIndex
CREATE INDEX "idx_staff_user" ON "public"."staff"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_tenant_id_staff_number_key" ON "public"."staff"("tenant_id", "staff_number");

-- CreateIndex
CREATE INDEX "idx_staff_assignments_class" ON "public"."staff_class_assignments"("class_id");

-- CreateIndex
CREATE INDEX "idx_staff_assignments_staff" ON "public"."staff_class_assignments"("staff_id");

-- CreateIndex
CREATE INDEX "idx_staff_class_assignments_created_at" ON "public"."staff_class_assignments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_staff_class_assignments_subject_id_fk" ON "public"."staff_class_assignments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_staff_class_assignments_tenant_id_fk" ON "public"."staff_class_assignments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_departments_staff_id_department_id_key" ON "public"."staff_departments"("staff_id", "department_id");

-- CreateIndex
CREATE INDEX "idx_staff_leave_requests_approved_by_fk" ON "public"."staff_leave_requests"("approved_by");

-- CreateIndex
CREATE INDEX "idx_staff_leave_requests_dates" ON "public"."staff_leave_requests"("start_date", "end_date");

-- CreateIndex
CREATE INDEX "idx_staff_leave_requests_staff" ON "public"."staff_leave_requests"("staff_id");

-- CreateIndex
CREATE INDEX "idx_staff_leave_requests_status" ON "public"."staff_leave_requests"("status");

-- CreateIndex
CREATE INDEX "idx_staff_leave_requests_tenant" ON "public"."staff_leave_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_staff_leave_balances_staff" ON "public"."staff_leave_balances"("staff_id");

-- CreateIndex
CREATE INDEX "idx_staff_leave_balances_tenant" ON "public"."staff_leave_balances"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_leave_balances_tenant_id_staff_id_leave_type_year_key" ON "public"."staff_leave_balances"("tenant_id", "staff_id", "leave_type", "year");

-- CreateIndex
CREATE INDEX "idx_staff_performance_reviews_period" ON "public"."staff_performance_reviews"("review_period_start", "review_period_end");

-- CreateIndex
CREATE INDEX "idx_staff_performance_reviews_reviewer" ON "public"."staff_performance_reviews"("reviewer_id");

-- CreateIndex
CREATE INDEX "idx_staff_performance_reviews_staff" ON "public"."staff_performance_reviews"("staff_id");

-- CreateIndex
CREATE INDEX "idx_staff_performance_reviews_tenant" ON "public"."staff_performance_reviews"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_subject_assignments_staff_id_subject_id_class_id_acad_key" ON "public"."staff_subject_assignments"("staff_id", "subject_id", "class_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_store_items_category" ON "public"."store_items"("category");

-- CreateIndex
CREATE INDEX "idx_store_items_tenant" ON "public"."store_items"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_items_tenant_id_sku_key" ON "public"."store_items"("tenant_id", "sku");

-- CreateIndex
CREATE INDEX "idx_store_requisitions_requester" ON "public"."store_requisitions"("requester_id");

-- CreateIndex
CREATE INDEX "idx_store_requisitions_status" ON "public"."store_requisitions"("status");

-- CreateIndex
CREATE INDEX "idx_store_requisitions_tenant" ON "public"."store_requisitions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_store_transactions_date" ON "public"."store_transactions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_store_transactions_item" ON "public"."store_transactions"("item_id");

-- CreateIndex
CREATE INDEX "idx_store_transactions_tenant" ON "public"."store_transactions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_store_transactions_type" ON "public"."store_transactions"("type");

-- CreateIndex
CREATE INDEX "idx_student_achievements_academic_year_id_fk" ON "public"."student_achievements"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_achievements_awarded_by_fk" ON "public"."student_achievements"("awarded_by");

-- CreateIndex
CREATE INDEX "idx_student_achievements_date" ON "public"."student_achievements"("achievement_date" DESC);

-- CreateIndex
CREATE INDEX "idx_student_achievements_student" ON "public"."student_achievements"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_achievements_tenant" ON "public"."student_achievements"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_achievements_term_id_fk" ON "public"."student_achievements"("term_id");

-- CreateIndex
CREATE INDEX "idx_student_achievements_type" ON "public"."student_achievements"("achievement_type");

-- CreateIndex
CREATE INDEX "idx_student_career_interests_student" ON "public"."student_career_interests"("tenant_id", "student_id");

-- CreateIndex
CREATE INDEX "idx_student_certificates_issued_by_fk" ON "public"."student_certificates"("issued_by");

-- CreateIndex
CREATE INDEX "idx_student_certificates_number" ON "public"."student_certificates"("certificate_number");

-- CreateIndex
CREATE INDEX "idx_student_certificates_student" ON "public"."student_certificates"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_certificates_tenant" ON "public"."student_certificates"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_certificates_type" ON "public"."student_certificates"("certificate_type");

-- CreateIndex
CREATE INDEX "idx_student_certificates_verification" ON "public"."student_certificates"("verification_code");

-- CreateIndex
CREATE INDEX "idx_student_clubs_category" ON "public"."student_clubs"("category");

-- CreateIndex
CREATE INDEX "idx_student_clubs_tenant" ON "public"."student_clubs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_course_registrations_created_at" ON "public"."student_course_registrations"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_course_registrations_enrollment_id_fk" ON "public"."student_course_registrations"("enrollment_id");

-- CreateIndex
CREATE INDEX "idx_student_course_registrations_offering" ON "public"."student_course_registrations"("course_offering_id");

-- CreateIndex
CREATE INDEX "idx_student_course_registrations_student" ON "public"."student_course_registrations"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_course_registrations_tenant_id_fk" ON "public"."student_course_registrations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_course_registrations_student_id_course_offering_id_key" ON "public"."student_course_registrations"("student_id", "course_offering_id");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_academic_year" ON "public"."student_enrollments"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_class" ON "public"."student_enrollments"("class_section_id");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_created_at" ON "public"."student_enrollments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_enrollments_grade_level_id_fk" ON "public"."student_enrollments"("grade_level_id");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_promoted_to_fk" ON "public"."student_enrollments"("promoted_to");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_status" ON "public"."student_enrollments"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_student" ON "public"."student_enrollments"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_enrollments_term_id" ON "public"."student_enrollments"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_student_id_academic_year_id_term_id_key" ON "public"."student_enrollments"("student_id", "academic_year_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_student_exam_reg_course_reg_id" ON "public"."student_exam_registrations"("student_course_registration_id");

-- CreateIndex
CREATE INDEX "idx_student_exam_registrations_period" ON "public"."student_exam_registrations"("exam_period_id");

-- CreateIndex
CREATE INDEX "idx_student_exam_registrations_student_program_enrollment_id_fk" ON "public"."student_exam_registrations"("student_program_enrollment_id");

-- CreateIndex
CREATE INDEX "idx_student_exam_registrations_tenant" ON "public"."student_exam_registrations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_exam_registrations_exam_period_id_student_course_re_key" ON "public"."student_exam_registrations"("exam_period_id", "student_course_registration_id");

-- CreateIndex
CREATE INDEX "idx_student_fees_student" ON "public"."student_fees"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_fees_tenant" ON "public"."student_fees"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_guardians_created_at" ON "public"."student_guardians"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_guardians_guardian" ON "public"."student_guardians"("guardian_id");

-- CreateIndex
CREATE INDEX "idx_student_guardians_student_id" ON "public"."student_guardians"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_guardians_tenant" ON "public"."student_guardians"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_guardians_student_id_guardian_id_key" ON "public"."student_guardians"("student_id", "guardian_id");

-- CreateIndex
CREATE INDEX "idx_student_house_assign_tenant" ON "public"."student_house_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_house_assign_year" ON "public"."student_house_assignments"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_house_assignments_created_at" ON "public"."student_house_assignments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_houses_house" ON "public"."student_house_assignments"("house_id");

-- CreateIndex
CREATE INDEX "idx_student_houses_student" ON "public"."student_house_assignments"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_house_assignments_student_id_academic_year_id_key" ON "public"."student_house_assignments"("student_id", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_medical_records_student_id_key" ON "public"."student_medical_records"("student_id");

-- CreateIndex
CREATE INDEX "idx_medical_records_student" ON "public"."student_medical_records"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_medical_records_created_at" ON "public"."student_medical_records"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_medical_records_tenant" ON "public"."student_medical_records"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_pathway_selections_student" ON "public"."student_pathway_selections"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_pathway_selections_student_id_academic_year_id_key" ON "public"."student_pathway_selections"("student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_prefects_student" ON "public"."student_prefects"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_program_enrollments_created_at" ON "public"."student_program_enrollments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_program_enrollments_program" ON "public"."student_program_enrollments"("program_id", "status");

-- CreateIndex
CREATE INDEX "idx_student_program_enrollments_student" ON "public"."student_program_enrollments"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_program_enrollments_tenant_id_registration_number_key" ON "public"."student_program_enrollments"("tenant_id", "registration_number");

-- CreateIndex
CREATE INDEX "idx_student_report_cards_class" ON "public"."student_report_cards"("class_id");

-- CreateIndex
CREATE INDEX "idx_student_report_cards_student" ON "public"."student_report_cards"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_report_cards_tenant" ON "public"."student_report_cards"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_student_report_cards_term" ON "public"."student_report_cards"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_report_cards_student_id_term_id_key" ON "public"."student_report_cards"("student_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_student_risk_scores_student" ON "public"."student_risk_scores"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_scholarships_approved_by_fk" ON "public"."student_scholarships"("approved_by");

-- CreateIndex
CREATE INDEX "idx_student_scholarships_created_at" ON "public"."student_scholarships"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_student_scholarships_scholarship" ON "public"."student_scholarships"("scholarship_id");

-- CreateIndex
CREATE INDEX "idx_student_scholarships_student" ON "public"."student_scholarships"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_scholarships_year" ON "public"."student_scholarships"("academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_scholarships_student_id_scholarship_id_academic_yea_key" ON "public"."student_scholarships"("student_id", "scholarship_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_subject_combinations_student" ON "public"."student_subject_combinations"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_subject_combinations_student_id_academic_year_id_key" ON "public"."student_subject_combinations"("student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "idx_student_transport_dropoff_stop_id_fk" ON "public"."student_transport"("dropoff_stop_id");

-- CreateIndex
CREATE INDEX "idx_student_transport_pickup_stop_id_fk" ON "public"."student_transport"("pickup_stop_id");

-- CreateIndex
CREATE INDEX "idx_student_transport_route_id_fk" ON "public"."student_transport"("route_id");

-- CreateIndex
CREATE INDEX "idx_student_transport_student_id_fk" ON "public"."student_transport"("student_id");

-- CreateIndex
CREATE INDEX "idx_student_transport_tenant" ON "public"."student_transport"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_students_admission_number" ON "public"."students"("admission_number");

-- CreateIndex
CREATE INDEX "idx_students_created_at" ON "public"."students"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_students_search" ON "public"."students"("first_name", "last_name", "admission_number");

-- CreateIndex
CREATE INDEX "idx_students_tenant_status" ON "public"."students"("tenant_id", "current_status");

-- CreateIndex
CREATE UNIQUE INDEX "students_tenant_id_admission_number_key" ON "public"."students"("tenant_id", "admission_number");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_academic_year_id_fk" ON "public"."subject_assignments"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_class" ON "public"."subject_assignments"("class_id");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_subject_id_fk" ON "public"."subject_assignments"("subject_id");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_teacher" ON "public"."subject_assignments"("teacher_user_id");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_tenant" ON "public"."subject_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_subject_assignments_term_id_fk" ON "public"."subject_assignments"("term_id");

-- CreateIndex
CREATE INDEX "idx_subject_combinations_stream" ON "public"."subject_combinations"("stream");

-- CreateIndex
CREATE INDEX "idx_subject_combinations_tenant" ON "public"."subject_combinations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "subject_combinations_tenant_id_combination_code_key" ON "public"."subject_combinations"("tenant_id", "combination_code");

-- CreateIndex
CREATE INDEX "idx_subject_pathways_tenant" ON "public"."subject_pathways"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_subjects_created_at" ON "public"."subjects"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_subjects_tenant" ON "public"."subjects"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_tenant_id_code_key" ON "public"."subjects"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_addons_code_key" ON "public"."subscription_addons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_invoice_number_key" ON "public"."subscription_invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "idx_subscription_invoices_tenant" ON "public"."subscription_invoices"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "public"."subscription_plans"("code");

-- CreateIndex
CREATE INDEX "idx_supervisor_evaluations_placement" ON "public"."supervisor_evaluations"("placement_id");

-- CreateIndex
CREATE INDEX "idx_suppliers_active" ON "public"."suppliers"("is_active");

-- CreateIndex
CREATE INDEX "idx_suppliers_category" ON "public"."suppliers"("category");

-- CreateIndex
CREATE INDEX "idx_suppliers_tenant" ON "public"."suppliers"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_support_tickets_status" ON "public"."support_tickets"("status");

-- CreateIndex
CREATE INDEX "idx_support_tickets_tenant" ON "public"."support_tickets"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "supported_locales_code_key" ON "public"."supported_locales"("code");

-- CreateIndex
CREATE INDEX "idx_system_settings_created_at" ON "public"."system_settings"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_system_settings_tenant" ON "public"."system_settings"("tenant_id", "category");

-- CreateIndex
CREATE INDEX "idx_system_settings_updated_by_fk" ON "public"."system_settings"("updated_by");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_tenant_id_category_key_key" ON "public"."system_settings"("tenant_id", "category", "key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_config_tenant_id_config_key_key" ON "public"."tenant_config"("tenant_id", "config_key");

-- CreateIndex
CREATE INDEX "idx_tenant_feature_flags_key" ON "public"."tenant_feature_flags"("tenant_id", "feature_key");

-- CreateIndex
CREATE INDEX "idx_tenant_feature_flags_tenant" ON "public"."tenant_feature_flags"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_feature_flags_tenant_id_feature_key_key" ON "public"."tenant_feature_flags"("tenant_id", "feature_key");

-- CreateIndex
CREATE INDEX "idx_tenant_feature_overrides_feature" ON "public"."tenant_feature_overrides"("tenant_id", "feature_key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_feature_overrides_tenant_id_feature_key_key" ON "public"."tenant_feature_overrides"("tenant_id", "feature_key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_settings_tenant_id_setting_category_key" ON "public"."tenant_settings"("tenant_id", "setting_category");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_subscription_tenant_id_key" ON "public"."tenant_subscription"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_tenant_subscription_plan_id_fk" ON "public"."tenant_subscription"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "public"."tenants"("slug");

-- CreateIndex
CREATE INDEX "idx_tenants_country_preset_id" ON "public"."tenants"("country_preset_id");

-- CreateIndex
CREATE INDEX "idx_tenants_created_at" ON "public"."tenants"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_term_grade_summaries_student" ON "public"."term_grade_summaries"("student_id");

-- CreateIndex
CREATE INDEX "idx_term_grade_summaries_subject" ON "public"."term_grade_summaries"("subject_id");

-- CreateIndex
CREATE INDEX "idx_term_grade_summaries_tenant" ON "public"."term_grade_summaries"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_term_grade_summaries_term" ON "public"."term_grade_summaries"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "term_grade_summaries_student_id_subject_id_term_id_key" ON "public"."term_grade_summaries"("student_id", "subject_id", "term_id");

-- CreateIndex
CREATE INDEX "idx_terms_academic_year" ON "public"."terms"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_terms_created_at" ON "public"."terms"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_terms_tenant" ON "public"."terms"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "terms_academic_year_id_number_key" ON "public"."terms"("academic_year_id", "number");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_invig_tenant" ON "public"."tertiary_exam_invigilators"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_invigilators_exam_venue_id_fk" ON "public"."tertiary_exam_invigilators"("exam_venue_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_invigilators_staff" ON "public"."tertiary_exam_invigilators"("staff_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_invigilators_tertiary_exam_timetable_id_fk" ON "public"."tertiary_exam_invigilators"("tertiary_exam_timetable_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_timetable_period" ON "public"."tertiary_exam_timetable"("exam_period_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_tt_offering" ON "public"."tertiary_exam_timetable"("course_offering_id");

-- CreateIndex
CREATE INDEX "idx_tertiary_exam_tt_tenant" ON "public"."tertiary_exam_timetable"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "tertiary_exam_timetable_exam_period_id_course_offering_id_key" ON "public"."tertiary_exam_timetable"("exam_period_id", "course_offering_id");

-- CreateIndex
CREATE INDEX "idx_thesis_examiners_examiner_id_fk" ON "public"."thesis_examiners"("examiner_id");

-- CreateIndex
CREATE INDEX "idx_thesis_examiners_thesis_id_fk" ON "public"."thesis_examiners"("thesis_id");

-- CreateIndex
CREATE INDEX "idx_thesis_submissions_co_supervisor_id_fk" ON "public"."thesis_submissions"("co_supervisor_id");

-- CreateIndex
CREATE INDEX "idx_thesis_submissions_program_id_fk" ON "public"."thesis_submissions"("program_id");

-- CreateIndex
CREATE INDEX "idx_thesis_submissions_student" ON "public"."thesis_submissions"("student_id");

-- CreateIndex
CREATE INDEX "idx_thesis_submissions_supervisor" ON "public"."thesis_submissions"("supervisor_id");

-- CreateIndex
CREATE INDEX "idx_thesis_submissions_tenant" ON "public"."thesis_submissions"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_timetable_entries_class" ON "public"."timetable_entries"("class_section_id", "day_of_week");

-- CreateIndex
CREATE INDEX "idx_timetable_entries_created_at" ON "public"."timetable_entries"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_timetable_entries_subject_id_fk" ON "public"."timetable_entries"("subject_id");

-- CreateIndex
CREATE INDEX "idx_timetable_entries_teacher" ON "public"."timetable_entries"("teacher_id", "day_of_week");

-- CreateIndex
CREATE INDEX "idx_timetable_entries_tenant" ON "public"."timetable_entries"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_timetable_entries_timetable" ON "public"."timetable_entries"("timetable_id");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_timetable_id_class_id_day_of_week_period__key" ON "public"."timetable_entries"("timetable_id", "class_section_id", "day_of_week", "period_number");

-- CreateIndex
CREATE INDEX "idx_timetables_academic_year_id_fk" ON "public"."timetables"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_timetables_created_at" ON "public"."timetables"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_timetables_org" ON "public"."timetables"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_timetables_tenant" ON "public"."timetables"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_timetables_term_id_fk" ON "public"."timetables"("term_id");

-- CreateIndex
CREATE INDEX "idx_toilet_training_date" ON "public"."toilet_training_logs"("log_date" DESC);

-- CreateIndex
CREATE INDEX "idx_toilet_training_student" ON "public"."toilet_training_logs"("student_id");

-- CreateIndex
CREATE INDEX "idx_trade_departments_hod_id_fk" ON "public"."trade_departments"("hod_id");

-- CreateIndex
CREATE INDEX "idx_trade_departments_tenant" ON "public"."trade_departments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "trade_departments_tenant_id_code_key" ON "public"."trade_departments"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "idx_transcripts_academic_year" ON "public"."transcripts"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_transcripts_created_at" ON "public"."transcripts"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_transcripts_enrollment" ON "public"."transcripts"("enrollment_id");

-- CreateIndex
CREATE INDEX "idx_transcripts_tenant" ON "public"."transcripts"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "transcripts_enrollment_id_academic_year_id_semester_key" ON "public"."transcripts"("enrollment_id", "academic_year_id", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "translations_tenant_id_locale_code_namespace_key_key" ON "public"."translations"("tenant_id", "locale_code", "namespace", "key");

-- CreateIndex
CREATE INDEX "idx_transport_assignments_academic_year_id_fk" ON "public"."transport_assignments"("academic_year_id");

-- CreateIndex
CREATE INDEX "idx_transport_assignments_created_at" ON "public"."transport_assignments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_transport_assignments_route" ON "public"."transport_assignments"("route_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_transport_assignments_stop_id_fk" ON "public"."transport_assignments"("stop_id");

-- CreateIndex
CREATE INDEX "idx_transport_assignments_student" ON "public"."transport_assignments"("student_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_transport_assignments_tenant" ON "public"."transport_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_transport_drivers_org" ON "public"."transport_drivers"("organization_id");

-- CreateIndex
CREATE INDEX "idx_transport_drivers_staff" ON "public"."transport_drivers"("staff_id");

-- CreateIndex
CREATE INDEX "idx_transport_drivers_status" ON "public"."transport_drivers"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_transport_drivers_tenant" ON "public"."transport_drivers"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_transport_routes_active" ON "public"."transport_routes"("is_active");

-- CreateIndex
CREATE INDEX "idx_transport_routes_created_at" ON "public"."transport_routes"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_transport_routes_org" ON "public"."transport_routes"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "idx_transport_routes_tenant" ON "public"."transport_routes"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_transport_stops_route_id" ON "public"."transport_stops"("route_id");

-- CreateIndex
CREATE INDEX "idx_transport_stops_tenant_id" ON "public"."transport_stops"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_transport_trips_date" ON "public"."transport_trips"("trip_date");

-- CreateIndex
CREATE INDEX "idx_transport_trips_status" ON "public"."transport_trips"("status");

-- CreateIndex
CREATE INDEX "idx_transport_trips_tenant" ON "public"."transport_trips"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_transport_trips_vehicle" ON "public"."transport_trips"("vehicle_id");

-- CreateIndex
CREATE INDEX "idx_transport_vehicles_org" ON "public"."transport_vehicles"("organization_id");

-- CreateIndex
CREATE INDEX "idx_transport_vehicles_status" ON "public"."transport_vehicles"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_transport_vehicles_tenant" ON "public"."transport_vehicles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "transport_vehicles_tenant_id_vehicle_registration_key" ON "public"."transport_vehicles"("tenant_id", "vehicle_registration");

-- CreateIndex
CREATE INDEX "idx_university_applications_status" ON "public"."university_applications"("status");

-- CreateIndex
CREATE INDEX "idx_university_applications_student" ON "public"."university_applications"("student_id");

-- CreateIndex
CREATE INDEX "idx_university_courses_department" ON "public"."university_courses"("department_id");

-- CreateIndex
CREATE INDEX "idx_university_courses_tenant" ON "public"."university_courses"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "university_courses_tenant_id_code_key" ON "public"."university_courses"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "idx_university_hostels_org" ON "public"."university_hostels"("organization_id");

-- CreateIndex
CREATE INDEX "idx_university_hostels_tenant" ON "public"."university_hostels"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_university_hostels_warden" ON "public"."university_hostels"("warden_id");

-- CreateIndex
CREATE UNIQUE INDEX "university_hostels_tenant_id_organization_id_hostel_code_key" ON "public"."university_hostels"("tenant_id", "organization_id", "hostel_code");

-- CreateIndex
CREATE INDEX "idx_usage_snapshots_tenant_date" ON "public"."usage_snapshots_daily"("tenant_id", "snapshot_date");

-- CreateIndex
CREATE UNIQUE INDEX "usage_snapshots_daily_tenant_id_snapshot_date_key" ON "public"."usage_snapshots_daily"("tenant_id", "snapshot_date");

-- CreateIndex
CREATE UNIQUE INDEX "user_2fa_user_id_key" ON "public"."user_2fa"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_accessibility_preferences_user_id_key" ON "public"."user_accessibility_preferences"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_accessibility_preferences_created_at" ON "public"."user_accessibility_preferences"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_user_accessibility_user" ON "public"."user_accessibility_preferences"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_identity_created_at" ON "public"."user_identity"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_user_identity_tenant" ON "public"."user_identity"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_user_identity_username" ON "public"."user_identity"("username");

-- CreateIndex
CREATE UNIQUE INDEX "idx_user_identity_tenant_canonical" ON "public"."user_identity"("tenant_id", "canonical_username");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_token_key" ON "public"."user_invitations"("token");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_v2_invitation_token_key" ON "public"."user_invitations_v2"("invitation_token");

-- CreateIndex
CREATE INDEX "idx_user_invitations_v2_created_at" ON "public"."user_invitations_v2"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_user_invitations_v2_email" ON "public"."user_invitations_v2"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "idx_user_invitations_v2_invited_by_fk" ON "public"."user_invitations_v2"("invited_by");

-- CreateIndex
CREATE INDEX "idx_user_invitations_v2_school_id_fk" ON "public"."user_invitations_v2"("school_id");

-- CreateIndex
CREATE INDEX "idx_user_invitations_v2_status" ON "public"."user_invitations_v2"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_v2_tenant_id_email_key" ON "public"."user_invitations_v2"("tenant_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_v2_tenant_id_username_key" ON "public"."user_invitations_v2"("tenant_id", "username");

-- CreateIndex
CREATE UNIQUE INDEX "user_locale_preferences_user_id_key" ON "public"."user_locale_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_mfa_user_id_method_key" ON "public"."user_mfa"("user_id", "method");

-- CreateIndex
CREATE UNIQUE INDEX "user_mfa_settings_user_id_key" ON "public"."user_mfa_settings"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_roles_created_at" ON "public"."user_roles"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_user_roles_school" ON "public"."user_roles"("school_id");

-- CreateIndex
CREATE INDEX "idx_user_roles_tenant" ON "public"."user_roles"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_user_roles_user" ON "public"."user_roles"("user_id");

-- CreateIndex
CREATE INDEX "idx_users_role_tenant" ON "public"."user_roles"("role", "tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_new_user_id_tenant_id_school_id_role_key" ON "public"."user_roles"("user_id", "tenant_id", "school_id", "role");

-- CreateIndex
CREATE INDEX "idx_user_security_settings_tenant" ON "public"."user_security_settings"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_security_settings_user_id_tenant_id_key" ON "public"."user_security_settings"("user_id", "tenant_id");

-- CreateIndex
CREATE INDEX "idx_user_sessions_user" ON "public"."user_sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "idx_users_created_at" ON "public"."users"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_users_email" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "idx_users_tenant_status" ON "public"."users"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "idx_visitor_logs_check_in" ON "public"."visitor_logs"("check_in_time");

-- CreateIndex
CREATE INDEX "idx_visitor_logs_checkin" ON "public"."visitor_logs"("check_in_time");

-- CreateIndex
CREATE INDEX "idx_visitor_logs_escorted_by_fk" ON "public"."visitor_logs"("escorted_by");

-- CreateIndex
CREATE INDEX "idx_visitor_logs_status" ON "public"."visitor_logs"("status");

-- CreateIndex
CREATE INDEX "idx_visitor_logs_tenant" ON "public"."visitor_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_webhook_deliveries_endpoint" ON "public"."webhook_deliveries"("endpoint_id");

-- CreateIndex
CREATE INDEX "idx_workshop_equipment_dept" ON "public"."workshop_equipment"("trade_department_id");

-- CreateIndex
CREATE INDEX "idx_workshop_equipment_status" ON "public"."workshop_equipment"("status");

-- CreateIndex
CREATE INDEX "idx_workshop_equipment_tenant" ON "public"."workshop_equipment"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_verification_codes_identifier" ON "public"."verification_codes"("identifier", "code");

-- CreateIndex
CREATE INDEX "idx_backup_codes_user" ON "public"."backup_codes"("user_id");

-- CreateIndex
CREATE INDEX "idx_trusted_devices_user" ON "public"."trusted_devices"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "trusted_devices_user_id_device_fingerprint_key" ON "public"."trusted_devices"("user_id", "device_fingerprint");

-- CreateIndex
CREATE INDEX "idx_login_attempts_email" ON "public"."login_attempts"("email");

-- CreateIndex
CREATE INDEX "idx_login_attempts_ip" ON "public"."login_attempts"("ip_address");

-- CreateIndex
CREATE INDEX "idx_ip_whitelist_tenant" ON "public"."ip_whitelist"("tenant_id");

-- CreateIndex
CREATE INDEX "idx_security_audit_events_tenant" ON "public"."security_audit_events"("tenant_id");

-- AddForeignKey
ALTER TABLE "auth"."identities" ADD CONSTRAINT "identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_amr_claims" ADD CONSTRAINT "mfa_amr_claims_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_challenges" ADD CONSTRAINT "mfa_challenges_auth_factor_id_fkey" FOREIGN KEY ("factor_id") REFERENCES "auth"."mfa_factors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."mfa_factors" ADD CONSTRAINT "mfa_factors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."oauth_authorizations" ADD CONSTRAINT "oauth_authorizations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."oauth_authorizations" ADD CONSTRAINT "oauth_authorizations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."oauth_consents" ADD CONSTRAINT "oauth_consents_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."oauth_consents" ADD CONSTRAINT "oauth_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."one_time_tokens" ADD CONSTRAINT "one_time_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_providers" ADD CONSTRAINT "saml_providers_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_relay_states" ADD CONSTRAINT "saml_relay_states_flow_state_id_fkey" FOREIGN KEY ("flow_state_id") REFERENCES "auth"."flow_state"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."saml_relay_states" ADD CONSTRAINT "saml_relay_states_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."sessions" ADD CONSTRAINT "sessions_oauth_client_id_fkey" FOREIGN KEY ("oauth_client_id") REFERENCES "auth"."oauth_clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "auth"."sso_domains" ADD CONSTRAINT "sso_domains_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "auth"."sso_providers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_advisors" ADD CONSTRAINT "academic_advisors_advisor_id_fkey" FOREIGN KEY ("advisor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_advisors" ADD CONSTRAINT "academic_advisors_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."academic_programs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_advisors" ADD CONSTRAINT "academic_advisors_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_advisors" ADD CONSTRAINT "academic_advisors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_departments" ADD CONSTRAINT "academic_departments_chair_id_fkey" FOREIGN KEY ("chair_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_departments" ADD CONSTRAINT "academic_departments_deputy_chair_id_fkey" FOREIGN KEY ("deputy_chair_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_departments" ADD CONSTRAINT "academic_departments_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculties"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_departments" ADD CONSTRAINT "academic_departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_programs" ADD CONSTRAINT "academic_programs_coordinator_id_fkey" FOREIGN KEY ("coordinator_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_programs" ADD CONSTRAINT "academic_programs_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."academic_departments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_programs" ADD CONSTRAINT "academic_programs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."academic_years" ADD CONSTRAINT "academic_years_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_assessments" ADD CONSTRAINT "activity_assessments_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_assessments" ADD CONSTRAINT "activity_assessments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_assessments" ADD CONSTRAINT "activity_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_participants" ADD CONSTRAINT "activity_participants_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."extra_curricular_activities"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_participation" ADD CONSTRAINT "activity_participation_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_participation" ADD CONSTRAINT "activity_participation_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."extra_curricular_activities"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_participation" ADD CONSTRAINT "activity_participation_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_participation" ADD CONSTRAINT "activity_participation_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_sessions" ADD CONSTRAINT "activity_sessions_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."extra_curricular_activities"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."activity_sessions" ADD CONSTRAINT "activity_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."admission_number_settings" ADD CONSTRAINT "admission_number_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."ai_settings" ADD CONSTRAINT "ai_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni" ADD CONSTRAINT "alumni_last_class_id_fkey" FOREIGN KEY ("last_class_id") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni" ADD CONSTRAINT "alumni_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni" ADD CONSTRAINT "alumni_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_contributions" ADD CONSTRAINT "alumni_contributions_alumni_id_fkey" FOREIGN KEY ("alumni_id") REFERENCES "public"."alumni"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_contributions" ADD CONSTRAINT "alumni_contributions_beneficiary_student_id_fkey" FOREIGN KEY ("beneficiary_student_id") REFERENCES "public"."students"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_contributions" ADD CONSTRAINT "alumni_contributions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_employment" ADD CONSTRAINT "alumni_employment_alumni_id_fkey" FOREIGN KEY ("alumni_id") REFERENCES "public"."alumni"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_event_registrations" ADD CONSTRAINT "alumni_event_registrations_alumni_id_fkey" FOREIGN KEY ("alumni_id") REFERENCES "public"."alumni"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_event_registrations" ADD CONSTRAINT "alumni_event_registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."alumni_events"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_events" ADD CONSTRAINT "alumni_events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."alumni_events" ADD CONSTRAINT "alumni_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."analytics_events" ADD CONSTRAINT "analytics_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."analytics_events" ADD CONSTRAINT "analytics_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_target_class_id_fkey" FOREIGN KEY ("target_class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_target_grade_id_fkey" FOREIGN KEY ("target_grade_id") REFERENCES "public"."grade_levels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."announcements" ADD CONSTRAINT "announcements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."api_keys" ADD CONSTRAINT "api_keys_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."api_keys" ADD CONSTRAINT "api_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessment_coverage" ADD CONSTRAINT "assessment_coverage_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessment_coverage" ADD CONSTRAINT "assessment_coverage_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessment_types" ADD CONSTRAINT "assessment_types_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessment_types" ADD CONSTRAINT "assessment_types_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_assignments" ADD CONSTRAINT "asset_assignments_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_assignments" ADD CONSTRAINT "asset_assignments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_categories" ADD CONSTRAINT "asset_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_categories" ADD CONSTRAINT "asset_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_maintenance" ADD CONSTRAINT "asset_maintenance_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_transfers" ADD CONSTRAINT "asset_transfers_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_transfers" ADD CONSTRAINT "asset_transfers_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_transfers" ADD CONSTRAINT "asset_transfers_from_user_fkey" FOREIGN KEY ("from_user") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."asset_transfers" ADD CONSTRAINT "asset_transfers_to_user_fkey" FOREIGN KEY ("to_user") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assets" ADD CONSTRAINT "assets_asset_category_id_fkey" FOREIGN KEY ("asset_category_id") REFERENCES "public"."asset_categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assets" ADD CONSTRAINT "assets_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assets" ADD CONSTRAINT "assets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assets" ADD CONSTRAINT "assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_files" ADD CONSTRAINT "assignment_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_files" ADD CONSTRAINT "assignment_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_reminder_rules" ADD CONSTRAINT "assignment_reminder_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_submissions" ADD CONSTRAINT "assignment_submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "public"."lms_assignments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_submissions" ADD CONSTRAINT "assignment_submissions_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_submissions" ADD CONSTRAINT "assignment_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignment_submissions" ADD CONSTRAINT "assignment_submissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."assignments" ADD CONSTRAINT "assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_logbooks" ADD CONSTRAINT "attachment_logbooks_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "public"."industry_attachments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_logbooks" ADD CONSTRAINT "attachment_logbooks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_institution_supervisor_id_fkey" FOREIGN KEY ("institution_supervisor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "public"."industry_partners"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attachment_placements" ADD CONSTRAINT "attachment_placements_trade_department_id_fkey" FOREIGN KEY ("trade_department_id") REFERENCES "public"."trade_departments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance" ADD CONSTRAINT "attendance_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance" ADD CONSTRAINT "attendance_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance" ADD CONSTRAINT "attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance" ADD CONSTRAINT "attendance_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_entries" ADD CONSTRAINT "attendance_entries_attendance_record_id_fkey" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_entries" ADD CONSTRAINT "attendance_entries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_entries" ADD CONSTRAINT "attendance_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_patterns" ADD CONSTRAINT "attendance_patterns_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_patterns" ADD CONSTRAINT "attendance_patterns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_records" ADD CONSTRAINT "attendance_records_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_records" ADD CONSTRAINT "attendance_records_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."attendance_records" ADD CONSTRAINT "attendance_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."automation_workflows" ADD CONSTRAINT "automation_workflows_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."automation_workflows" ADD CONSTRAINT "automation_workflows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_account_settings" ADD CONSTRAINT "bank_account_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_accounts" ADD CONSTRAINT "bank_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfer_requests" ADD CONSTRAINT "bank_transfer_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfer_requests" ADD CONSTRAINT "bank_transfer_requests_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfer_requests" ADD CONSTRAINT "bank_transfer_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfer_requests" ADD CONSTRAINT "bank_transfer_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfer_requests" ADD CONSTRAINT "bank_transfer_requests_to_account_id_fkey" FOREIGN KEY ("to_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfers" ADD CONSTRAINT "bank_transfers_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfers" ADD CONSTRAINT "bank_transfers_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfers" ADD CONSTRAINT "bank_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bank_transfers" ADD CONSTRAINT "bank_transfers_to_account_id_fkey" FOREIGN KEY ("to_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."batch_operations" ADD CONSTRAINT "batch_operations_started_by_fkey" FOREIGN KEY ("started_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."batch_operations" ADD CONSTRAINT "batch_operations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bece_prep_modules" ADD CONSTRAINT "bece_prep_modules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bed_allocations" ADD CONSTRAINT "bed_allocations_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bed_allocations" ADD CONSTRAINT "bed_allocations_dormitory_id_fkey" FOREIGN KEY ("dormitory_id") REFERENCES "public"."dormitories"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bed_allocations" ADD CONSTRAINT "bed_allocations_dormitory_room_id_fkey" FOREIGN KEY ("dormitory_room_id") REFERENCES "public"."dormitory_rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bed_allocations" ADD CONSTRAINT "bed_allocations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."bed_allocations" ADD CONSTRAINT "bed_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."behavior_incidents" ADD CONSTRAINT "behavior_incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."behavior_incidents" ADD CONSTRAINT "behavior_incidents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."behavior_incidents" ADD CONSTRAINT "behavior_incidents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."billing_history" ADD CONSTRAINT "billing_history_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."billing_history" ADD CONSTRAINT "billing_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_allocations" ADD CONSTRAINT "boarding_allocations_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_allocations" ADD CONSTRAINT "boarding_allocations_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "public"."boarding_houses"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_allocations" ADD CONSTRAINT "boarding_allocations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_allocations" ADD CONSTRAINT "boarding_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_houses" ADD CONSTRAINT "boarding_houses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."boarding_houses" ADD CONSTRAINT "boarding_houses_warden_id_fkey" FOREIGN KEY ("warden_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."book_loans" ADD CONSTRAINT "book_loans_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."book_loans" ADD CONSTRAINT "book_loans_borrower_id_fkey" FOREIGN KEY ("borrower_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."book_loans" ADD CONSTRAINT "book_loans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."broadcast_logs" ADD CONSTRAINT "broadcast_logs_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."broadcast_logs" ADD CONSTRAINT "broadcast_logs_initiated_by_fkey" FOREIGN KEY ("initiated_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."broadcast_logs" ADD CONSTRAINT "broadcast_logs_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."communication_templates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."broadcast_logs" ADD CONSTRAINT "broadcast_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_event_attendees" ADD CONSTRAINT "calendar_event_attendees_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_event_attendees" ADD CONSTRAINT "calendar_event_attendees_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_event_attendees" ADD CONSTRAINT "calendar_event_attendees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_events" ADD CONSTRAINT "calendar_events_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_events" ADD CONSTRAINT "calendar_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_events" ADD CONSTRAINT "calendar_events_target_class_id_fkey" FOREIGN KEY ("target_class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_events" ADD CONSTRAINT "calendar_events_target_grade_id_fkey" FOREIGN KEY ("target_grade_id") REFERENCES "public"."grade_levels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."calendar_events" ADD CONSTRAINT "calendar_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."career_assessments" ADD CONSTRAINT "career_assessments_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."career_assessments" ADD CONSTRAINT "career_assessments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."career_assessments" ADD CONSTRAINT "career_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."career_exploration_activities" ADD CONSTRAINT "career_exploration_activities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."career_exploration_activities" ADD CONSTRAINT "career_exploration_activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."child_milestone_progress" ADD CONSTRAINT "child_milestone_progress_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."child_milestone_progress" ADD CONSTRAINT "child_milestone_progress_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "public"."developmental_milestones"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."child_milestone_progress" ADD CONSTRAINT "child_milestone_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."child_milestone_progress" ADD CONSTRAINT "child_milestone_progress_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_sections" ADD CONSTRAINT "class_sections_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_sections" ADD CONSTRAINT "class_sections_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_sections" ADD CONSTRAINT "class_sections_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_sections" ADD CONSTRAINT "class_sections_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_sections" ADD CONSTRAINT "class_sections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subject_teachers" ADD CONSTRAINT "class_subject_teachers_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subject_teachers" ADD CONSTRAINT "class_subject_teachers_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subject_teachers" ADD CONSTRAINT "class_subject_teachers_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subject_teachers" ADD CONSTRAINT "class_subject_teachers_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subject_teachers" ADD CONSTRAINT "class_subject_teachers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subjects" ADD CONSTRAINT "class_subjects_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subjects" ADD CONSTRAINT "class_subjects_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subjects" ADD CONSTRAINT "class_subjects_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."class_subjects" ADD CONSTRAINT "class_subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "fk_classes_class_teacher" FOREIGN KEY ("class_teacher_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."clinic_visits" ADD CONSTRAINT "clinic_visits_attended_by_fkey" FOREIGN KEY ("attended_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."clinic_visits" ADD CONSTRAINT "clinic_visits_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."clinic_visits" ADD CONSTRAINT "clinic_visits_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."club_memberships" ADD CONSTRAINT "club_memberships_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."club_memberships" ADD CONSTRAINT "club_memberships_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "public"."student_clubs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."club_memberships" ADD CONSTRAINT "club_memberships_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."club_memberships" ADD CONSTRAINT "club_memberships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_logs" ADD CONSTRAINT "communication_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_permissions" ADD CONSTRAINT "communication_permissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_permissions" ADD CONSTRAINT "communication_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_recipients" ADD CONSTRAINT "communication_recipients_communication_id_fkey" FOREIGN KEY ("communication_id") REFERENCES "public"."communications"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_recipients" ADD CONSTRAINT "communication_recipients_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_recipients" ADD CONSTRAINT "communication_recipients_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_settings" ADD CONSTRAINT "communication_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_templates" ADD CONSTRAINT "communication_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communication_templates" ADD CONSTRAINT "communication_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communications" ADD CONSTRAINT "communications_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."communications" ADD CONSTRAINT "communications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_assessments" ADD CONSTRAINT "competency_assessments_assessor_id_fkey" FOREIGN KEY ("assessor_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_assessments" ADD CONSTRAINT "competency_assessments_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_assessments" ADD CONSTRAINT "competency_assessments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_assessments" ADD CONSTRAINT "competency_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_assessments" ADD CONSTRAINT "competency_assessments_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "public"."competency_units"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_units" ADD CONSTRAINT "competency_units_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."competency_units" ADD CONSTRAINT "competency_units_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."contract_overrides" ADD CONSTRAINT "contract_overrides_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."contract_overrides" ADD CONSTRAINT "contract_overrides_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."contract_overrides" ADD CONSTRAINT "contract_overrides_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_messages" ADD CONSTRAINT "conversation_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_messages" ADD CONSTRAINT "conversation_messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "public"."conversation_messages"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_messages" ADD CONSTRAINT "conversation_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_messages" ADD CONSTRAINT "conversation_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_participants" ADD CONSTRAINT "conversation_participants_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_participants" ADD CONSTRAINT "conversation_participants_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversation_participants" ADD CONSTRAINT "conversation_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversations" ADD CONSTRAINT "conversations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."conversations" ADD CONSTRAINT "conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_notes" ADD CONSTRAINT "counseling_notes_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_notes" ADD CONSTRAINT "counseling_notes_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."counseling_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_notes" ADD CONSTRAINT "counseling_notes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_notes" ADD CONSTRAINT "counseling_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_sessions" ADD CONSTRAINT "counseling_sessions_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_sessions" ADD CONSTRAINT "counseling_sessions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."counseling_sessions" ADD CONSTRAINT "counseling_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."country_calendar_settings" ADD CONSTRAINT "country_calendar_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."course_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_materials" ADD CONSTRAINT "course_materials_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_offerings" ADD CONSTRAINT "course_offerings_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_offerings" ADD CONSTRAINT "course_offerings_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_offerings" ADD CONSTRAINT "course_offerings_lecturer_id_fkey" FOREIGN KEY ("lecturer_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_offerings" ADD CONSTRAINT "course_offerings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_prerequisites" ADD CONSTRAINT "course_prerequisites_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_prerequisites" ADD CONSTRAINT "course_prerequisites_prerequisite_course_id_fkey" FOREIGN KEY ("prerequisite_course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_sections" ADD CONSTRAINT "course_sections_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_sections" ADD CONSTRAINT "course_sections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."university_courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_sections" ADD CONSTRAINT "course_sections_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."course_sections" ADD CONSTRAINT "course_sections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."courses" ADD CONSTRAINT "courses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_note_applications" ADD CONSTRAINT "credit_note_applications_applied_by_fkey" FOREIGN KEY ("applied_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_note_applications" ADD CONSTRAINT "credit_note_applications_credit_note_id_fkey" FOREIGN KEY ("credit_note_id") REFERENCES "public"."credit_notes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_note_applications" ADD CONSTRAINT "credit_note_applications_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_notes" ADD CONSTRAINT "credit_notes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_notes" ADD CONSTRAINT "credit_notes_refund_id_fkey" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_notes" ADD CONSTRAINT "credit_notes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."credit_notes" ADD CONSTRAINT "credit_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."daily_activity_reports" ADD CONSTRAINT "daily_activity_reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."daily_activity_reports" ADD CONSTRAINT "daily_activity_reports_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."daily_activity_reports" ADD CONSTRAINT "daily_activity_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_erasure_requests" ADD CONSTRAINT "data_erasure_requests_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_erasure_requests" ADD CONSTRAINT "data_erasure_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_erasure_requests" ADD CONSTRAINT "data_erasure_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_erasure_requests" ADD CONSTRAINT "data_erasure_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_export_requests" ADD CONSTRAINT "data_export_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_export_requests" ADD CONSTRAINT "data_export_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_processing_consents" ADD CONSTRAINT "data_processing_consents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."data_processing_consents" ADD CONSTRAINT "data_processing_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."department_delegations" ADD CONSTRAINT "department_delegations_delegate_id_fkey" FOREIGN KEY ("delegate_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."department_delegations" ADD CONSTRAINT "department_delegations_delegator_id_fkey" FOREIGN KEY ("delegator_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."department_delegations" ADD CONSTRAINT "department_delegations_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."department_delegations" ADD CONSTRAINT "department_delegations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."departments" ADD CONSTRAINT "departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."developmental_milestones" ADD CONSTRAINT "developmental_milestones_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."developmental_milestones" ADD CONSTRAINT "developmental_milestones_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_actions" ADD CONSTRAINT "disciplinary_actions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_actions" ADD CONSTRAINT "disciplinary_actions_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "public"."disciplinary_records"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_actions" ADD CONSTRAINT "disciplinary_actions_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_hearings" ADD CONSTRAINT "disciplinary_hearings_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "public"."behavior_incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_hearings" ADD CONSTRAINT "disciplinary_hearings_presided_by_fkey" FOREIGN KEY ("presided_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_hearings" ADD CONSTRAINT "disciplinary_hearings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_records" ADD CONSTRAINT "disciplinary_records_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_records" ADD CONSTRAINT "disciplinary_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_sanctions" ADD CONSTRAINT "disciplinary_sanctions_hearing_id_fkey" FOREIGN KEY ("hearing_id") REFERENCES "public"."disciplinary_hearings"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_sanctions" ADD CONSTRAINT "disciplinary_sanctions_imposed_by_fkey" FOREIGN KEY ("imposed_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_sanctions" ADD CONSTRAINT "disciplinary_sanctions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "public"."behavior_incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_sanctions" ADD CONSTRAINT "disciplinary_sanctions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."disciplinary_sanctions" ADD CONSTRAINT "disciplinary_sanctions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discipline_actions" ADD CONSTRAINT "discipline_actions_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discipline_actions" ADD CONSTRAINT "discipline_actions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "public"."behavior_incidents"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discipline_actions" ADD CONSTRAINT "discipline_actions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discussion_forums" ADD CONSTRAINT "discussion_forums_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discussion_forums" ADD CONSTRAINT "discussion_forums_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discussion_forums" ADD CONSTRAINT "discussion_forums_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discussion_forums" ADD CONSTRAINT "discussion_forums_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."discussion_forums" ADD CONSTRAINT "discussion_forums_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."document_access_logs" ADD CONSTRAINT "document_access_logs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."document_access_logs" ADD CONSTRAINT "document_access_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."document_access_logs" ADD CONSTRAINT "document_access_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitories" ADD CONSTRAINT "dormitories_assistant_warden_id_fkey" FOREIGN KEY ("assistant_warden_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitories" ADD CONSTRAINT "dormitories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitories" ADD CONSTRAINT "dormitories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitories" ADD CONSTRAINT "dormitories_warden_id_fkey" FOREIGN KEY ("warden_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_assignments" ADD CONSTRAINT "dormitory_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_assignments" ADD CONSTRAINT "dormitory_assignments_dormitory_id_fkey" FOREIGN KEY ("dormitory_id") REFERENCES "public"."dormitories"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_assignments" ADD CONSTRAINT "dormitory_assignments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_assignments" ADD CONSTRAINT "dormitory_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_rooms" ADD CONSTRAINT "dormitory_rooms_dormitory_id_fkey" FOREIGN KEY ("dormitory_id") REFERENCES "public"."dormitories"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."dormitory_rooms" ADD CONSTRAINT "dormitory_rooms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."driver_vehicle_assignments" ADD CONSTRAINT "driver_vehicle_assignments_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "public"."transport_drivers"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."driver_vehicle_assignments" ADD CONSTRAINT "driver_vehicle_assignments_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."driver_vehicle_assignments" ADD CONSTRAINT "driver_vehicle_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."driver_vehicle_assignments" ADD CONSTRAINT "driver_vehicle_assignments_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."email_verification_codes" ADD CONSTRAINT "email_verification_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."email_whitelist" ADD CONSTRAINT "email_whitelist_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."equipment_usage_log" ADD CONSTRAINT "equipment_usage_log_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "public"."workshop_equipment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."equipment_usage_log" ADD CONSTRAINT "equipment_usage_log_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."equipment_usage_log" ADD CONSTRAINT "equipment_usage_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."error_logs" ADD CONSTRAINT "error_logs_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."error_logs" ADD CONSTRAINT "error_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."error_logs" ADD CONSTRAINT "error_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_periods" ADD CONSTRAINT "exam_periods_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_periods" ADD CONSTRAINT "exam_periods_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_periods" ADD CONSTRAINT "exam_periods_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_prep_modules" ADD CONSTRAINT "exam_prep_modules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_prep_modules" ADD CONSTRAINT "exam_prep_modules_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_prep_modules" ADD CONSTRAINT "exam_prep_modules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_seating" ADD CONSTRAINT "exam_seating_exam_timetable_entry_id_fkey" FOREIGN KEY ("exam_timetable_entry_id") REFERENCES "public"."exam_timetable_entries"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_seating" ADD CONSTRAINT "exam_seating_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_seating" ADD CONSTRAINT "exam_seating_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_sessions" ADD CONSTRAINT "exam_sessions_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_sessions" ADD CONSTRAINT "exam_sessions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_sessions" ADD CONSTRAINT "exam_sessions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_sessions" ADD CONSTRAINT "exam_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_sessions" ADD CONSTRAINT "exam_sessions_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_timetable_entries" ADD CONSTRAINT "exam_timetable_entries_exam_session_id_fkey" FOREIGN KEY ("exam_session_id") REFERENCES "public"."exam_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_timetable_entries" ADD CONSTRAINT "exam_timetable_entries_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_timetable_entries" ADD CONSTRAINT "exam_timetable_entries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_timetable_entries" ADD CONSTRAINT "exam_timetable_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_venue_allocations" ADD CONSTRAINT "exam_venue_allocations_exam_venue_id_fkey" FOREIGN KEY ("exam_venue_id") REFERENCES "public"."exam_venues"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_venue_allocations" ADD CONSTRAINT "exam_venue_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_venue_allocations" ADD CONSTRAINT "exam_venue_allocations_tertiary_exam_timetable_id_fkey" FOREIGN KEY ("tertiary_exam_timetable_id") REFERENCES "public"."tertiary_exam_timetable"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_venues" ADD CONSTRAINT "exam_venues_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exam_venues" ADD CONSTRAINT "exam_venues_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_sign_in_by_fkey" FOREIGN KEY ("sign_in_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_sign_out_by_fkey" FOREIGN KEY ("sign_out_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."exeat_requests" ADD CONSTRAINT "exeat_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."expense_approvals" ADD CONSTRAINT "expense_approvals_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."expense_approvals" ADD CONSTRAINT "expense_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."extra_curricular_activities" ADD CONSTRAINT "extra_curricular_activities_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."extra_curricular_activities" ADD CONSTRAINT "extra_curricular_activities_coordinator_id_fkey" FOREIGN KEY ("coordinator_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."extra_curricular_activities" ADD CONSTRAINT "extra_curricular_activities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."extra_curricular_activities" ADD CONSTRAINT "extra_curricular_activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."faculties" ADD CONSTRAINT "faculties_dean_id_fkey" FOREIGN KEY ("dean_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."faculties" ADD CONSTRAINT "faculties_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."faculties" ADD CONSTRAINT "faculties_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_fee_structure_id_fkey" FOREIGN KEY ("fee_structure_id") REFERENCES "public"."fee_structures"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_assignments" ADD CONSTRAINT "fee_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_profiles" ADD CONSTRAINT "fee_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."fee_reminder_rules"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_reminder_logs" ADD CONSTRAINT "fee_reminder_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_reminder_rules" ADD CONSTRAINT "fee_reminder_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_structures" ADD CONSTRAINT "fee_structures_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_structures" ADD CONSTRAINT "fee_structures_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_structures" ADD CONSTRAINT "fee_structures_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fee_structures" ADD CONSTRAINT "fee_structures_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."feeding_logs" ADD CONSTRAINT "feeding_logs_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."feeding_logs" ADD CONSTRAINT "feeding_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."feeding_logs" ADD CONSTRAINT "feeding_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."food_orders" ADD CONSTRAINT "food_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."food_orders" ADD CONSTRAINT "food_orders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."food_orders" ADD CONSTRAINT "food_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_ranking_history" ADD CONSTRAINT "form_ranking_history_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_ranking_history" ADD CONSTRAINT "form_ranking_history_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_ranking_history" ADD CONSTRAINT "form_ranking_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_ranking_history" ADD CONSTRAINT "form_ranking_history_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_streams" ADD CONSTRAINT "form_streams_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_streams" ADD CONSTRAINT "form_streams_class_teacher_id_fkey" FOREIGN KEY ("class_teacher_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_streams" ADD CONSTRAINT "form_streams_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_streams" ADD CONSTRAINT "form_streams_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."form_streams" ADD CONSTRAINT "form_streams_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_posts" ADD CONSTRAINT "forum_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_posts" ADD CONSTRAINT "forum_posts_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "public"."discussion_forums"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_posts" ADD CONSTRAINT "forum_posts_parent_post_id_fkey" FOREIGN KEY ("parent_post_id") REFERENCES "public"."forum_posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_posts" ADD CONSTRAINT "forum_posts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_replies" ADD CONSTRAINT "forum_replies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_replies" ADD CONSTRAINT "forum_replies_parent_reply_id_fkey" FOREIGN KEY ("parent_reply_id") REFERENCES "public"."forum_replies"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_replies" ADD CONSTRAINT "forum_replies_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "public"."forum_topics"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_topics" ADD CONSTRAINT "forum_topics_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_topics" ADD CONSTRAINT "forum_topics_forum_id_fkey" FOREIGN KEY ("forum_id") REFERENCES "public"."discussion_forums"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."forum_topics" ADD CONSTRAINT "forum_topics_last_activity_by_fkey" FOREIGN KEY ("last_activity_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fuel_logs" ADD CONSTRAINT "fuel_logs_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fuel_logs" ADD CONSTRAINT "fuel_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."fuel_logs" ADD CONSTRAINT "fuel_logs_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."gate_passes" ADD CONSTRAINT "gate_passes_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."gate_passes" ADD CONSTRAINT "gate_passes_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."gate_passes" ADD CONSTRAINT "gate_passes_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."gate_passes" ADD CONSTRAINT "gate_passes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."gate_passes" ADD CONSTRAINT "gate_passes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_levels" ADD CONSTRAINT "grade_levels_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_levels" ADD CONSTRAINT "grade_levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_scale_settings" ADD CONSTRAINT "grade_scale_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_trends" ADD CONSTRAINT "grade_trends_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_trends" ADD CONSTRAINT "grade_trends_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_trends" ADD CONSTRAINT "grade_trends_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_trends" ADD CONSTRAINT "grade_trends_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grade_trends" ADD CONSTRAINT "grade_trends_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grading_rubrics" ADD CONSTRAINT "grading_rubrics_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grading_rubrics" ADD CONSTRAINT "grading_rubrics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grading_scales" ADD CONSTRAINT "grading_scales_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grading_scales" ADD CONSTRAINT "grading_scales_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."grading_systems" ADD CONSTRAINT "grading_systems_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."guardians" ADD CONSTRAINT "guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."guardians" ADD CONSTRAINT "guardians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hod_assignments" ADD CONSTRAINT "hod_assignments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hod_assignments" ADD CONSTRAINT "hod_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hod_assignments" ADD CONSTRAINT "hod_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_assignments" ADD CONSTRAINT "homework_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_assignments" ADD CONSTRAINT "homework_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_assignments" ADD CONSTRAINT "homework_assignments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_assignments" ADD CONSTRAINT "homework_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_assignments" ADD CONSTRAINT "homework_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_submissions" ADD CONSTRAINT "homework_submissions_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_submissions" ADD CONSTRAINT "homework_submissions_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "public"."homework_assignments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_submissions" ADD CONSTRAINT "homework_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."homework_submissions" ADD CONSTRAINT "homework_submissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_allocations" ADD CONSTRAINT "hostel_allocations_hostel_room_id_fkey" FOREIGN KEY ("hostel_room_id") REFERENCES "public"."hostel_rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_allocations" ADD CONSTRAINT "hostel_allocations_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_allocations" ADD CONSTRAINT "hostel_allocations_student_program_enrollment_id_fkey" FOREIGN KEY ("student_program_enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_allocations" ADD CONSTRAINT "hostel_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_rooms" ADD CONSTRAINT "hostel_rooms_hostel_id_fkey" FOREIGN KEY ("hostel_id") REFERENCES "public"."university_hostels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."hostel_rooms" ADD CONSTRAINT "hostel_rooms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."house_points" ADD CONSTRAINT "house_points_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."house_points" ADD CONSTRAINT "house_points_awarded_by_fkey" FOREIGN KEY ("awarded_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."house_points" ADD CONSTRAINT "house_points_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "public"."houses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."house_points" ADD CONSTRAINT "house_points_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."house_points" ADD CONSTRAINT "house_points_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."households" ADD CONSTRAINT "households_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."houses" ADD CONSTRAINT "houses_house_master_id_fkey" FOREIGN KEY ("house_master_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."houses" ADD CONSTRAINT "houses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."houses" ADD CONSTRAINT "houses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."immunization_records" ADD CONSTRAINT "immunization_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."immunization_records" ADD CONSTRAINT "immunization_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."impersonation_logs" ADD CONSTRAINT "impersonation_logs_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."impersonation_logs" ADD CONSTRAINT "impersonation_logs_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."impersonation_logs" ADD CONSTRAINT "impersonation_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."industry_attachments" ADD CONSTRAINT "industry_attachments_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."industry_attachments" ADD CONSTRAINT "industry_attachments_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."industry_attachments" ADD CONSTRAINT "industry_attachments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."industry_attachments" ADD CONSTRAINT "industry_attachments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."industry_partners" ADD CONSTRAINT "industry_partners_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."instructor_unit_assignments" ADD CONSTRAINT "instructor_unit_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."instructor_unit_assignments" ADD CONSTRAINT "instructor_unit_assignments_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."instructor_unit_assignments" ADD CONSTRAINT "instructor_unit_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."integration_settings" ADD CONSTRAINT "integration_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."integrations" ADD CONSTRAINT "integrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."inventory_items" ADD CONSTRAINT "inventory_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."inventory_items" ADD CONSTRAINT "inventory_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_exam_timetable_entry_id_fkey" FOREIGN KEY ("exam_timetable_entry_id") REFERENCES "public"."exam_timetable_entries"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invigilator_assignments" ADD CONSTRAINT "invigilator_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoice_items" ADD CONSTRAINT "invoice_items_fee_structure_id_fkey" FOREIGN KEY ("fee_structure_id") REFERENCES "public"."fee_structures"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoice_items" ADD CONSTRAINT "invoice_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."invoices" ADD CONSTRAINT "invoices_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_devices" ADD CONSTRAINT "it_devices_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_devices" ADD CONSTRAINT "it_devices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_devices" ADD CONSTRAINT "it_devices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_tickets" ADD CONSTRAINT "it_tickets_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_tickets" ADD CONSTRAINT "it_tickets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_tickets" ADD CONSTRAINT "it_tickets_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."it_tickets" ADD CONSTRAINT "it_tickets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_assessments" ADD CONSTRAINT "jss_practical_assessments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_assessments" ADD CONSTRAINT "jss_practical_assessments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_assessments" ADD CONSTRAINT "jss_practical_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_scores" ADD CONSTRAINT "jss_practical_scores_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."jss_practical_assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_scores" ADD CONSTRAINT "jss_practical_scores_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_scores" ADD CONSTRAINT "jss_practical_scores_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."jss_practical_scores" ADD CONSTRAINT "jss_practical_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kcpe_prep_modules" ADD CONSTRAINT "kcpe_prep_modules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kcpe_student_progress" ADD CONSTRAINT "kcpe_student_progress_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."kcpe_prep_modules"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kcpe_student_progress" ADD CONSTRAINT "kcpe_student_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kcpe_student_progress" ADD CONSTRAINT "kcpe_student_progress_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kitchen_inventory" ADD CONSTRAINT "kitchen_inventory_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."kitchen_inventory" ADD CONSTRAINT "kitchen_inventory_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_chemicals" ADD CONSTRAINT "lab_chemicals_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_chemicals" ADD CONSTRAINT "lab_chemicals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_equipment" ADD CONSTRAINT "lab_equipment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_equipment" ADD CONSTRAINT "lab_equipment_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_maintenance" ADD CONSTRAINT "lab_maintenance_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "public"."lab_equipment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lab_maintenance" ADD CONSTRAINT "lab_maintenance_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."learning_materials" ADD CONSTRAINT "learning_materials_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."learning_materials" ADD CONSTRAINT "learning_materials_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."learning_materials" ADD CONSTRAINT "learning_materials_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."learning_materials" ADD CONSTRAINT "learning_materials_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."leave_balances" ADD CONSTRAINT "leave_balances_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."leave_balances" ADD CONSTRAINT "leave_balances_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."leave_balances" ADD CONSTRAINT "leave_balances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_books" ADD CONSTRAINT "library_books_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_books" ADD CONSTRAINT "library_books_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_borrowings" ADD CONSTRAINT "library_borrowings_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_borrowings" ADD CONSTRAINT "library_borrowings_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_borrowings" ADD CONSTRAINT "library_borrowings_returned_to_fkey" FOREIGN KEY ("returned_to") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_borrowings" ADD CONSTRAINT "library_borrowings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_fines" ADD CONSTRAINT "library_fines_borrowing_id_fkey" FOREIGN KEY ("borrowing_id") REFERENCES "public"."library_borrowings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_fines" ADD CONSTRAINT "library_fines_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_fines" ADD CONSTRAINT "library_fines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_fines" ADD CONSTRAINT "library_fines_waived_by_fkey" FOREIGN KEY ("waived_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_reservations" ADD CONSTRAINT "library_reservations_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_reservations" ADD CONSTRAINT "library_reservations_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_reservations" ADD CONSTRAINT "library_reservations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_reservations" ADD CONSTRAINT "library_reservations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_transactions" ADD CONSTRAINT "library_transactions_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_transactions" ADD CONSTRAINT "library_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."library_transactions" ADD CONSTRAINT "library_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."lms_assignments" ADD CONSTRAINT "lms_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."logbook_entries" ADD CONSTRAINT "logbook_entries_placement_id_fkey" FOREIGN KEY ("placement_id") REFERENCES "public"."attachment_placements"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."logbook_entries" ADD CONSTRAINT "logbook_entries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."logbook_entries" ADD CONSTRAINT "logbook_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."maintenance_requests" ADD CONSTRAINT "maintenance_requests_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."maintenance_requests" ADD CONSTRAINT "maintenance_requests_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."maintenance_requests" ADD CONSTRAINT "maintenance_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."maintenance_requests" ADD CONSTRAINT "maintenance_requests_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."maintenance_requests" ADD CONSTRAINT "maintenance_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."meal_plans" ADD CONSTRAINT "meal_plans_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."meal_plans" ADD CONSTRAINT "meal_plans_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."meal_plans" ADD CONSTRAINT "meal_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mean_score_cache" ADD CONSTRAINT "mean_score_cache_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mean_score_cache" ADD CONSTRAINT "mean_score_cache_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mean_score_cache" ADD CONSTRAINT "mean_score_cache_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mean_score_cache" ADD CONSTRAINT "mean_score_cache_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."medical_records" ADD CONSTRAINT "medical_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."medical_records" ADD CONSTRAINT "medical_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mess_bills" ADD CONSTRAINT "mess_bills_hostel_allocation_id_fkey" FOREIGN KEY ("hostel_allocation_id") REFERENCES "public"."hostel_allocations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mess_bills" ADD CONSTRAINT "mess_bills_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_approvals" ADD CONSTRAINT "message_approvals_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."communication_templates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_approvals" ADD CONSTRAINT "message_approvals_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_approvals" ADD CONSTRAINT "message_approvals_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_approvals" ADD CONSTRAINT "message_approvals_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_approvals" ADD CONSTRAINT "message_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_channels" ADD CONSTRAINT "message_channels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_deliveries" ADD CONSTRAINT "message_deliveries_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "public"."message_channels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_deliveries" ADD CONSTRAINT "message_deliveries_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_deliveries" ADD CONSTRAINT "message_deliveries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_opt_ins" ADD CONSTRAINT "message_opt_ins_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_opt_ins" ADD CONSTRAINT "message_opt_ins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_recipients" ADD CONSTRAINT "message_recipients_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_recipients" ADD CONSTRAINT "message_recipients_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."message_templates" ADD CONSTRAINT "message_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_parent_message_id_fkey" FOREIGN KEY ("parent_message_id") REFERENCES "public"."messages"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mfa_settings" ADD CONSTRAINT "mfa_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mfa_settings" ADD CONSTRAINT "mfa_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mpesa_settings" ADD CONSTRAINT "mpesa_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."mtn_settings" ADD CONSTRAINT "mtn_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."nap_logs" ADD CONSTRAINT "nap_logs_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."nap_logs" ADD CONSTRAINT "nap_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."nap_logs" ADD CONSTRAINT "nap_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."offline_pack_downloads" ADD CONSTRAINT "offline_pack_downloads_pack_id_fkey" FOREIGN KEY ("pack_id") REFERENCES "public"."offline_packs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."offline_pack_downloads" ADD CONSTRAINT "offline_pack_downloads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."offline_pack_downloads" ADD CONSTRAINT "offline_pack_downloads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."offline_packs" ADD CONSTRAINT "offline_packs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."onboarding_analytics" ADD CONSTRAINT "onboarding_analytics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."onboarding_analytics" ADD CONSTRAINT "onboarding_analytics_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."onboarding_state" ADD CONSTRAINT "onboarding_state_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."onboarding_state" ADD CONSTRAINT "onboarding_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."online_quizzes" ADD CONSTRAINT "online_quizzes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."org_users" ADD CONSTRAINT "org_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."organization_billing_contacts" ADD CONSTRAINT "organization_billing_contacts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."organization_institutions" ADD CONSTRAINT "organization_institutions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."organization_institutions" ADD CONSTRAINT "organization_institutions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."organizations" ADD CONSTRAINT "organizations_parent_organization_id_fkey" FOREIGN KEY ("parent_organization_id") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."organizations" ADD CONSTRAINT "organizations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."otp_codes" ADD CONSTRAINT "otp_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_student_links" ADD CONSTRAINT "parent_student_links_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_student_links" ADD CONSTRAINT "parent_student_links_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_student_links" ADD CONSTRAINT "parent_student_links_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_teacher_conversations" ADD CONSTRAINT "parent_teacher_conversations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_teacher_conversations" ADD CONSTRAINT "parent_teacher_conversations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_teacher_conversations" ADD CONSTRAINT "parent_teacher_conversations_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_teacher_conversations" ADD CONSTRAINT "parent_teacher_conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_verifications" ADD CONSTRAINT "parent_verifications_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_verifications" ADD CONSTRAINT "parent_verifications_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parent_verifications" ADD CONSTRAINT "parent_verifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parental_consents" ADD CONSTRAINT "parental_consents_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parental_consents" ADD CONSTRAINT "parental_consents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."parental_consents" ADD CONSTRAINT "parental_consents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."partner_contacts" ADD CONSTRAINT "partner_contacts_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "public"."industry_partners"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."patrol_rounds" ADD CONSTRAINT "patrol_rounds_guard_id_fkey" FOREIGN KEY ("guard_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."patrol_rounds" ADD CONSTRAINT "patrol_rounds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_allocations" ADD CONSTRAINT "payment_allocations_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_gateway_settings" ADD CONSTRAINT "payment_gateway_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_gateways" ADD CONSTRAINT "payment_gateways_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_history" ADD CONSTRAINT "payment_history_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_history" ADD CONSTRAINT "payment_history_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_history" ADD CONSTRAINT "payment_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_installments" ADD CONSTRAINT "payment_installments_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_installments" ADD CONSTRAINT "payment_installments_payment_plan_id_fkey" FOREIGN KEY ("payment_plan_id") REFERENCES "public"."payment_plans"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_plans" ADD CONSTRAINT "payment_plans_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_plans" ADD CONSTRAINT "payment_plans_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_plans" ADD CONSTRAINT "payment_plans_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_plans" ADD CONSTRAINT "payment_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_gateway_id_fkey" FOREIGN KEY ("gateway_id") REFERENCES "public"."payment_gateways"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "public"."guardians"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."payments" ADD CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."pending_parent_accounts" ADD CONSTRAINT "pending_parent_accounts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."pending_parent_accounts" ADD CONSTRAINT "pending_parent_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."performance_metrics" ADD CONSTRAINT "performance_metrics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."plan_entitlements" ADD CONSTRAINT "plan_entitlements_plan_tier_fkey" FOREIGN KEY ("plan_tier") REFERENCES "public"."plan_definitions"("tier") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."plan_features" ADD CONSTRAINT "plan_features_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."plan_instances" ADD CONSTRAINT "plan_instances_plan_definition_id_fkey" FOREIGN KEY ("plan_definition_id") REFERENCES "public"."plan_definitions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."plan_instances" ADD CONSTRAINT "plan_instances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."policy_templates" ADD CONSTRAINT "policy_templates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessment_scores" ADD CONSTRAINT "practical_assessment_scores_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessment_scores" ADD CONSTRAINT "practical_assessment_scores_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."practical_assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessment_scores" ADD CONSTRAINT "practical_assessment_scores_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessment_scores" ADD CONSTRAINT "practical_assessment_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessments" ADD CONSTRAINT "practical_assessments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessments" ADD CONSTRAINT "practical_assessments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessments" ADD CONSTRAINT "practical_assessments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessments" ADD CONSTRAINT "practical_assessments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."practical_assessments" ADD CONSTRAINT "practical_assessments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_board" ADD CONSTRAINT "prefect_board_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_board" ADD CONSTRAINT "prefect_board_appointed_by_fkey" FOREIGN KEY ("appointed_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_board" ADD CONSTRAINT "prefect_board_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_board" ADD CONSTRAINT "prefect_board_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_duty_roster" ADD CONSTRAINT "prefect_duty_roster_prefect_id_fkey" FOREIGN KEY ("prefect_id") REFERENCES "public"."prefect_board"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."prefect_duty_roster" ADD CONSTRAINT "prefect_duty_roster_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."principal_transfer_requests" ADD CONSTRAINT "principal_transfer_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."principal_transfer_requests" ADD CONSTRAINT "principal_transfer_requests_from_principal_id_fkey" FOREIGN KEY ("from_principal_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."principal_transfer_requests" ADD CONSTRAINT "principal_transfer_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."principal_transfer_requests" ADD CONSTRAINT "principal_transfer_requests_to_principal_id_fkey" FOREIGN KEY ("to_principal_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."program_courses" ADD CONSTRAINT "program_courses_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."program_courses" ADD CONSTRAINT "program_courses_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."program_credit_requirements" ADD CONSTRAINT "program_credit_requirements_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."program_credit_requirements" ADD CONSTRAINT "program_credit_requirements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."programs" ADD CONSTRAINT "programs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."programs" ADD CONSTRAINT "programs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_orders" ADD CONSTRAINT "purchase_orders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_orders" ADD CONSTRAINT "purchase_orders_requisition_id_fkey" FOREIGN KEY ("requisition_id") REFERENCES "public"."purchase_requisitions"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_orders" ADD CONSTRAINT "purchase_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."pwa_installations" ADD CONSTRAINT "pwa_installations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."pwa_installations" ADD CONSTRAINT "pwa_installations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."quiz_attempts" ADD CONSTRAINT "quiz_attempts_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "public"."online_quizzes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."quiz_attempts" ADD CONSTRAINT "quiz_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "public"."online_quizzes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rate_limit_configs" ADD CONSTRAINT "rate_limit_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reading_levels" ADD CONSTRAINT "reading_levels_assessed_by_fkey" FOREIGN KEY ("assessed_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reading_levels" ADD CONSTRAINT "reading_levels_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reading_levels" ADD CONSTRAINT "reading_levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reconciliation_records" ADD CONSTRAINT "reconciliation_records_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reconciliation_records" ADD CONSTRAINT "reconciliation_records_reconciled_by_fkey" FOREIGN KEY ("reconciled_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reconciliation_records" ADD CONSTRAINT "reconciliation_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refunds" ADD CONSTRAINT "refunds_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refunds" ADD CONSTRAINT "refunds_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refunds" ADD CONSTRAINT "refunds_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refunds" ADD CONSTRAINT "refunds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."reminder_schedule" ADD CONSTRAINT "reminder_schedule_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."report_templates" ADD CONSTRAINT "report_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."report_templates" ADD CONSTRAINT "report_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_members" ADD CONSTRAINT "research_members_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_members" ADD CONSTRAINT "research_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."research_projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_projects" ADD CONSTRAINT "research_projects_co_supervisor_id_fkey" FOREIGN KEY ("co_supervisor_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_projects" ADD CONSTRAINT "research_projects_student_program_enrollment_id_fkey" FOREIGN KEY ("student_program_enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_projects" ADD CONSTRAINT "research_projects_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."research_projects" ADD CONSTRAINT "research_projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_permissions" ADD CONSTRAINT "resource_permissions_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_permissions" ADD CONSTRAINT "resource_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_permissions" ADD CONSTRAINT "resource_permissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_permissions" ADD CONSTRAINT "resource_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_usage_log" ADD CONSTRAINT "resource_usage_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."resource_usage_log" ADD CONSTRAINT "resource_usage_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."risk_alerts" ADD CONSTRAINT "risk_alerts_acknowledged_by_fkey" FOREIGN KEY ("acknowledged_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."risk_alerts" ADD CONSTRAINT "risk_alerts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."risk_alerts" ADD CONSTRAINT "risk_alerts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rooms" ADD CONSTRAINT "rooms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."route_stops" ADD CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."route_stops" ADD CONSTRAINT "route_stops_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rubric_criteria" ADD CONSTRAINT "rubric_criteria_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "public"."grading_rubrics"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rubric_criteria" ADD CONSTRAINT "rubric_criteria_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rubric_levels" ADD CONSTRAINT "rubric_levels_criteria_id_fkey" FOREIGN KEY ("criteria_id") REFERENCES "public"."rubric_criteria"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."rubric_levels" ADD CONSTRAINT "rubric_levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."scheduled_jobs" ADD CONSTRAINT "scheduled_jobs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."scholarships" ADD CONSTRAINT "scholarships_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."scholarships" ADD CONSTRAINT "scholarships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."schools" ADD CONSTRAINT "schools_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."schools" ADD CONSTRAINT "schools_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."schools" ADD CONSTRAINT "schools_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."section_instructors" ADD CONSTRAINT "section_instructors_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."section_instructors" ADD CONSTRAINT "section_instructors_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."course_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_log" ADD CONSTRAINT "security_audit_log_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_log" ADD CONSTRAINT "security_audit_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_log" ADD CONSTRAINT "security_audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_events" ADD CONSTRAINT "security_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_events" ADD CONSTRAINT "security_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_incidents" ADD CONSTRAINT "security_incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_incidents" ADD CONSTRAINT "security_incidents_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_incidents" ADD CONSTRAINT "security_incidents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."semesters" ADD CONSTRAINT "semesters_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."semesters" ADD CONSTRAINT "semesters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sms_messages" ADD CONSTRAINT "sms_messages_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."sms_templates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sms_messages" ADD CONSTRAINT "sms_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sms_settings" ADD CONSTRAINT "sms_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sms_templates" ADD CONSTRAINT "sms_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_events" ADD CONSTRAINT "sports_events_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."sports_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_events" ADD CONSTRAINT "sports_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_team_members" ADD CONSTRAINT "sports_team_members_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_team_members" ADD CONSTRAINT "sports_team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."sports_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_team_members" ADD CONSTRAINT "sports_team_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_teams" ADD CONSTRAINT "sports_teams_captain_id_fkey" FOREIGN KEY ("captain_id") REFERENCES "public"."students"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_teams" ADD CONSTRAINT "sports_teams_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."sports_teams" ADD CONSTRAINT "sports_teams_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff" ADD CONSTRAINT "staff_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff" ADD CONSTRAINT "staff_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff" ADD CONSTRAINT "staff_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff" ADD CONSTRAINT "staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_departments" ADD CONSTRAINT "staff_departments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_departments" ADD CONSTRAINT "staff_departments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_departments" ADD CONSTRAINT "staff_departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_leave_requests" ADD CONSTRAINT "staff_leave_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_leave_requests" ADD CONSTRAINT "staff_leave_requests_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_leave_requests" ADD CONSTRAINT "staff_leave_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_leave_balances" ADD CONSTRAINT "staff_leave_balances_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_leave_balances" ADD CONSTRAINT "staff_leave_balances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_performance_reviews" ADD CONSTRAINT "staff_performance_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_performance_reviews" ADD CONSTRAINT "staff_performance_reviews_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_performance_reviews" ADD CONSTRAINT "staff_performance_reviews_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_subject_assignments" ADD CONSTRAINT "staff_subject_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_subject_assignments" ADD CONSTRAINT "staff_subject_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_subject_assignments" ADD CONSTRAINT "staff_subject_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_subject_assignments" ADD CONSTRAINT "staff_subject_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."staff_subject_assignments" ADD CONSTRAINT "staff_subject_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_items" ADD CONSTRAINT "store_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_items" ADD CONSTRAINT "store_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_requisitions" ADD CONSTRAINT "store_requisitions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."store_items"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_requisitions" ADD CONSTRAINT "store_requisitions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_requisitions" ADD CONSTRAINT "store_requisitions_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_requisitions" ADD CONSTRAINT "store_requisitions_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_requisitions" ADD CONSTRAINT "store_requisitions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_transactions" ADD CONSTRAINT "store_transactions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."store_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_transactions" ADD CONSTRAINT "store_transactions_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."store_transactions" ADD CONSTRAINT "store_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."stripe_settings" ADD CONSTRAINT "stripe_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_achievements" ADD CONSTRAINT "student_achievements_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_achievements" ADD CONSTRAINT "student_achievements_awarded_by_fkey" FOREIGN KEY ("awarded_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_achievements" ADD CONSTRAINT "student_achievements_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_achievements" ADD CONSTRAINT "student_achievements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_achievements" ADD CONSTRAINT "student_achievements_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_career_interests" ADD CONSTRAINT "student_career_interests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_career_interests" ADD CONSTRAINT "student_career_interests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_certificates" ADD CONSTRAINT "student_certificates_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_certificates" ADD CONSTRAINT "student_certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_certificates" ADD CONSTRAINT "student_certificates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_clubs" ADD CONSTRAINT "student_clubs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_clubs" ADD CONSTRAINT "student_clubs_patron_id_fkey" FOREIGN KEY ("patron_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_clubs" ADD CONSTRAINT "student_clubs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_enrollments" ADD CONSTRAINT "student_course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_enrollments" ADD CONSTRAINT "student_course_enrollments_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_enrollments" ADD CONSTRAINT "student_course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_enrollments" ADD CONSTRAINT "student_course_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_registrations" ADD CONSTRAINT "student_course_registrations_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_registrations" ADD CONSTRAINT "student_course_registrations_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_registrations" ADD CONSTRAINT "student_course_registrations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_course_registrations" ADD CONSTRAINT "student_course_registrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "public"."grade_levels"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_promoted_to_fkey" FOREIGN KEY ("promoted_to") REFERENCES "public"."student_enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_enrollments" ADD CONSTRAINT "student_enrollments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_exam_registrations" ADD CONSTRAINT "student_exam_registrations_exam_period_id_fkey" FOREIGN KEY ("exam_period_id") REFERENCES "public"."exam_periods"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_exam_registrations" ADD CONSTRAINT "student_exam_registrations_student_course_registration_id_fkey" FOREIGN KEY ("student_course_registration_id") REFERENCES "public"."student_course_registrations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_exam_registrations" ADD CONSTRAINT "student_exam_registrations_student_program_enrollment_id_fkey" FOREIGN KEY ("student_program_enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_exam_registrations" ADD CONSTRAINT "student_exam_registrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_fees" ADD CONSTRAINT "student_fees_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_fees" ADD CONSTRAINT "student_fees_fee_structure_id_fkey" FOREIGN KEY ("fee_structure_id") REFERENCES "public"."fee_structures"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_fees" ADD CONSTRAINT "student_fees_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_fees" ADD CONSTRAINT "student_fees_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_fees" ADD CONSTRAINT "student_fees_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_gpa_records" ADD CONSTRAINT "student_gpa_records_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_gpa_records" ADD CONSTRAINT "student_gpa_records_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_gpa_records" ADD CONSTRAINT "student_gpa_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_gpa_records" ADD CONSTRAINT "student_gpa_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "public"."guardians"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_house_assignments" ADD CONSTRAINT "student_house_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_house_assignments" ADD CONSTRAINT "student_house_assignments_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "public"."houses"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_house_assignments" ADD CONSTRAINT "student_house_assignments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_house_assignments" ADD CONSTRAINT "student_house_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_medical_records" ADD CONSTRAINT "student_medical_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_medical_records" ADD CONSTRAINT "student_medical_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_pathway_selections" ADD CONSTRAINT "student_pathway_selections_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_pathway_selections" ADD CONSTRAINT "student_pathway_selections_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_pathway_selections" ADD CONSTRAINT "student_pathway_selections_pathway_id_fkey" FOREIGN KEY ("pathway_id") REFERENCES "public"."subject_pathways"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_pathway_selections" ADD CONSTRAINT "student_pathway_selections_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_pathway_selections" ADD CONSTRAINT "student_pathway_selections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_appointed_by_fkey" FOREIGN KEY ("appointed_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "public"."houses"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_prefects" ADD CONSTRAINT "student_prefects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_program_enrollments" ADD CONSTRAINT "student_program_enrollments_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_program_enrollments" ADD CONSTRAINT "student_program_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_program_enrollments" ADD CONSTRAINT "student_program_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_report_cards" ADD CONSTRAINT "student_report_cards_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_report_cards" ADD CONSTRAINT "student_report_cards_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_report_cards" ADD CONSTRAINT "student_report_cards_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_report_cards" ADD CONSTRAINT "student_report_cards_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_risk_scores" ADD CONSTRAINT "student_risk_scores_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_risk_scores" ADD CONSTRAINT "student_risk_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_scholarships" ADD CONSTRAINT "student_scholarships_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_scholarships" ADD CONSTRAINT "student_scholarships_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_scholarships" ADD CONSTRAINT "student_scholarships_scholarship_id_fkey" FOREIGN KEY ("scholarship_id") REFERENCES "public"."scholarships"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_scholarships" ADD CONSTRAINT "student_scholarships_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_subject_combinations" ADD CONSTRAINT "student_subject_combinations_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_subject_combinations" ADD CONSTRAINT "student_subject_combinations_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_subject_combinations" ADD CONSTRAINT "student_subject_combinations_combination_id_fkey" FOREIGN KEY ("combination_id") REFERENCES "public"."subject_combinations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_subject_combinations" ADD CONSTRAINT "student_subject_combinations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_subject_combinations" ADD CONSTRAINT "student_subject_combinations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_transport" ADD CONSTRAINT "student_transport_dropoff_stop_id_fkey" FOREIGN KEY ("dropoff_stop_id") REFERENCES "public"."route_stops"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_transport" ADD CONSTRAINT "student_transport_pickup_stop_id_fkey" FOREIGN KEY ("pickup_stop_id") REFERENCES "public"."route_stops"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_transport" ADD CONSTRAINT "student_transport_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_transport" ADD CONSTRAINT "student_transport_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_transport" ADD CONSTRAINT "student_transport_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_welfare_records" ADD CONSTRAINT "student_welfare_records_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_welfare_records" ADD CONSTRAINT "student_welfare_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."student_welfare_records" ADD CONSTRAINT "student_welfare_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_teacher_user_id_fkey" FOREIGN KEY ("teacher_user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_assignments" ADD CONSTRAINT "subject_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_combinations" ADD CONSTRAINT "subject_combinations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_combinations" ADD CONSTRAINT "subject_combinations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_pathways" ADD CONSTRAINT "subject_pathways_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subject_pathways" ADD CONSTRAINT "subject_pathways_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subjects" ADD CONSTRAINT "subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_files" ADD CONSTRAINT "submission_files_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_files" ADD CONSTRAINT "submission_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_criteria_id_fkey" FOREIGN KEY ("criteria_id") REFERENCES "public"."rubric_criteria"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "public"."rubric_levels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."submission_rubric_scores" ADD CONSTRAINT "submission_rubric_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subscription_invoices" ADD CONSTRAINT "subscription_invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subscription_payments" ADD CONSTRAINT "subscription_payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."subscription_invoices"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."subscription_payments" ADD CONSTRAINT "subscription_payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."supervisor_evaluations" ADD CONSTRAINT "supervisor_evaluations_placement_id_fkey" FOREIGN KEY ("placement_id") REFERENCES "public"."attachment_placements"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."supervisor_evaluations" ADD CONSTRAINT "supervisor_evaluations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."suppliers" ADD CONSTRAINT "suppliers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."suppliers" ADD CONSTRAINT "suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."support_tickets" ADD CONSTRAINT "support_tickets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."system_notifications" ADD CONSTRAINT "system_notifications_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."system_settings" ADD CONSTRAINT "system_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."system_settings" ADD CONSTRAINT "system_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_config" ADD CONSTRAINT "tenant_config_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_feature_flags" ADD CONSTRAINT "tenant_feature_flags_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_feature_flags" ADD CONSTRAINT "tenant_feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_feature_overrides" ADD CONSTRAINT "tenant_feature_overrides_overridden_by_fkey" FOREIGN KEY ("overridden_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_feature_overrides" ADD CONSTRAINT "tenant_feature_overrides_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_plans" ADD CONSTRAINT "tenant_plans_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_plans" ADD CONSTRAINT "tenant_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_security_settings" ADD CONSTRAINT "tenant_security_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_settings" ADD CONSTRAINT "tenant_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_subscription" ADD CONSTRAINT "tenant_subscription_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."plan_catalog"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tenant_subscription" ADD CONSTRAINT "tenant_subscription_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."term_grade_summaries" ADD CONSTRAINT "term_grade_summaries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."term_grade_summaries" ADD CONSTRAINT "term_grade_summaries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."term_grade_summaries" ADD CONSTRAINT "term_grade_summaries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."term_grade_summaries" ADD CONSTRAINT "term_grade_summaries_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."terms" ADD CONSTRAINT "terms_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."terms" ADD CONSTRAINT "terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_invigilators" ADD CONSTRAINT "tertiary_exam_invigilators_exam_venue_id_fkey" FOREIGN KEY ("exam_venue_id") REFERENCES "public"."exam_venues"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_invigilators" ADD CONSTRAINT "tertiary_exam_invigilators_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_invigilators" ADD CONSTRAINT "tertiary_exam_invigilators_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_invigilators" ADD CONSTRAINT "tertiary_exam_invigilators_tertiary_exam_timetable_id_fkey" FOREIGN KEY ("tertiary_exam_timetable_id") REFERENCES "public"."tertiary_exam_timetable"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_timetable" ADD CONSTRAINT "tertiary_exam_timetable_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_timetable" ADD CONSTRAINT "tertiary_exam_timetable_exam_period_id_fkey" FOREIGN KEY ("exam_period_id") REFERENCES "public"."exam_periods"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."tertiary_exam_timetable" ADD CONSTRAINT "tertiary_exam_timetable_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_examiners" ADD CONSTRAINT "thesis_examiners_examiner_id_fkey" FOREIGN KEY ("examiner_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_examiners" ADD CONSTRAINT "thesis_examiners_thesis_id_fkey" FOREIGN KEY ("thesis_id") REFERENCES "public"."thesis_submissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_submissions" ADD CONSTRAINT "thesis_submissions_co_supervisor_id_fkey" FOREIGN KEY ("co_supervisor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_submissions" ADD CONSTRAINT "thesis_submissions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."academic_programs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_submissions" ADD CONSTRAINT "thesis_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_submissions" ADD CONSTRAINT "thesis_submissions_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."thesis_submissions" ADD CONSTRAINT "thesis_submissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_entries" ADD CONSTRAINT "timetable_entries_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_entries" ADD CONSTRAINT "timetable_entries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_entries" ADD CONSTRAINT "timetable_entries_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_entries" ADD CONSTRAINT "timetable_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_entries" ADD CONSTRAINT "timetable_entries_timetable_id_fkey" FOREIGN KEY ("timetable_id") REFERENCES "public"."timetables"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetable_slots" ADD CONSTRAINT "timetable_slots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetables" ADD CONSTRAINT "timetables_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetables" ADD CONSTRAINT "timetables_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetables" ADD CONSTRAINT "timetables_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."timetables" ADD CONSTRAINT "timetables_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."toilet_training_logs" ADD CONSTRAINT "toilet_training_logs_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."toilet_training_logs" ADD CONSTRAINT "toilet_training_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."toilet_training_logs" ADD CONSTRAINT "toilet_training_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."trade_departments" ADD CONSTRAINT "trade_departments_hod_id_fkey" FOREIGN KEY ("hod_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."trade_departments" ADD CONSTRAINT "trade_departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcript_requests" ADD CONSTRAINT "transcript_requests_processed_by_fkey" FOREIGN KEY ("processed_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcript_requests" ADD CONSTRAINT "transcript_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcript_requests" ADD CONSTRAINT "transcript_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcript_requests" ADD CONSTRAINT "transcript_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcripts" ADD CONSTRAINT "transcripts_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcripts" ADD CONSTRAINT "transcripts_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "public"."student_program_enrollments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transcripts" ADD CONSTRAINT "transcripts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."translations" ADD CONSTRAINT "translations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_assignments" ADD CONSTRAINT "transport_assignments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_assignments" ADD CONSTRAINT "transport_assignments_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_assignments" ADD CONSTRAINT "transport_assignments_stop_id_fkey" FOREIGN KEY ("stop_id") REFERENCES "public"."route_stops"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_assignments" ADD CONSTRAINT "transport_assignments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_assignments" ADD CONSTRAINT "transport_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_drivers" ADD CONSTRAINT "transport_drivers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_drivers" ADD CONSTRAINT "transport_drivers_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_drivers" ADD CONSTRAINT "transport_drivers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_routes" ADD CONSTRAINT "transport_routes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_routes" ADD CONSTRAINT "transport_routes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_stops" ADD CONSTRAINT "transport_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_trips" ADD CONSTRAINT "transport_trips_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "public"."transport_drivers"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_trips" ADD CONSTRAINT "transport_trips_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_trips" ADD CONSTRAINT "transport_trips_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_trips" ADD CONSTRAINT "transport_trips_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "public"."transport_vehicles"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_vehicles" ADD CONSTRAINT "transport_vehicles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."transport_vehicles" ADD CONSTRAINT "transport_vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_applications" ADD CONSTRAINT "university_applications_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_applications" ADD CONSTRAINT "university_applications_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_applications" ADD CONSTRAINT "university_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_courses" ADD CONSTRAINT "university_courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."academic_departments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_courses" ADD CONSTRAINT "university_courses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_hostels" ADD CONSTRAINT "university_hostels_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_hostels" ADD CONSTRAINT "university_hostels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."university_hostels" ADD CONSTRAINT "university_hostels_warden_id_fkey" FOREIGN KEY ("warden_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."usage_snapshots_daily" ADD CONSTRAINT "usage_snapshots_daily_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_2fa" ADD CONSTRAINT "user_2fa_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_accessibility_preferences" ADD CONSTRAINT "user_accessibility_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_identity" ADD CONSTRAINT "user_identity_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_identity" ADD CONSTRAINT "user_identity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_invitations" ADD CONSTRAINT "user_invitations_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_invitations" ADD CONSTRAINT "user_invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_invitations_v2" ADD CONSTRAINT "user_invitations_v2_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_invitations_v2" ADD CONSTRAINT "user_invitations_v2_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_invitations_v2" ADD CONSTRAINT "user_invitations_v2_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_locale_preferences" ADD CONSTRAINT "user_locale_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_mfa" ADD CONSTRAINT "user_mfa_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_mfa_settings" ADD CONSTRAINT "user_mfa_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_new_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_new_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_new_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_security_settings" ADD CONSTRAINT "user_security_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_security_settings" ADD CONSTRAINT "user_security_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_sessions" ADD CONSTRAINT "user_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."visitor_logs" ADD CONSTRAINT "visitor_logs_escorted_by_fkey" FOREIGN KEY ("escorted_by") REFERENCES "public"."staff"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."visitor_logs" ADD CONSTRAINT "visitor_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_endpoint_id_fkey" FOREIGN KEY ("endpoint_id") REFERENCES "public"."webhook_endpoints"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."webhook_endpoints" ADD CONSTRAINT "webhook_endpoints_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."whatsapp_settings" ADD CONSTRAINT "whatsapp_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."workflow_executions" ADD CONSTRAINT "workflow_executions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."workflow_executions" ADD CONSTRAINT "workflow_executions_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "public"."automation_workflows"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."workshop_equipment" ADD CONSTRAINT "workshop_equipment_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."workshop_equipment" ADD CONSTRAINT "workshop_equipment_trade_department_id_fkey" FOREIGN KEY ("trade_department_id") REFERENCES "public"."trade_departments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."backup_codes" ADD CONSTRAINT "backup_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."trusted_devices" ADD CONSTRAINT "trusted_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."login_attempts" ADD CONSTRAINT "login_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."ip_whitelist" ADD CONSTRAINT "ip_whitelist_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_events" ADD CONSTRAINT "security_audit_events_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_events" ADD CONSTRAINT "security_audit_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."security_audit_events" ADD CONSTRAINT "security_audit_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

┌─────────────────────────────────────────────────────────┐
│  Update available 6.9.0 -> 7.6.0                        │
│                                                         │
│  This is a major update - please follow the guide at    │
│  https://pris.ly/d/major-version-upgrade                │
│                                                         │
│  Run the following to update                            │
│    npm i --save-dev prisma@latest                       │
│    npm i @prisma/client@latest                          │
└─────────────────────────────────────────────────────────┘
