/**
 * Edge Functions Service
 * 
 * Industry-standard abstraction for all Supabase edge function invocations
 * All pages should use this service instead of direct supabase.functions.invoke calls
 */

import { supabase } from '@/lib/auth/supabase-client';
import { createEdgeFunctionPaymentClient } from './edge-function-payment-helper';

export type {
  BankTransferData,
  MpesaPaymentData,
  StripePaymentIntentData,
  SubscriptionInvoiceData,
} from './edge-function-payment-helper';

// ============================================================================
// TYPES
// ============================================================================

export interface EdgeFunctionResponse<T = unknown> {
  data: T | null;
  error: Error | null;
}

// ============================================================================
// GENERIC INVOKE
// ============================================================================

/**
 * Invoke a Supabase edge function
 */
export async function invokeEdgeFunction<T = unknown>(
  functionName: string,
  body?: object,
  options?: { headers?: Record<string, string> }
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(functionName, {
    body,
    headers: options?.headers,
  });

  if (error) throw error;
  return data as T;
}

// ============================================================================
// ONBOARDING FUNCTIONS
// ============================================================================

// Mirrors the deployed onboarding-standalone edge function contract
// (supabase/functions/onboarding-standalone/index.ts -> OnboardingRequest).
// The function requires school_name/school_type/country/admin_email and never
// reads country_code/region/institution_level/deputy_email; keep this in sync.
export type StandaloneSchoolType =
  | 'primary' | 'secondary' | 'mixed' | 'nursery' | 'tvet' | 'university';

export interface StandaloneSchoolData {
  school_name: string;
  school_type: StandaloneSchoolType;
  country: string;
  admin_email: string;
  admin_name: string;
  curriculum?: string;
  plan_id?: string;
  phone?: string;
  address?: string;
}

export async function invokeOnboardingStandalone(data: StandaloneSchoolData) {
  return invokeEdgeFunction('onboarding-standalone', data);
}

export interface GroupOrganizationData {
  organization_name: string;
  organization_type?: string;
  country_code?: string;
}

export async function invokeOnboardingGroupOrg(data: GroupOrganizationData) {
  return invokeEdgeFunction('onboarding-group-org', data);
}

export interface GroupSchoolData {
  organization_id: string;
  schools: Array<{
    name: string;
    country_code: string;
    region?: string;
    institution_level: string;
  }>;
}

export async function invokeOnboardingGroupSchools(data: GroupSchoolData) {
  return invokeEdgeFunction('onboarding-group-schools', data);
}

// ============================================================================
// REPORT FUNCTIONS
// ============================================================================

export interface ReportCardGeneratorData {
  student_id: string;
  term_id: string;
  format?: 'pdf' | 'html';
}

export async function invokeReportCardGenerator(data: ReportCardGeneratorData) {
  return invokeEdgeFunction('generate-report-card', data);
}

// ============================================================================
// PAYMENT FUNCTIONS
// ============================================================================

export const {
  createStripePaymentIntent,
  generateSubscriptionInvoice,
  initiateMpesaPayment,
  processBankTransfer,
} = createEdgeFunctionPaymentClient(invokeEdgeFunction);

// ============================================================================
// BULK IMPORT FUNCTIONS
// ============================================================================

export interface BulkImportValidateData {
  entityType: string;
  rows: Record<string, unknown>[];
  isDryRun?: boolean;
  organizationId?: string;
}

export interface BulkImportValidateResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{ row: number; field: string; message: string; value?: unknown }>;
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; message: string }>;
  errorsTotal: number;
  warningsTotal: number;
  errorsTruncated: boolean;
  warningsTruncated: boolean;
}

export async function bulkImportValidate(data: BulkImportValidateData) {
  return invokeEdgeFunction<BulkImportValidateResult>('bulk-import-validate', data);
}

export interface BulkImportExecuteData {
  entityType: string;
  rows: Record<string, unknown>[];
  idempotencyKey: string;
  mapping: Record<string, string>;
  organizationId?: string;
}

export interface BulkImportExecuteResult {
  success: boolean;
  created: number;
  updated: number;
  failed: number;
  errors: unknown[];
}

export async function bulkImportExecute(data: BulkImportExecuteData) {
  return invokeEdgeFunction<BulkImportExecuteResult>('bulk-import-execute', data);
}

export interface BulkImportOrganizationOption {
  id: string;
  name: string;
}

export async function bulkImportOrganizations() {
  return invokeEdgeFunction<{
    organizations: BulkImportOrganizationOption[];
    hasMore: boolean;
  }>('bulk-import-validate', { mode: 'organizations' });
}

// ============================================================================
// EMAIL FUNCTIONS
// ============================================================================

export interface SendVerificationEmailData {
  to: string;
  code: string;
  firstName?: string;
}

export async function sendVerificationEmail(data: SendVerificationEmailData) {
  return invokeEdgeFunction<{ success: boolean }>('send-verification-email', data);
}

// ============================================================================
// INTEGRATION TESTING FUNCTIONS
// ============================================================================

export interface TestSMSCredentialsData {
  provider: string;
  apiKey: string;
  apiSecret?: string;
  senderId?: string;
  testPhoneNumber: string;
}

export async function testSMSCredentials(data: TestSMSCredentialsData) {
  return invokeEdgeFunction<{ success: boolean; message?: string }>('test-sms-credentials', data);
}

export interface TestStripeData {
  secret_key: string;
}

export async function testStripeConnection(data: TestStripeData) {
  return invokeEdgeFunction<{ success: boolean; error?: string }>('test-stripe-connection', data);
}

export interface StoreIntegrationCredentialsData {
  // The edge function reads `integration_type`; credentials use camelCase keys
  // (e.g. consumerKey/apiKey/accessToken/smtpPassword) and are encrypted server-side.
  integration_type: 'mpesa' | 'sms' | 'whatsapp' | 'email';
  credentials: Record<string, unknown>;
  enabled?: boolean;
}

export async function storeIntegrationCredentials(data: StoreIntegrationCredentialsData) {
  return invokeEdgeFunction<{ success: boolean }>('store-integration-credentials', data);
}

export interface TestMPesaCredentialsData {
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  shortcode: string;
  environment: 'sandbox' | 'production';
}

export async function testMPesaCredentials(data: TestMPesaCredentialsData) {
  return invokeEdgeFunction<{ success: boolean; message?: string }>('test-mpesa-credentials', data);
}

export interface TestEmailCredentialsData {
  provider: string;
  api_key: string;
  from_email: string;
  test_email?: string;
}

export async function testEmailCredentials(data: TestEmailCredentialsData) {
  return invokeEdgeFunction<{ success: boolean; message?: string }>('test-email-credentials', data);
}
