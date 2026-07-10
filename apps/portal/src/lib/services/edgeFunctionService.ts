/**
 * Edge Functions Service
 * 
 * Industry-standard abstraction for all Supabase edge function invocations
 * All pages should use this service instead of direct supabase.functions.invoke calls
 */

import { supabase } from '@/integrations/supabase/client';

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

export interface SubscriptionInvoiceData {
  planInstanceId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
}

export async function generateSubscriptionInvoice(data: SubscriptionInvoiceData) {
  return invokeEdgeFunction<{ invoice: { id: string } }>('generate-subscription-invoice', data);
}

export interface MpesaPaymentData {
  invoiceId: string;
  phoneNumber: string;
  amount: number;
}

export async function initiateMpesaPayment(data: MpesaPaymentData, idempotencyKey?: string) {
  return invokeEdgeFunction<{ CheckoutRequestID: string }>('initiate-mpesa-payment', data, {
    headers: idempotencyKey ? { 'idempotency-key': idempotencyKey } : undefined,
  });
}

export interface BankTransferData {
  subscriptionId: string;
  amount: number;
  currency: string;
  userBankName: string;
  userAccountName: string;
  userAccountNumber: string;
}

export async function processBankTransfer(data: BankTransferData, idempotencyKey?: string) {
  return invokeEdgeFunction<{ success: boolean; transferRequest: { reference_number: string } }>('process-bank-transfer', data, {
    headers: idempotencyKey ? { 'idempotency-key': idempotencyKey } : undefined,
  });
}

export interface StripePaymentIntentData {
  invoiceId?: string;
  amount: number;
  currency: string;
  description?: string;
  invoice_id?: string;
}

export async function createStripePaymentIntent(data: StripePaymentIntentData) {
  // Mirrors the deployed create-stripe-payment-intent contract (snake_case):
  // { success, payment_intent_id, client_secret }. There is no `clientSecret`.
  return invokeEdgeFunction<{ client_secret: string; payment_intent_id: string; success: boolean }>('create-stripe-payment-intent', data);
}

// ============================================================================
// BULK IMPORT FUNCTIONS
// ============================================================================

export interface BulkImportValidateData {
  entityType: string;
  rows: Record<string, unknown>[];
  isDryRun?: boolean;
}

export interface BulkImportValidateResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{ row: number; field: string; message: string; value?: unknown }>;
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; message: string }>;
}

export async function bulkImportValidate(data: BulkImportValidateData) {
  return invokeEdgeFunction<BulkImportValidateResult>('bulk-import-validate', data);
}

export interface BulkImportExecuteData {
  entityType: string;
  rows: Record<string, unknown>[];
  idempotencyKey: string;
  mapping: Record<string, string>;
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

// ============================================================================
// INVITATION FUNCTIONS
// ============================================================================

export interface CreateInvitationData {
  email: string;
  role: string;
  display_name?: string;
  temp_password: string;
  phone?: string | null;
  channel: 'email' | 'sms' | 'whatsapp';
  expires_in_hours?: number;
  username?: string;
  invitation_token?: string;
  expires_at?: string;
}

export interface CreateInvitationResult {
  success: boolean;
  error?: string;
}

export async function createInvitation(data: CreateInvitationData) {
  return invokeEdgeFunction<CreateInvitationResult>('create-invitation', data);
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
