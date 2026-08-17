/** Canonical public quota keys. OpenAPI publishes this enum to generated clients. */
export enum QuotaCounterKey {
  MAX_STUDENTS = 'max_students',
  MAX_STAFF = 'max_staff',
  MAX_CLASSES = 'max_classes',
  SMS_MESSAGES = 'sms_messages',
  EMAIL_MESSAGES = 'email_messages',
  WHATSAPP_MESSAGES = 'whatsapp_messages',
  STORAGE_GB = 'storage_gb',
  API_CALLS = 'api_calls',
  EMAIL_SENDS = 'email_sends',
  BULK_IMPORTS = 'bulk_imports',
  REPORTS_GENERATED = 'reports_generated',
  AI_MESSAGES = 'ai_messages',
  AI_HOMEWORK = 'ai_homework',
  AI_TRANSLATIONS = 'ai_translations',
  SMS_SENT = 'sms_sent',
}

export type SeatQuotaKey =
  QuotaCounterKey.MAX_STUDENTS | QuotaCounterKey.MAX_STAFF;

/** Accept old server-internal names while emitting only canonical public keys. */
/** Quota keys that count SEATS (students/staff) rather than usage events. */
const SEAT_QUOTA_KEYS: ReadonlySet<string> = new Set<string>([
  QuotaCounterKey.MAX_STUDENTS,
  QuotaCounterKey.MAX_STAFF,
]);

export function canonicalQuotaKey(key: string): string {
  if (key === 'students_count') return QuotaCounterKey.MAX_STUDENTS;
  if (key === 'staff_count') return QuotaCounterKey.MAX_STAFF;
  return key;
}

export function isSeatQuotaKey(key: string): boolean {
  // Set membership rather than `=== QuotaCounterKey.X`: canonicalQuotaKey
  // returns a plain string, so comparing it to an enum member is an unsafe
  // enum comparison (the two sides have no shared enum type).
  return SEAT_QUOTA_KEYS.has(canonicalQuotaKey(key));
}
