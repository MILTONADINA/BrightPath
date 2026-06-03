/**
 * Type definitions for BrightPath server files
 * These types match the Supabase schema and GraphQL operations
 */

// ============================================================================
// SUPABASE QUERY RESULT TYPES (partial/flexible for selects)
// ============================================================================

/**
 * Type for student query results - supports partial selects from Supabase
 */
export interface StudentQueryResult {
  id: string;
  admission_number?: string;
  tenant_id?: string;
  profile_id?: string;
  date_of_birth?: string;
  gender?: string;
  profiles?: {
    full_name?: string;
    email?: string;
  } | null;
}

/**
 * Type alias for backward compatibility
 */
export type StudentRow = StudentQueryResult;

/**
 * Type for profile query results - supports partial selects
 */
export interface ProfileQueryResult {
  id: string;
  tenant_id?: string;
  full_name?: string;
  email?: string;
  profile_type?: string;
  school_id?: string;
  user_roles?: Array<{ role: string }>;
}

/**
 * Type alias for backward compatibility
 */
export type ProfileRow = ProfileQueryResult;

export interface CalendarEventRow {
  id: string;
  tenant_id: string;
  title: string;
  description?: string;
  start_date: string;
  end_date: string;
  event_type?: string;
  location?: string;
  target_audience?: string;
  created_by?: string;
}

export interface GradebookEntryRow {
  id: string;
  student_id: string;
  letter_grade?: string;
  score?: number;
  subjects?: {
    name?: string;
  } | null;
}

export interface SystemNotificationRow {
  id: string;
  user_id: string;
  title: string;
  message?: string;
  notification_type?: string;
  is_read: boolean;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  payment_reference?: string;
  status: string;
  metadata?: Record<string, unknown>;
}

export interface DepartmentRow {
  id: string;
  tenant_id: string;
  name: string;
}

export interface UserRoleRow {
  user_id: string;
  tenant_id?: string;
  school_id?: string;
  role: string;
}

export interface OrganizationRow {
  id: string;
  name: string;
  created_at: string;
}

export interface TenantRow {
  id: string;
  name: string;
  type: string;
  slug: string;
  country_code: string;
  currency: string;
  status: string;
}

export interface InvoiceRow {
  total_amount?: number;
  paid_amount?: number;
}

// ============================================================================
// GRAPHQL TYPES
// ============================================================================

export interface StudentsQueryArgs {
  tenantId: string;
  limit?: number;
}

export interface SearchStudentsQueryArgs {
  tenantId: string;
  query: string;
  limit?: number;
}

export interface StaffQueryArgs {
  tenantId: string;
  limit?: number;
}

export interface CreateStudentInput {
  tenantId: string;
  firstName: string;
  lastName: string;
  admissionNumber: string;
  dateOfBirth: string;
  gender: string;
}

export interface CreateStudentMutationArgs {
  input: CreateStudentInput;
}

// ============================================================================
// REQUEST BODY TYPES
// ============================================================================

export interface CalendarEventCreateBody {
  tenantId: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  type?: string;
  location?: string;
}

export interface AcademicYearTerm {
  name: string;
  startDate: string;
  endDate: string;
}

export interface AcademicYearHoliday {
  name: string;
  startDate: string;
  endDate: string;
}

export interface AcademicYearBody {
  tenantId: string;
  terms?: AcademicYearTerm[];
  holidays?: AcademicYearHoliday[];
}

export interface ConflictCheckBody {
  tenantId: string;
  startDate: string;
  endDate: string;
}

export interface ExportBody {
  format: string;
  tenantId: string;
  dataType: string;
}

export interface NotificationCreateBody {
  userId: string;
  title: string;
  message?: string;
  type?: string;
}

export interface ReadAllNotificationsBody {
  userId: string;
}

// ============================================================================
// M-PESA / AIRTEL / MTN CALLBACK TYPES
// ============================================================================

export interface MpesaCallback {
  Body?: {
    stkCallback?: {
      ResultCode?: number;
      CheckoutRequestID?: string;
    };
  };
}

export interface AirtelCallback {
  transaction?: {
    id?: string;
    status?: string;
  };
}

export interface MtnCallback {
  referenceId?: string;
  externalId?: string;
  status?: string;
}

// ============================================================================
// UTILITY TYPES AND FUNCTIONS
// ============================================================================

export interface ErrorWithMessage {
  message: string;
}

export function isErrorWithMessage(error: unknown): error is ErrorWithMessage {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as ErrorWithMessage).message === 'string'
  );
}

export function getErrorMessage(error: unknown): string {
  if (isErrorWithMessage(error)) {
    return error.message;
  }
  return String(error);
}
