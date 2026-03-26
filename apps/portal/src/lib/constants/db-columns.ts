/**
 * Database Column Definitions
 *
 * Explicit column lists for all major tables to avoid SELECT * queries.
 * Improves performance and security by only selecting needed columns.
 */

// Core Tables
export const PROFILE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'email', 'username', 'full_name',
  'phone', 'avatar_url', 'role', 'is_active', 'must_change_password',
  'mfa_enabled', 'last_sign_in_at', 'created_at', 'updated_at'
] as const;

export const SCHOOL_COLUMNS = [
  'id', 'tenant_id', 'name', 'code', 'address', 'phone', 'email',
  'logo_url', 'is_active', 'subscription_tier', 'created_at', 'updated_at'
] as const;

export const TENANT_COLUMNS = [
  'id', 'name', 'slug', 'subscription_plan', 'subscription_status',
  'trial_ends_at', 'is_active', 'created_at', 'updated_at'
] as const;

// Student Management
export const STUDENT_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'admission_number', 'first_name',
  'middle_name', 'last_name', 'email', 'phone', 'date_of_birth',
  'gender', 'class_id', 'section_id', 'status', 'enrollment_date',
  'guardian_email', 'guardian_phone', 'photo_url', 'created_at', 'updated_at'
] as const;

export const CLASS_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'name', 'code', 'level',
  'capacity', 'academic_year_id', 'program_id', 'created_at', 'updated_at'
] as const;

export const SECTION_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'class_id', 'name', 'code',
  'capacity', 'teacher_id', 'room_number', 'created_at', 'updated_at'
] as const;

// Staff Management
export const STAFF_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'staff_number', 'first_name',
  'middle_name', 'last_name', 'email', 'phone', 'date_of_birth',
  'gender', 'department_id', 'position', 'employment_type',
  'hire_date', 'status', 'photo_url', 'created_at', 'updated_at'
] as const;

export const DEPARTMENT_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'name', 'code', 'description',
  'hod_id', 'is_active', 'created_at', 'updated_at'
] as const;

// Academic
export const COURSE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'code', 'name', 'description',
  'department_id', 'level', 'credits', 'is_active', 'created_at', 'updated_at'
] as const;

export const ASSESSMENT_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'course_id', 'name', 'type',
  'total_marks', 'weight', 'due_date', 'academic_year_id', 'term_id',
  'status', 'created_by', 'created_at', 'updated_at'
] as const;

export const GRADE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'assessment_id', 'student_id',
  'marks_obtained', 'grade', 'remarks', 'status', 'entered_by',
  'verified_by_hod', 'verified_by_exam_officer', 'released_by_principal',
  'created_at', 'updated_at'
] as const;

export const MEAN_SCORE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'student_id', 'academic_year_id',
  'term_id', 'total_marks', 'total_subjects', 'mean_score',
  'grade', 'rank_in_class', 'rank_in_stream', 'created_at', 'updated_at'
] as const;

// Attendance
export const ATTENDANCE_SESSION_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'class_id', 'section_id',
  'course_id', 'session_date', 'session_time', 'teacher_id',
  'status', 'created_at', 'updated_at'
] as const;

export const ATTENDANCE_RECORD_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'session_id', 'student_id',
  'status', 'marked_at', 'marked_by', 'notes', 'created_at', 'updated_at'
] as const;

// Financial
export const INVOICE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'student_id', 'invoice_number',
  'invoice_date', 'due_date', 'total_amount', 'paid_amount',
  'balance', 'status', 'academic_year_id', 'term_id',
  'created_at', 'updated_at'
] as const;

export const INVOICE_ITEM_COLUMNS = [
  'id', 'tenant_id', 'invoice_id', 'fee_type_id', 'description',
  'quantity', 'unit_price', 'amount', 'created_at', 'updated_at'
] as const;

export const PAYMENT_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'invoice_id', 'student_id',
  'amount', 'payment_method', 'payment_date', 'reference_number',
  'receipt_number', 'status', 'processed_by', 'metadata',
  'created_at', 'updated_at'
] as const;

export const FEE_PROFILE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'name', 'description',
  'academic_year_id', 'is_active', 'created_at', 'updated_at'
] as const;

export const FEE_ITEM_COLUMNS = [
  'id', 'tenant_id', 'fee_profile_id', 'fee_type_id', 'name',
  'amount', 'is_optional', 'due_date', 'created_at', 'updated_at'
] as const;

// Communication
export const MESSAGE_COLUMNS = [
  'id', 'tenant_id', 'school_id', 'sender_id', 'subject',
  'message', 'message_type', 'channel', 'recipients_count',
  'sent_count', 'failed_count', 'status', 'scheduled_at',
  'sent_at', 'created_at', 'updated_at'
] as const;

export const MESSAGE_RECIPIENT_COLUMNS = [
  'id', 'tenant_id', 'message_id', 'recipient_id', 'recipient_type',
  'recipient_email', 'recipient_phone', 'status', 'sent_at',
  'delivered_at', 'read_at', 'error_message', 'created_at', 'updated_at'
] as const;

// RBAC
export const USER_ROLE_COLUMNS = [
  'id', 'user_id', 'role', 'tenant_id', 'school_id',
  'department_id', 'is_hod', 'granted_by', 'granted_at',
  'expires_at', 'created_at', 'updated_at'
] as const;

export const ROLE_HIERARCHY_COLUMNS = [
  'role', 'role_level', 'display_name', 'description',
  'created_at', 'updated_at'
] as const;

// Entitlements
export const PLAN_TEMPLATE_COLUMNS = [
  'id', 'name', 'slug', 'tier', 'price_monthly', 'price_yearly',
  'features', 'limits', 'is_active', 'sort_order',
  'created_at', 'updated_at'
] as const;

export const TENANT_SUBSCRIPTION_COLUMNS = [
  'id', 'tenant_id', 'plan_template_id', 'status', 'billing_cycle',
  'price', 'start_date', 'end_date', 'trial_end_date',
  'auto_renew', 'created_at', 'updated_at'
] as const;

export const ENTITLEMENT_COLUMNS = [
  'id', 'tenant_id', 'feature_key', 'is_enabled', 'quota_limit',
  'quota_used', 'reset_frequency', 'last_reset_at',
  'created_at', 'updated_at'
] as const;

export const USAGE_COUNTER_COLUMNS = [
  'id', 'tenant_id', 'counter_type', 'counter_value',
  'period_start', 'period_end', 'metadata',
  'created_at', 'updated_at'
] as const;

// Integration Settings
export const MPESA_SETTINGS_COLUMNS = [
  'id', 'tenant_id', 'consumer_key', 'consumer_secret',
  'shortcode', 'passkey', 'callback_url', 'environment',
  'is_enabled', 'created_at', 'updated_at'
] as const;

export const STRIPE_SETTINGS_COLUMNS = [
  'id', 'tenant_id', 'publishable_key', 'secret_key',
  'webhook_secret', 'environment', 'is_enabled',
  'created_at', 'updated_at'
] as const;

export const SMS_SETTINGS_COLUMNS = [
  'id', 'tenant_id', 'provider', 'api_key', 'sender_id',
  'is_enabled', 'created_at', 'updated_at'
] as const;

export const WHATSAPP_SETTINGS_COLUMNS = [
  'id', 'tenant_id', 'business_account_id', 'phone_number_id',
  'access_token', 'is_enabled', 'created_at', 'updated_at'
] as const;

// Audit & Security
export const AUDIT_LOG_COLUMNS = [
  'id', 'tenant_id', 'user_id', 'action', 'entity_type',
  'entity_id', 'old_values', 'new_values', 'metadata',
  'ip_address', 'user_agent', 'created_at'
] as const;

export const SECURITY_AUDIT_COLUMNS = [
  'id', 'tenant_id', 'user_id', 'event_type', 'severity',
  'ip_address', 'user_agent', 'metadata', 'created_at'
] as const;

// Helper function to join columns for select queries
export function getColumns<T extends readonly string[]>(columns: T): string {
  return columns.join(',');
}

// Helper function to get all columns as a typed array
export function getAllColumns<T extends readonly string[]>(columns: T): readonly string[] {
  return columns;
}

