-- Fix remaining function search paths for SECURITY DEFINER functions
-- Complete fix for WARN 0011_function_search_path_mutable

-- Set explicit search_path for all remaining SECURITY DEFINER functions
ALTER FUNCTION public.archive_expired_invitations() SET search_path = '';
ALTER FUNCTION public.assign_hod(uuid, uuid, text) SET search_path = '';
ALTER FUNCTION public.can_send_message(uuid, app_role, boolean) SET search_path = '';
ALTER FUNCTION public.check_quota_available(uuid, text, integer) SET search_path = '';
ALTER FUNCTION public.cleanup_old_audit_logs() SET search_path = '';
ALTER FUNCTION public.compute_mean_scores(uuid) SET search_path = '';
ALTER FUNCTION public.create_invoice_with_items(uuid, uuid, date, text, jsonb) SET search_path = '';
ALTER FUNCTION public.create_staff_member_atomic(text, text, text, app_role, uuid, date) SET search_path = '';
ALTER FUNCTION public.create_staff_with_profile(text, text, text, uuid, date) SET search_path = '';
ALTER FUNCTION public.create_student_with_profile(text, text, text, date, text, text, date, text, text, text, text, text) SET search_path = '';
ALTER FUNCTION public.get_event_attendees(uuid) SET search_path = '';
ALTER FUNCTION public.get_overdue_invoices(integer) SET search_path = '';
ALTER FUNCTION public.get_staff_departments(uuid) SET search_path = '';
ALTER FUNCTION public.get_tenant_entitlements(uuid) SET search_path = '';
ALTER FUNCTION public.get_tenant_entitlements_v2(uuid) SET search_path = '';
ALTER FUNCTION public.get_user_tenant(uuid) SET search_path = '';
ALTER FUNCTION public.has_delegated_permission(uuid, uuid, delegation_permission) SET search_path = '';
ALTER FUNCTION public.has_role(uuid, app_role) SET search_path = '';
ALTER FUNCTION public.has_role_in_department(uuid, text, uuid) SET search_path = '';
ALTER FUNCTION public.initialize_communication_permissions(uuid) SET search_path = '';
ALTER FUNCTION public.initialize_tenant_for_signup(text, text, text, text, text, text) SET search_path = '';
ALTER FUNCTION public.is_email_whitelisted(text, text) SET search_path = '';
ALTER FUNCTION public.is_network_admin(uuid, uuid) SET search_path = '';
ALTER FUNCTION public.is_org_admin(uuid, uuid) SET search_path = '';
ALTER FUNCTION public.notify_hod_assignment(uuid, uuid, uuid, text, uuid, uuid, text) SET search_path = '';
ALTER FUNCTION public.record_payment_atomic(uuid, numeric, uuid) SET search_path = '';
ALTER FUNCTION public.trigger_initialize_communication_permissions() SET search_path = '';
ALTER FUNCTION public.username_exists(text) SET search_path = '';
ALTER FUNCTION public.validate_username(text) SET search_path = '';
ALTER FUNCTION public.verify_invitation_and_setup(text, text, text) SET search_path = '';
ALTER FUNCTION public.verify_student_pin(text, text, date) SET search_path = '';