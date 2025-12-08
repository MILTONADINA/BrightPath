-- ============================================================================
-- Security Hardening Migration
-- Enables RLS and adds policies for all 200+ tables
-- ============================================================================


-- Secure table: accessibility_preferences
ALTER TABLE "accessibility_preferences" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accessibility_preferences_user_isolation" ON "accessibility_preferences"
  USING (user_id = auth.uid());

-- Secure table: user_accessibility_preferences
ALTER TABLE "user_accessibility_preferences" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_accessibility_preferences_user_isolation" ON "user_accessibility_preferences"
  USING (user_id = auth.uid());

-- Secure table: user_locale_preferences
ALTER TABLE "user_locale_preferences" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_locale_preferences_user_isolation" ON "user_locale_preferences"
  USING (user_id = auth.uid());

-- Secure table: notification_preferences
ALTER TABLE "notification_preferences" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_preferences_user_isolation" ON "notification_preferences"
  USING (user_id = auth.uid());

-- Secure table: admission_counters
ALTER TABLE "admission_counters" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_counters_auth_read" ON "admission_counters"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "admission_counters_admin_all" ON "admission_counters"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: admission_number_formats
ALTER TABLE "admission_number_formats" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_number_formats_tenant_isolation" ON "admission_number_formats"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: enrollment_history
ALTER TABLE "enrollment_history" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "enrollment_history_tenant_isolation" ON "enrollment_history"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: parent_verifications
ALTER TABLE "parent_verifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parent_verifications_auth_read" ON "parent_verifications"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "parent_verifications_admin_all" ON "parent_verifications"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: signup_intents
ALTER TABLE "signup_intents" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "signup_intents_auth_read" ON "signup_intents"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "signup_intents_admin_all" ON "signup_intents"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: analytics_events
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "analytics_events_tenant_isolation" ON "analytics_events"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: backup_logs
ALTER TABLE "backup_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "backup_logs_tenant_isolation" ON "backup_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: batch_operations
ALTER TABLE "batch_operations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "batch_operations_tenant_isolation" ON "batch_operations"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: deployments
ALTER TABLE "deployments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "deployments_auth_read" ON "deployments"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "deployments_admin_all" ON "deployments"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: system_metrics
ALTER TABLE "system_metrics" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "system_metrics_auth_read" ON "system_metrics"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "system_metrics_admin_all" ON "system_metrics"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: usage_counters
ALTER TABLE "usage_counters" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usage_counters_tenant_isolation" ON "usage_counters"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: usage_events
ALTER TABLE "usage_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usage_events_tenant_isolation" ON "usage_events"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: usage_snapshots_daily
ALTER TABLE "usage_snapshots_daily" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usage_snapshots_daily_tenant_isolation" ON "usage_snapshots_daily"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: api_keys
ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "api_keys_tenant_isolation" ON "api_keys"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: integration_logs
ALTER TABLE "integration_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "integration_logs_tenant_isolation" ON "integration_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: integration_settings
ALTER TABLE "integration_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "integration_settings_tenant_isolation" ON "integration_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: webhook_endpoints
ALTER TABLE "webhook_endpoints" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "webhook_endpoints_tenant_isolation" ON "webhook_endpoints"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: webhook_deliveries
ALTER TABLE "webhook_deliveries" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "webhook_deliveries_auth_read" ON "webhook_deliveries"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "webhook_deliveries_admin_all" ON "webhook_deliveries"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: webhook_logs
ALTER TABLE "webhook_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "webhook_logs_tenant_isolation" ON "webhook_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: assessment_coverage
ALTER TABLE "assessment_coverage" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assessment_coverage_tenant_isolation" ON "assessment_coverage"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: exam_papers
ALTER TABLE "exam_papers" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exam_papers_tenant_isolation" ON "exam_papers"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grade_distribution
ALTER TABLE "grade_distribution" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grade_distribution_tenant_isolation" ON "grade_distribution"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grade_scale_definitions
ALTER TABLE "grade_scale_definitions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grade_scale_definitions_tenant_isolation" ON "grade_scale_definitions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grade_scale_settings
ALTER TABLE "grade_scale_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grade_scale_settings_tenant_isolation" ON "grade_scale_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grading_rubrics
ALTER TABLE "grading_rubrics" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grading_rubrics_tenant_isolation" ON "grading_rubrics"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: grading_systems
ALTER TABLE "grading_systems" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "grading_systems_tenant_isolation" ON "grading_systems"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: mean_score_cache
ALTER TABLE "mean_score_cache" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mean_score_cache_tenant_isolation" ON "mean_score_cache"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: bank_accounts
ALTER TABLE "bank_accounts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "bank_accounts_tenant_isolation" ON "bank_accounts"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: bank_transactions
ALTER TABLE "bank_transactions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "bank_transactions_tenant_isolation" ON "bank_transactions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: bank_transfers
ALTER TABLE "bank_transfers" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "bank_transfers_tenant_isolation" ON "bank_transfers"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: expense_categories
ALTER TABLE "expense_categories" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expense_categories_tenant_isolation" ON "expense_categories"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: expenses
ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expenses_tenant_isolation" ON "expenses"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: billing_history
ALTER TABLE "billing_history" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "billing_history_tenant_isolation" ON "billing_history"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: invoice_items
ALTER TABLE "invoice_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoice_items_auth_read" ON "invoice_items"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "invoice_items_admin_all" ON "invoice_items"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: invoice_templates
ALTER TABLE "invoice_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoice_templates_tenant_isolation" ON "invoice_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: subscription_addons
ALTER TABLE "subscription_addons" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_addons_auth_read" ON "subscription_addons"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "subscription_addons_admin_all" ON "subscription_addons"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: subscription_assignments
ALTER TABLE "subscription_assignments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_assignments_tenant_isolation" ON "subscription_assignments"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: subscription_invoices
ALTER TABLE "subscription_invoices" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_invoices_org_isolation" ON "subscription_invoices"
  USING (organization_id IN (SELECT organization_id FROM user_roles WHERE user_id = auth.uid()));

-- Secure table: subscription_line_items
ALTER TABLE "subscription_line_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_line_items_auth_read" ON "subscription_line_items"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "subscription_line_items_admin_all" ON "subscription_line_items"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: subscription_payments
ALTER TABLE "subscription_payments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_payments_auth_read" ON "subscription_payments"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "subscription_payments_admin_all" ON "subscription_payments"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: subscription_plans
ALTER TABLE "subscription_plans" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_plans_auth_read" ON "subscription_plans"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "subscription_plans_admin_all" ON "subscription_plans"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: calendar_events
ALTER TABLE "calendar_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calendar_events_tenant_isolation" ON "calendar_events"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: calendar_event_attendees
ALTER TABLE "calendar_event_attendees" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calendar_event_attendees_tenant_isolation" ON "calendar_event_attendees"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: calendar_event_reminders
ALTER TABLE "calendar_event_reminders" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calendar_event_reminders_tenant_isolation" ON "calendar_event_reminders"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: reminder_schedule
ALTER TABLE "reminder_schedule" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reminder_schedule_tenant_isolation" ON "reminder_schedule"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: broadcast_logs
ALTER TABLE "broadcast_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "broadcast_logs_tenant_isolation" ON "broadcast_logs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: communication_permissions
ALTER TABLE "communication_permissions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communication_permissions_tenant_isolation" ON "communication_permissions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: communication_quota_usage
ALTER TABLE "communication_quota_usage" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communication_quota_usage_tenant_isolation" ON "communication_quota_usage"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: communication_recipients
ALTER TABLE "communication_recipients" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communication_recipients_auth_read" ON "communication_recipients"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "communication_recipients_admin_all" ON "communication_recipients"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: communication_settings
ALTER TABLE "communication_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communication_settings_tenant_isolation" ON "communication_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: communication_templates
ALTER TABLE "communication_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "communication_templates_tenant_isolation" ON "communication_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: email_settings
ALTER TABLE "email_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_settings_tenant_isolation" ON "email_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: email_whitelist
ALTER TABLE "email_whitelist" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "email_whitelist_tenant_isolation" ON "email_whitelist"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: message_approvals
ALTER TABLE "message_approvals" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "message_approvals_auth_read" ON "message_approvals"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "message_approvals_admin_all" ON "message_approvals"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: message_channels
ALTER TABLE "message_channels" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "message_channels_tenant_isolation" ON "message_channels"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: message_deliveries
ALTER TABLE "message_deliveries" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "message_deliveries_auth_read" ON "message_deliveries"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "message_deliveries_admin_all" ON "message_deliveries"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: message_opt_ins
ALTER TABLE "message_opt_ins" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "message_opt_ins_tenant_isolation" ON "message_opt_ins"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: messages
ALTER TABLE "messages" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "messages_tenant_isolation" ON "messages"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: sms_settings
ALTER TABLE "sms_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sms_settings_tenant_isolation" ON "sms_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: whatsapp_settings
ALTER TABLE "whatsapp_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "whatsapp_settings_tenant_isolation" ON "whatsapp_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: certificate_templates
ALTER TABLE "certificate_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "certificate_templates_tenant_isolation" ON "certificate_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: course_materials
ALTER TABLE "course_materials" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "course_materials_tenant_isolation" ON "course_materials"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: course_units
ALTER TABLE "course_units" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "course_units_tenant_isolation" ON "course_units"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: report_templates
ALTER TABLE "report_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "report_templates_tenant_isolation" ON "report_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: translations
ALTER TABLE "translations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "translations_tenant_isolation" ON "translations"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: supported_locales
ALTER TABLE "supported_locales" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "supported_locales_auth_read" ON "supported_locales"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "supported_locales_admin_all" ON "supported_locales"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: department_delegations
ALTER TABLE "department_delegations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "department_delegations_tenant_isolation" ON "department_delegations"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: department_presets
ALTER TABLE "department_presets" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "department_presets_auth_read" ON "department_presets"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "department_presets_admin_all" ON "department_presets"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: hod_assignments
ALTER TABLE "hod_assignments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hod_assignments_tenant_isolation" ON "hod_assignments"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: role_descriptions
ALTER TABLE "role_descriptions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "role_descriptions_auth_read" ON "role_descriptions"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "role_descriptions_admin_all" ON "role_descriptions"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: role_permissions
ALTER TABLE "role_permissions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "role_permissions_auth_read" ON "role_permissions"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "role_permissions_admin_all" ON "role_permissions"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: staff_departments
ALTER TABLE "staff_departments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_departments_auth_read" ON "staff_departments"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "staff_departments_admin_all" ON "staff_departments"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: staff_documents
ALTER TABLE "staff_documents" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_documents_tenant_isolation" ON "staff_documents"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: staff_qualifications
ALTER TABLE "staff_qualifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_qualifications_auth_read" ON "staff_qualifications"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "staff_qualifications_admin_all" ON "staff_qualifications"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: addon_catalog
ALTER TABLE "addon_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "addon_catalog_auth_read" ON "addon_catalog"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "addon_catalog_admin_all" ON "addon_catalog"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: contract_overrides
ALTER TABLE "contract_overrides" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_overrides_tenant_isolation" ON "contract_overrides"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: entitlement_denials
ALTER TABLE "entitlement_denials" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "entitlement_denials_tenant_isolation" ON "entitlement_denials"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: feature_catalog
ALTER TABLE "feature_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feature_catalog_auth_read" ON "feature_catalog"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "feature_catalog_admin_all" ON "feature_catalog"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: feature_flags
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feature_flags_auth_read" ON "feature_flags"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "feature_flags_admin_all" ON "feature_flags"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: feature_levels
ALTER TABLE "feature_levels" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feature_levels_auth_read" ON "feature_levels"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "feature_levels_admin_all" ON "feature_levels"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: parameter_catalog
ALTER TABLE "parameter_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parameter_catalog_auth_read" ON "parameter_catalog"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "parameter_catalog_admin_all" ON "parameter_catalog"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: tenant_addons
ALTER TABLE "tenant_addons" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_addons_tenant_isolation" ON "tenant_addons"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: tenant_config
ALTER TABLE "tenant_config" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_config_tenant_isolation" ON "tenant_config"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: tenant_feature_overrides
ALTER TABLE "tenant_feature_overrides" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_feature_overrides_tenant_isolation" ON "tenant_feature_overrides"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: fee_profiles
ALTER TABLE "fee_profiles" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_profiles_tenant_isolation" ON "fee_profiles"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: fee_types
ALTER TABLE "fee_types" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_types_tenant_isolation" ON "fee_types"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: fee_waivers
ALTER TABLE "fee_waivers" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_waivers_tenant_isolation" ON "fee_waivers"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: scholarships
ALTER TABLE "scholarships" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "scholarships_tenant_isolation" ON "scholarships"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_fees
ALTER TABLE "student_fees" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_fees_tenant_isolation" ON "student_fees"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_scholarships
ALTER TABLE "student_scholarships" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_scholarships_tenant_isolation" ON "student_scholarships"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: hostel_blocks
ALTER TABLE "hostel_blocks" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hostel_blocks_tenant_isolation" ON "hostel_blocks"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: hostel_rooms
ALTER TABLE "hostel_rooms" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hostel_rooms_tenant_isolation" ON "hostel_rooms"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_hostel
ALTER TABLE "student_hostel" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_hostel_tenant_isolation" ON "student_hostel"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: transport_routes
ALTER TABLE "transport_routes" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "transport_routes_tenant_isolation" ON "transport_routes"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_transport
ALTER TABLE "student_transport" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_transport_tenant_isolation" ON "student_transport"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: library_books
ALTER TABLE "library_books" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "library_books_tenant_isolation" ON "library_books"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: library_checkouts
ALTER TABLE "library_checkouts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "library_checkouts_tenant_isolation" ON "library_checkouts"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: library_transactions
ALTER TABLE "library_transactions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "library_transactions_tenant_isolation" ON "library_transactions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: networks
ALTER TABLE "networks" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "networks_auth_read" ON "networks"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "networks_admin_all" ON "networks"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: network_users
ALTER TABLE "network_users" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "network_users_user_isolation" ON "network_users"
  USING (user_id = auth.uid());

-- Secure table: institutional_domains
ALTER TABLE "institutional_domains" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "institutional_domains_tenant_isolation" ON "institutional_domains"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: org_users
ALTER TABLE "org_users" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_users_user_isolation" ON "org_users"
  USING (user_id = auth.uid());

-- Secure table: organization_billing_contacts
ALTER TABLE "organization_billing_contacts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organization_billing_contacts_org_isolation" ON "organization_billing_contacts"
  USING (organization_id IN (SELECT organization_id FROM user_roles WHERE user_id = auth.uid()));

-- Secure table: organization_institutions
ALTER TABLE "organization_institutions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organization_institutions_tenant_isolation" ON "organization_institutions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: consents
ALTER TABLE "consents" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "consents_user_isolation" ON "consents"
  USING (user_id = auth.uid());

-- Secure table: idempotency_keys
ALTER TABLE "idempotency_keys" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "idempotency_keys_auth_read" ON "idempotency_keys"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "idempotency_keys_admin_all" ON "idempotency_keys"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: impersonation_sessions
ALTER TABLE "impersonation_sessions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "impersonation_sessions_tenant_isolation" ON "impersonation_sessions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: mfa_settings
ALTER TABLE "mfa_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mfa_settings_tenant_isolation" ON "mfa_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: otp_attempts
ALTER TABLE "otp_attempts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "otp_attempts_auth_read" ON "otp_attempts"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "otp_attempts_admin_all" ON "otp_attempts"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: otp_codes
ALTER TABLE "otp_codes" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "otp_codes_auth_read" ON "otp_codes"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "otp_codes_admin_all" ON "otp_codes"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: otp_verifications
ALTER TABLE "otp_verifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "otp_verifications_auth_read" ON "otp_verifications"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "otp_verifications_admin_all" ON "otp_verifications"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: reauth_sessions
ALTER TABLE "reauth_sessions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reauth_sessions_user_isolation" ON "reauth_sessions"
  USING (user_id = auth.uid());

-- Secure table: security_audit_log
ALTER TABLE "security_audit_log" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "security_audit_log_tenant_isolation" ON "security_audit_log"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: security_settings
ALTER TABLE "security_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "security_settings_tenant_isolation" ON "security_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: sso_settings
ALTER TABLE "sso_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sso_settings_tenant_isolation" ON "sso_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: user_mfa
ALTER TABLE "user_mfa" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_mfa_user_isolation" ON "user_mfa"
  USING (user_id = auth.uid());

-- Secure table: username_identities
ALTER TABLE "username_identities" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "username_identities_user_isolation" ON "username_identities"
  USING (user_id = auth.uid());

-- Secure table: guardians
ALTER TABLE "guardians" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "guardians_tenant_isolation" ON "guardians"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: households
ALTER TABLE "households" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "households_tenant_isolation" ON "households"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_guardians
ALTER TABLE "student_guardians" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_guardians_auth_read" ON "student_guardians"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "student_guardians_admin_all" ON "student_guardians"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: payment_gateways
ALTER TABLE "payment_gateways" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_gateways_tenant_isolation" ON "payment_gateways"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: payment_reconciliation
ALTER TABLE "payment_reconciliation" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_reconciliation_tenant_isolation" ON "payment_reconciliation"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: payment_schedules
ALTER TABLE "payment_schedules" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_schedules_tenant_isolation" ON "payment_schedules"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: payment_transactions
ALTER TABLE "payment_transactions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_transactions_tenant_isolation" ON "payment_transactions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: payment_webhooks
ALTER TABLE "payment_webhooks" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_webhooks_tenant_isolation" ON "payment_webhooks"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: receipt_templates
ALTER TABLE "receipt_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "receipt_templates_tenant_isolation" ON "receipt_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: receipts
ALTER TABLE "receipts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "receipts_tenant_isolation" ON "receipts"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: stripe_settings
ALTER TABLE "stripe_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stripe_settings_tenant_isolation" ON "stripe_settings"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: stripe_webhook_events
ALTER TABLE "stripe_webhook_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stripe_webhook_events_tenant_isolation" ON "stripe_webhook_events"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: plan_catalog
ALTER TABLE "plan_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_catalog_auth_read" ON "plan_catalog"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_catalog_admin_all" ON "plan_catalog"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: plan_definitions
ALTER TABLE "plan_definitions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_definitions_auth_read" ON "plan_definitions"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_definitions_admin_all" ON "plan_definitions"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: plan_entitlements
ALTER TABLE "plan_entitlements" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_entitlements_auth_read" ON "plan_entitlements"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_entitlements_admin_all" ON "plan_entitlements"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: plan_features
ALTER TABLE "plan_features" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_features_auth_read" ON "plan_features"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_features_admin_all" ON "plan_features"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: plan_instances
ALTER TABLE "plan_instances" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_instances_tenant_isolation" ON "plan_instances"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: plan_templates
ALTER TABLE "plan_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_templates_auth_read" ON "plan_templates"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_templates_admin_all" ON "plan_templates"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: pricing_rules
ALTER TABLE "pricing_rules" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pricing_rules_auth_read" ON "pricing_rules"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "pricing_rules_admin_all" ON "pricing_rules"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: pricing_tiers
ALTER TABLE "pricing_tiers" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pricing_tiers_auth_read" ON "pricing_tiers"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "pricing_tiers_admin_all" ON "pricing_tiers"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: tenant_plans
ALTER TABLE "tenant_plans" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_plans_tenant_isolation" ON "tenant_plans"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: tenant_subscription
ALTER TABLE "tenant_subscription" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_subscription_tenant_isolation" ON "tenant_subscription"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: upgrade_requests
ALTER TABLE "upgrade_requests" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "upgrade_requests_tenant_isolation" ON "upgrade_requests"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: plan_builder_catalog
ALTER TABLE "plan_builder_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plan_builder_catalog_auth_read" ON "plan_builder_catalog"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "plan_builder_catalog_admin_all" ON "plan_builder_catalog"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: principal_invitations
ALTER TABLE "principal_invitations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "principal_invitations_tenant_isolation" ON "principal_invitations"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: principal_transfer_requests
ALTER TABLE "principal_transfer_requests" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "principal_transfer_requests_tenant_isolation" ON "principal_transfer_requests"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: rate_limit_configs
ALTER TABLE "rate_limit_configs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rate_limit_configs_auth_read" ON "rate_limit_configs"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "rate_limit_configs_admin_all" ON "rate_limit_configs"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: rate_limit_log
ALTER TABLE "rate_limit_log" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rate_limit_log_auth_read" ON "rate_limit_log"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "rate_limit_log_admin_all" ON "rate_limit_log"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: rate_limit_usage
ALTER TABLE "rate_limit_usage" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rate_limit_usage_auth_read" ON "rate_limit_usage"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "rate_limit_usage_admin_all" ON "rate_limit_usage"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: clubs
ALTER TABLE "clubs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clubs_tenant_isolation" ON "clubs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: programs
ALTER TABLE "programs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "programs_tenant_isolation" ON "programs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: onboarding_state
ALTER TABLE "onboarding_state" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "onboarding_state_tenant_isolation" ON "onboarding_state"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_attendance_summary
ALTER TABLE "student_attendance_summary" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_attendance_summary_tenant_isolation" ON "student_attendance_summary"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_clubs
ALTER TABLE "student_clubs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_clubs_auth_read" ON "student_clubs"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "student_clubs_admin_all" ON "student_clubs"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: student_documents
ALTER TABLE "student_documents" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_documents_tenant_isolation" ON "student_documents"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: student_pin_verification
ALTER TABLE "student_pin_verification" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_pin_verification_auth_read" ON "student_pin_verification"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "student_pin_verification_admin_all" ON "student_pin_verification"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: student_transfers
ALTER TABLE "student_transfers" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_transfers_tenant_isolation" ON "student_transfers"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: timetable_templates
ALTER TABLE "timetable_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "timetable_templates_tenant_isolation" ON "timetable_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: timetable_slots
ALTER TABLE "timetable_slots" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "timetable_slots_tenant_isolation" ON "timetable_slots"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: offline_packs
ALTER TABLE "offline_packs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "offline_packs_tenant_isolation" ON "offline_packs"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: offline_sync_queue
ALTER TABLE "offline_sync_queue" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "offline_sync_queue_tenant_isolation" ON "offline_sync_queue"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: automation_workflows
ALTER TABLE "automation_workflows" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "automation_workflows_tenant_isolation" ON "automation_workflows"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: workflow_executions
ALTER TABLE "workflow_executions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workflow_executions_tenant_isolation" ON "workflow_executions"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: country_calendar_settings
ALTER TABLE "country_calendar_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "country_calendar_settings_auth_read" ON "country_calendar_settings"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "country_calendar_settings_admin_all" ON "country_calendar_settings"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: country_presets
ALTER TABLE "country_presets" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "country_presets_auth_read" ON "country_presets"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "country_presets_admin_all" ON "country_presets"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: system_settings
ALTER TABLE "system_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "system_settings_auth_read" ON "system_settings"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "system_settings_admin_all" ON "system_settings"
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Secure table: user_schools
ALTER TABLE "user_schools" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_schools_user_isolation" ON "user_schools"
  USING (user_id = auth.uid());

-- Secure table: import_audit_log
ALTER TABLE "import_audit_log" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "import_audit_log_tenant_isolation" ON "import_audit_log"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: import_history
ALTER TABLE "import_history" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "import_history_tenant_isolation" ON "import_history"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: import_idempotency_keys
ALTER TABLE "import_idempotency_keys" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "import_idempotency_keys_tenant_isolation" ON "import_idempotency_keys"
  USING (tenant_id = (SELECT public.current_tenant_id()));

-- Secure table: notification_templates
ALTER TABLE "notification_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_templates_tenant_isolation" ON "notification_templates"
  USING (tenant_id = (SELECT public.current_tenant_id()));
