-- AlterTable
ALTER TABLE "public"."alumni_employment" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."alumni_event_registrations" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."analytics_monthly_metrics" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."asset_maintenance" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."asset_transfers" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."equipment_usage_log" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."forum_replies" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."forum_topics" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."message_recipients" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."notification_preferences" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."organization_billing_contacts" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."partner_contacts" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."quiz_attempts" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."quiz_questions" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."research_members" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."student_scholarships" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."system_notifications" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."thesis_examiners" ADD COLUMN     "tenant_id" UUID;

-- AlterTable
ALTER TABLE "public"."login_attempts" ADD COLUMN     "tenant_id" UUID;

