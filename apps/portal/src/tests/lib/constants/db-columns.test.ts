import { describe, it, expect } from 'vitest';
import {
  PROFILE_COLUMNS,
  SCHOOL_COLUMNS,
  TENANT_COLUMNS,
  STUDENT_COLUMNS,
  CLASS_COLUMNS,
  SECTION_COLUMNS,
  STAFF_COLUMNS,
  DEPARTMENT_COLUMNS,
  COURSE_COLUMNS,
  ASSESSMENT_COLUMNS,
  GRADE_COLUMNS,
  MEAN_SCORE_COLUMNS,
  ATTENDANCE_SESSION_COLUMNS,
  ATTENDANCE_RECORD_COLUMNS,
  INVOICE_COLUMNS,
  INVOICE_ITEM_COLUMNS,
  PAYMENT_COLUMNS,
  FEE_PROFILE_COLUMNS,
  FEE_ITEM_COLUMNS,
  MESSAGE_COLUMNS,
  MESSAGE_RECIPIENT_COLUMNS,
  USER_ROLE_COLUMNS,
  ROLE_HIERARCHY_COLUMNS,
  PLAN_TEMPLATE_COLUMNS,
  TENANT_SUBSCRIPTION_COLUMNS,
  ENTITLEMENT_COLUMNS,
  USAGE_COUNTER_COLUMNS,
  MPESA_SETTINGS_COLUMNS,
  STRIPE_SETTINGS_COLUMNS,
  SMS_SETTINGS_COLUMNS,
  WHATSAPP_SETTINGS_COLUMNS,
  AUDIT_LOG_COLUMNS,
  SECURITY_AUDIT_COLUMNS,
  getColumns,
  getAllColumns,
} from '@/lib/constants/db-columns';

// Helper: every column list must satisfy these invariants
function assertColumnList(columns: readonly string[], tableLabel: string) {
  it(`${tableLabel} — is non-empty`, () => {
    expect(columns.length).toBeGreaterThan(0);
  });

  it(`${tableLabel} — all entries are non-empty strings`, () => {
    expect(columns.length).toBeGreaterThan(0);
    for (const col of columns) {
      expect(typeof col).toBe('string');
      expect(col.trim().length).toBeGreaterThan(0);
    }
  });

  it(`${tableLabel} — no duplicate columns`, () => {
    expect(new Set(columns).size).toBe(columns.length);
  });

  it(`${tableLabel} — contains "id"`, () => {
    expect(columns).toContain('id');
  });

  it(`${tableLabel} — contains "created_at"`, () => {
    expect(columns).toContain('created_at');
  });
}

// ------------------------------------------------------------------ core tables
describe('PROFILE_COLUMNS', () => {
  assertColumnList(PROFILE_COLUMNS, 'profiles');
  it('contains tenant_id, email, role, is_active', () => {
    expect(PROFILE_COLUMNS).toContain('tenant_id');
    expect(PROFILE_COLUMNS).toContain('email');
    expect(PROFILE_COLUMNS).toContain('role');
    expect(PROFILE_COLUMNS).toContain('is_active');
  });
});

describe('SCHOOL_COLUMNS', () => {
  assertColumnList(SCHOOL_COLUMNS, 'schools');
  it('contains tenant_id, name, subscription_tier', () => {
    expect(SCHOOL_COLUMNS).toContain('tenant_id');
    expect(SCHOOL_COLUMNS).toContain('name');
    expect(SCHOOL_COLUMNS).toContain('subscription_tier');
  });
});

describe('TENANT_COLUMNS', () => {
  assertColumnList(TENANT_COLUMNS, 'tenants');
  it('contains slug and subscription_plan', () => {
    expect(TENANT_COLUMNS).toContain('slug');
    expect(TENANT_COLUMNS).toContain('subscription_plan');
  });
});

describe('STUDENT_COLUMNS', () => {
  assertColumnList(STUDENT_COLUMNS, 'students');
  it('contains admission_number, class_id, guardian_email', () => {
    expect(STUDENT_COLUMNS).toContain('admission_number');
    expect(STUDENT_COLUMNS).toContain('class_id');
    expect(STUDENT_COLUMNS).toContain('guardian_email');
  });
});

describe('CLASS_COLUMNS', () => {
  assertColumnList(CLASS_COLUMNS, 'classes');
});

describe('SECTION_COLUMNS', () => {
  assertColumnList(SECTION_COLUMNS, 'sections');
  it('contains teacher_id', () => {
    expect(SECTION_COLUMNS).toContain('teacher_id');
  });
});

describe('STAFF_COLUMNS', () => {
  assertColumnList(STAFF_COLUMNS, 'staff');
  it('contains staff_number and department_id', () => {
    expect(STAFF_COLUMNS).toContain('staff_number');
    expect(STAFF_COLUMNS).toContain('department_id');
  });
});

describe('DEPARTMENT_COLUMNS', () => {
  assertColumnList(DEPARTMENT_COLUMNS, 'departments');
  it('contains hod_id', () => {
    expect(DEPARTMENT_COLUMNS).toContain('hod_id');
  });
});

// ------------------------------------------------------------------ academic
describe('COURSE_COLUMNS', () => {
  assertColumnList(COURSE_COLUMNS, 'courses');
  it('contains credits and department_id', () => {
    expect(COURSE_COLUMNS).toContain('credits');
    expect(COURSE_COLUMNS).toContain('department_id');
  });
});

describe('ASSESSMENT_COLUMNS', () => {
  assertColumnList(ASSESSMENT_COLUMNS, 'assessments');
  it('contains total_marks, weight, due_date', () => {
    expect(ASSESSMENT_COLUMNS).toContain('total_marks');
    expect(ASSESSMENT_COLUMNS).toContain('weight');
    expect(ASSESSMENT_COLUMNS).toContain('due_date');
  });
});

describe('GRADE_COLUMNS', () => {
  assertColumnList(GRADE_COLUMNS, 'grades');
  it('contains marks_obtained and verified_by_hod', () => {
    expect(GRADE_COLUMNS).toContain('marks_obtained');
    expect(GRADE_COLUMNS).toContain('verified_by_hod');
  });
});

describe('MEAN_SCORE_COLUMNS', () => {
  assertColumnList(MEAN_SCORE_COLUMNS, 'mean_scores');
  it('contains mean_score and rank_in_class', () => {
    expect(MEAN_SCORE_COLUMNS).toContain('mean_score');
    expect(MEAN_SCORE_COLUMNS).toContain('rank_in_class');
  });
});

// ------------------------------------------------------------------ attendance
describe('ATTENDANCE_SESSION_COLUMNS', () => {
  assertColumnList(ATTENDANCE_SESSION_COLUMNS, 'attendance_sessions');
  it('contains session_date and teacher_id', () => {
    expect(ATTENDANCE_SESSION_COLUMNS).toContain('session_date');
    expect(ATTENDANCE_SESSION_COLUMNS).toContain('teacher_id');
  });
});

describe('ATTENDANCE_RECORD_COLUMNS', () => {
  assertColumnList(ATTENDANCE_RECORD_COLUMNS, 'attendance_records');
  it('contains session_id, student_id, and status', () => {
    expect(ATTENDANCE_RECORD_COLUMNS).toContain('session_id');
    expect(ATTENDANCE_RECORD_COLUMNS).toContain('student_id');
    expect(ATTENDANCE_RECORD_COLUMNS).toContain('status');
  });
});

// ------------------------------------------------------------------ financial
describe('INVOICE_COLUMNS', () => {
  assertColumnList(INVOICE_COLUMNS, 'invoices');
  it('contains invoice_number, total_amount, paid_amount, balance', () => {
    expect(INVOICE_COLUMNS).toContain('invoice_number');
    expect(INVOICE_COLUMNS).toContain('total_amount');
    expect(INVOICE_COLUMNS).toContain('paid_amount');
    expect(INVOICE_COLUMNS).toContain('balance');
  });
});

describe('INVOICE_ITEM_COLUMNS', () => {
  assertColumnList(INVOICE_ITEM_COLUMNS, 'invoice_items');
});

describe('PAYMENT_COLUMNS', () => {
  assertColumnList(PAYMENT_COLUMNS, 'payments');
  it('contains payment_method, receipt_number, reference_number', () => {
    expect(PAYMENT_COLUMNS).toContain('payment_method');
    expect(PAYMENT_COLUMNS).toContain('receipt_number');
    expect(PAYMENT_COLUMNS).toContain('reference_number');
  });
});

describe('FEE_PROFILE_COLUMNS', () => {
  assertColumnList(FEE_PROFILE_COLUMNS, 'fee_profiles');
});

describe('FEE_ITEM_COLUMNS', () => {
  assertColumnList(FEE_ITEM_COLUMNS, 'fee_items');
  it('contains fee_profile_id and is_optional', () => {
    expect(FEE_ITEM_COLUMNS).toContain('fee_profile_id');
    expect(FEE_ITEM_COLUMNS).toContain('is_optional');
  });
});

// ------------------------------------------------------------------ communication
describe('MESSAGE_COLUMNS', () => {
  assertColumnList(MESSAGE_COLUMNS, 'messages');
  it('contains channel, recipients_count, sent_count, failed_count', () => {
    expect(MESSAGE_COLUMNS).toContain('channel');
    expect(MESSAGE_COLUMNS).toContain('recipients_count');
    expect(MESSAGE_COLUMNS).toContain('sent_count');
    expect(MESSAGE_COLUMNS).toContain('failed_count');
  });
});

describe('MESSAGE_RECIPIENT_COLUMNS', () => {
  assertColumnList(MESSAGE_RECIPIENT_COLUMNS, 'message_recipients');
  it('contains delivered_at and read_at', () => {
    expect(MESSAGE_RECIPIENT_COLUMNS).toContain('delivered_at');
    expect(MESSAGE_RECIPIENT_COLUMNS).toContain('read_at');
  });
});

// ------------------------------------------------------------------ RBAC
describe('USER_ROLE_COLUMNS', () => {
  assertColumnList(USER_ROLE_COLUMNS, 'user_roles');
  it('contains user_id, role, and is_hod', () => {
    expect(USER_ROLE_COLUMNS).toContain('user_id');
    expect(USER_ROLE_COLUMNS).toContain('role');
    expect(USER_ROLE_COLUMNS).toContain('is_hod');
  });
});

describe('ROLE_HIERARCHY_COLUMNS', () => {
  it('is non-empty', () => {
    expect(ROLE_HIERARCHY_COLUMNS.length).toBeGreaterThan(0);
  });

  it('contains role and role_level', () => {
    expect(ROLE_HIERARCHY_COLUMNS).toContain('role');
    expect(ROLE_HIERARCHY_COLUMNS).toContain('role_level');
  });
});

// ------------------------------------------------------------------ entitlements
describe('PLAN_TEMPLATE_COLUMNS', () => {
  assertColumnList(PLAN_TEMPLATE_COLUMNS, 'plan_templates');
  it('contains tier, price_monthly, price_yearly', () => {
    expect(PLAN_TEMPLATE_COLUMNS).toContain('tier');
    expect(PLAN_TEMPLATE_COLUMNS).toContain('price_monthly');
    expect(PLAN_TEMPLATE_COLUMNS).toContain('price_yearly');
  });
});

describe('TENANT_SUBSCRIPTION_COLUMNS', () => {
  assertColumnList(TENANT_SUBSCRIPTION_COLUMNS, 'tenant_subscriptions');
});

describe('ENTITLEMENT_COLUMNS', () => {
  assertColumnList(ENTITLEMENT_COLUMNS, 'entitlements');
  it('contains feature_key, is_enabled, quota_limit', () => {
    expect(ENTITLEMENT_COLUMNS).toContain('feature_key');
    expect(ENTITLEMENT_COLUMNS).toContain('is_enabled');
    expect(ENTITLEMENT_COLUMNS).toContain('quota_limit');
  });
});

describe('USAGE_COUNTER_COLUMNS', () => {
  assertColumnList(USAGE_COUNTER_COLUMNS, 'usage_counters');
});

// ------------------------------------------------------------------ integrations
describe('MPESA_SETTINGS_COLUMNS', () => {
  assertColumnList(MPESA_SETTINGS_COLUMNS, 'mpesa_settings');
  it('contains shortcode, passkey, and environment', () => {
    expect(MPESA_SETTINGS_COLUMNS).toContain('shortcode');
    expect(MPESA_SETTINGS_COLUMNS).toContain('passkey');
    expect(MPESA_SETTINGS_COLUMNS).toContain('environment');
  });
});

describe('STRIPE_SETTINGS_COLUMNS', () => {
  assertColumnList(STRIPE_SETTINGS_COLUMNS, 'stripe_settings');
  it('contains publishable_key and webhook_secret', () => {
    expect(STRIPE_SETTINGS_COLUMNS).toContain('publishable_key');
    expect(STRIPE_SETTINGS_COLUMNS).toContain('webhook_secret');
  });
});

describe('SMS_SETTINGS_COLUMNS', () => {
  assertColumnList(SMS_SETTINGS_COLUMNS, 'sms_settings');
});

describe('WHATSAPP_SETTINGS_COLUMNS', () => {
  assertColumnList(WHATSAPP_SETTINGS_COLUMNS, 'whatsapp_settings');
  it('contains business_account_id and access_token', () => {
    expect(WHATSAPP_SETTINGS_COLUMNS).toContain('business_account_id');
    expect(WHATSAPP_SETTINGS_COLUMNS).toContain('access_token');
  });
});

// ------------------------------------------------------------------ audit
describe('AUDIT_LOG_COLUMNS', () => {
  assertColumnList(AUDIT_LOG_COLUMNS, 'audit_logs');
  it('contains action, entity_type, entity_id, ip_address', () => {
    expect(AUDIT_LOG_COLUMNS).toContain('action');
    expect(AUDIT_LOG_COLUMNS).toContain('entity_type');
    expect(AUDIT_LOG_COLUMNS).toContain('entity_id');
    expect(AUDIT_LOG_COLUMNS).toContain('ip_address');
  });
});

describe('SECURITY_AUDIT_COLUMNS', () => {
  assertColumnList(SECURITY_AUDIT_COLUMNS, 'security_audits');
  it('contains event_type and severity', () => {
    expect(SECURITY_AUDIT_COLUMNS).toContain('event_type');
    expect(SECURITY_AUDIT_COLUMNS).toContain('severity');
  });
});

// ------------------------------------------------------------------ helper functions
describe('getColumns', () => {
  it('joins column array into a comma-separated string', () => {
    const result = getColumns(['id', 'name', 'email'] as const);
    expect(result).toBe('id,name,email');
  });

  it('works with a single column', () => {
    expect(getColumns(['id'] as const)).toBe('id');
  });

  it('joins PROFILE_COLUMNS correctly', () => {
    const result = getColumns(PROFILE_COLUMNS);
    expect(result).toContain('id');
    expect(result).toContain('email');
    expect(result).not.toContain(' '); // no spaces between columns
  });
});

describe('getAllColumns', () => {
  it('returns the same readonly array', () => {
    const result = getAllColumns(STUDENT_COLUMNS);
    expect(result).toEqual(STUDENT_COLUMNS);
  });

  it('result length matches the input', () => {
    expect(getAllColumns(GRADE_COLUMNS).length).toBe(GRADE_COLUMNS.length);
  });
});
