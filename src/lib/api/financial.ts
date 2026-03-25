/**
 * Financial API Service
 * 
 * Handles fees, invoices, and payments
 * Migrated to Backend API (ARCH-001)
 */

import { backendApi } from './backend-api-client';

export interface FeeStructure {
    id: string;
    tenant_id: string;
    organization_id?: string | null;
    academic_year_id: string;
    name: string;
    category: 'tuition' | 'boarding' | 'transport' | 'activity' | 'exam' | 'uniform' | 'books' | 'lunch' | 'miscellaneous';
    amount: number;
    billing_frequency: 'one_time' | 'per_term' | 'per_semester' | 'annual' | 'monthly';
    grade_level_id?: string | null;
    is_mandatory: boolean;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

// Insert type for creating fee structures
export type FeeStructureInsert = Omit<FeeStructure, 'id' | 'created_at' | 'updated_at' | 'is_active'> & {
    is_active?: boolean;
};

export interface Invoice {
    id: string;
    tenant_id: string;
    invoice_number: string;
    student_id: string;
    academic_year_id: string;
    term_id?: string | null;
    issue_date: string;
    due_date: string;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    amount_paid: number;
    balance: number; // Auto-calculated
    status: 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'canceled';
    notes?: string | null;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface InvoiceItem {
    id: string;
    tenant_id: string;
    invoice_id: string;
    fee_structure_id?: string | null;
    description: string;
    quantity: number;
    unit_price: number;
    amount: number; // Auto-calculated
    created_at: string;
}

export interface Payment {
    id: string;
    tenant_id: string;
    receipt_number: string;
    student_id: string;
    invoice_id?: string | null;
    guardian_id?: string | null;
    amount: number;
    payment_method: 'mpesa' | 'bank_transfer' | 'cash' | 'cheque' | 'card' | 'airtel_money' | 'mtn_momo' | 'orange_money' | 'tigopesa';
    payment_reference?: string | null;
    phone_number?: string | null;
    payment_date: string;
    processed_by?: string | null;
    status: 'pending' | 'completed' | 'failed' | 'reversed';
    notes?: string | null;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}

export interface CreateInvoiceInput {
    student_id: string;
    academic_year_id: string;
    term_id?: string;
    due_date: string;
    items: {
        fee_structure_id?: string;
        description: string;
        quantity: number;
        unit_price: number;
    }[];
    discount_amount?: number;
    notes?: string;
}

export interface RecordPaymentInput {
    student_id: string;
    invoice_id?: string;
    guardian_id?: string;
    amount: number;
    payment_method: Payment['payment_method'];
    payment_reference?: string;
    phone_number?: string;
    payment_date: string;
    notes?: string;
}

/**
 * Create invoice for a student
 */
export async function createInvoice(input: CreateInvoiceInput, _userId: string) {
    const { data } = await backendApi.post<{ invoice: Invoice, items: InvoiceItem[] }>('/finance/invoices', input);
    return data;
}

/**
 * Record a payment
 */
export async function recordPayment(input: RecordPaymentInput, _userId: string) {
    const { data } = await backendApi.post<Payment>('/finance/payments', input);
    return data;
}

/**
 * Fetch invoices for a student
 */
export async function fetchStudentInvoices(studentId: string) {
    const { data } = await backendApi.get<Invoice[]>('/finance/invoices', {
        params: { student_id: studentId }
    });
    return data;
}

/**
 * Fetch payments for a student
 */
export async function fetchStudentPayments(studentId: string) {
    const { data } = await backendApi.get<Payment[]>('/finance/payments', {
        params: { student_id: studentId }
    });
    return data;
}

// Fetch single payment by ID
export async function getPaymentById(id: string): Promise<Payment | null> {
  try {
    const { data } = await backendApi.get<Payment>(`/finance/payments/${id}`);
    return data;
  } catch (_error) {
    return null;
  }
}

/**
 * Fetch detailed student statement (invoices + payments)
 */
export async function fetchStudentStatement(studentId: string) {
    const { data } = await backendApi.get<{
        invoices: Invoice[]; // Augmented with relations by backend
        payments: Payment[]; // Augmented with relations by backend
        summary: { totalInvoiced: number; totalPaid: number; totalOutstanding: number };
    }>(`/finance/students/${studentId}/statement`);
    return data;
}

/**
 * Fetch students for statement generation
 */
export async function fetchStudentsForStatements(schoolId: string) {
    const { data } = await backendApi.get<{
        id: string;
        admission_number: string;
        profiles: { full_name: string; email: string; school_id: string }
    }[]>(`/finance/students/list-for-statements`, {
        params: { school_id: schoolId }
    });
    return data;
}

/**
 * Get financial summary for a student
 */
export async function getStudentFinancialSummary(studentId: string) {
    const { data } = await backendApi.get<{
        invoices: Invoice[];
        payments: Payment[];
        summary: { totalInvoiced: number; totalPaid: number; balance: number }
    }>(`/finance/students/${studentId}/summary`);

    return {
        totalInvoiced: data.summary.totalInvoiced,
        totalPaid: data.summary.totalPaid,
        totalBalance: data.summary.balance,
        invoiceCount: data.invoices.length,
        paymentCount: data.payments.length
    };
}

/**
 * Fetch fee structures for an academic year
 */
export async function fetchFeeStructures(academicYearId?: string, gradeLevelId?: string) {
    const { data } = await backendApi.get<FeeStructure[]>('/finance/fee-structures', {
        params: { academic_year_id: academicYearId, grade_level_id: gradeLevelId }
    });
    return data;
}

// ============================================================================
// FEE STRUCTURE CRUD
// ============================================================================

export interface CreateFeeStructureInput {
    academic_year_id: string;
    name: string;
    category: FeeStructure['category'];
    amount: number;
    billing_frequency: FeeStructure['billing_frequency'];
    grade_level_id?: string;
    is_mandatory?: boolean;
    description?: string;
}

/**
 * Create fee structure
 */
export async function createFeeStructure(input: CreateFeeStructureInput) {
    const { data } = await backendApi.post<FeeStructure>('/finance/fee-structures', input);
    return data;
}

/**
 * Update fee structure
 */
export async function updateFeeStructure(
    id: string,
    input: Partial<CreateFeeStructureInput>
) {
    const { data } = await backendApi.patch<FeeStructure>(`/finance/fee-structures/${id}`, input);
    return data;
}

/**
 * Soft delete fee structure (set inactive)
 */
export async function deleteFeeStructure(id: string) {
    await backendApi.delete(`/finance/fee-structures/${id}`);
}

// ============================================================================
// FEE STATISTICS
// ============================================================================

export interface FeeStats {
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}

/**
 * Get overall fee statistics
 */
export async function getFeeStats(_tenantId: string): Promise<FeeStats> {
    const { data } = await backendApi.get<{
        totalInvoiced: number;
        totalCollected: number;
        totalPending: number;
        totalInvoices: number;
        paidCount: number;
        pendingCount: number;
        overdueCount: number;
    }>('/finance/stats');

    const totalInvoiced = data.totalInvoiced || 0;
    const totalCollected = data.totalCollected || 0;
    
    return {
        totalInvoiced,
        totalCollected,
        totalOutstanding: data.totalPending || 0,
        collectionRate: totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0,
        invoiceCount: data.totalInvoices || 0,
        paidInvoices: data.paidCount || 0,
        pendingInvoices: data.pendingCount || 0,
        overdueInvoices: data.overdueCount || 0
    };
}

/**
 * Cancel invoice
 */
export async function cancelInvoice(invoiceId: string, _tenantId: string) {
    await backendApi.patch(`/finance/invoices/${invoiceId}`, { status: 'canceled' });
}

/**
 * Update invoice
 */
export async function updateInvoice(
    invoiceId: string,
    tenantId: string,
    input: { due_date?: string; notes?: string; discount_amount?: number }
) {
    await backendApi.patch(`/finance/invoices/${invoiceId}`, input);
}

// ============================================================================
// PDF GENERATION & EMAIL
// ============================================================================

export async function generateReceiptPDF(paymentId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/finance/receipts/pdf', { paymentId });
  return data.url;
}

export async function sendReceiptEmail(paymentId: string, recipientEmail: string): Promise<void> {
  await backendApi.post('/finance/receipts/email', { paymentId, recipientEmail });
}

export async function fetchInvoiceForPDF(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/pdf-data`);
  return data;
}

export async function generateInvoicePDFViaEdge(invoiceId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/finance/invoices/pdf', { invoiceId });
  return data.url;
}

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
}

export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/years');
  return data;
}

// ============================================================================
// INVOICE OPERATIONS
// ============================================================================

export async function createInvoiceFromHook(input: CreateInvoiceInput) {
  const { data } = await backendApi.post('/finance/invoices', input);
  return data;
}

export async function fetchInvoiceById(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}`);
  return data;
}

export async function fetchInvoices(params?: {
  status?: string;
  studentId?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}) {
  const { data } = await backendApi.get('/finance/invoices', { params });
  return data;
}

export async function fetchPayments(params?: {
  status?: string;
  paymentMethod?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}) {
  const { data } = await backendApi.get('/finance/payments', { params });
  return data;
}

export async function recordPaymentFromHook(input: RecordPaymentInput) {
  const { data } = await backendApi.post('/finance/payments', input);
  return data;
}

export async function fetchInvoicesForExport(params?: { fromDate?: string; toDate?: string }) {
  const { data } = await backendApi.get('/finance/invoices/export', { params });
  return data;
}

export async function fetchPaymentsForExport(params?: { fromDate?: string; toDate?: string }) {
  const { data } = await backendApi.get('/finance/payments/export', { params });
  return data;
}

// ============================================================================
// BULK OPERATIONS
// ============================================================================

export interface BulkInvoiceInput {
  studentIds: string[];
  academicYearId: string;
  termId?: string;
  feeStructureIds: string[];
  dueDate: string;
}

export async function bulkGenerateInvoices(input: BulkInvoiceInput): Promise<{ created: number; failed: number }> {
  const { data } = await backendApi.post<{ created: number; failed: number }>('/finance/invoices/bulk', input);
  return data;
}

// ============================================================================
// M-PESA INTEGRATION
// ============================================================================

export interface MpesaPaymentInput {
  invoiceId: string;
  phoneNumber: string;
  amount: number;
}

export interface MpesaPaymentResult {
  paymentId: string;
  checkoutRequestId: string;
  status: 'initiated' | 'pending' | 'completed' | 'failed';
}

export async function initiateMpesaPayment(input: MpesaPaymentInput): Promise<MpesaPaymentResult> {
  const { data } = await backendApi.post<MpesaPaymentResult>('/finance/mpesa/initiate', input);
  return data;
}

export async function fetchPaymentById(id: string) {
  const { data } = await backendApi.get(`/finance/payments/${id}`);
  return data;
}

export async function updatePayment(id: string, input: Partial<Payment>) {
  const { data } = await backendApi.patch<Payment>(`/finance/payments/${id}`, input);
  return data;
}

export async function getPaymentsByInvoice(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/payments`);
  return data;
}

// ============================================================================
// STRIPE INTEGRATION
// ============================================================================

export interface StripePaymentIntentResult {
  clientSecret: string;
  paymentIntentId: string;
}

export async function createStripePaymentIntent(
  invoiceId: string,
  amount: number
): Promise<StripePaymentIntentResult> {
  const { data } = await backendApi.post<StripePaymentIntentResult>('/finance/stripe/create-intent', {
    invoiceId,
    amount,
  });
  return data;
}

export async function getInvoiceTenantId(invoiceId: string): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ tenant_id: string }>(`/finance/invoices/${invoiceId}/tenant`);
    return data?.tenant_id || null;
  } catch {
    return null;
  }
}

export async function createPendingPayment(input: {
  invoiceId: string;
  amount: number;
  paymentIntentId: string;
}): Promise<string> {
  const { data } = await backendApi.post<{ paymentId: string }>('/finance/payments/pending', input);
  return data.paymentId;
}

// ============================================================================
// SUBSCRIPTION ANALYTICS
// ============================================================================

export interface MonthlyRevenueTrend {
  month: string;
  revenue: number;
  invoice_count: number;
  paid_count: number;
}

export interface MRRData {
  current_mrr: number;
  previous_mrr: number;
  growth_percentage: number;
}

export interface AvgInvoiceData {
  average_amount: number;
  median_amount: number;
  total_invoices: number;
}

export interface CollectionRateData {
  collection_rate: number;
  total_invoiced: number;
  total_collected: number;
}

export interface SubscriptionInvoice {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  due_date: string;
  paid_date?: string;
}

export interface PaymentMethodDistribution {
  method: string;
  count: number;
  total_amount: number;
  percentage: number;
}

export interface PlanInstance {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  plan_id: string;
  plan_name: string;
  start_date: string;
  end_date?: string;
  status: 'active' | 'cancelled' | 'expired';
}

export interface TenantSummary {
  id: string;
  name: string;
  plan?: string;
  status: 'active' | 'suspended' | 'pending';
  created_at: string;
}

export async function fetchMonthlyRevenueTrend(): Promise<MonthlyRevenueTrend[]> {
  const { data } = await backendApi.get<MonthlyRevenueTrend[]>('/finance/analytics/monthly-revenue');
  return data;
}

export async function fetchMRR(): Promise<MRRData> {
  const { data } = await backendApi.get<MRRData>('/finance/analytics/mrr');
  return data;
}

export async function fetchAvgInvoice(): Promise<AvgInvoiceData> {
  const { data } = await backendApi.get<AvgInvoiceData>('/finance/analytics/avg-invoice');
  return data;
}

export async function fetchCollectionRate(): Promise<CollectionRateData> {
  const { data } = await backendApi.get<CollectionRateData>('/finance/analytics/collection-rate');
  return data;
}

export async function fetchSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices');
  return data;
}

export async function fetchPaymentMethodDistribution(): Promise<PaymentMethodDistribution[]> {
  const { data } = await backendApi.get<PaymentMethodDistribution[]>('/finance/analytics/payment-methods');
  return data;
}

export async function fetchAllPlanInstances(): Promise<PlanInstance[]> {
  const { data } = await backendApi.get<PlanInstance[]>('/finance/plan-instances');
  return data;
}

export async function fetchAllTenants(): Promise<TenantSummary[]> {
  const { data } = await backendApi.get<TenantSummary[]>('/finance/tenants');
  return data;
}

// ============================================================================
// SUBSCRIPTION BILLING
// ============================================================================

export interface SubscriptionPayment {
  id: string;
  invoice_id: string;
  tenant_id: string;
  amount: number;
  method: string;
  status: 'pending' | 'completed' | 'failed';
  transaction_id?: string;
  created_at: string;
}

export interface BillingHistoryItem {
  id: string;
  tenant_id: string;
  type: 'invoice' | 'payment' | 'credit' | 'refund';
  description: string;
  amount: number;
  balance_after: number;
  created_at: string;
}

export async function fetchSubscriptionPayments(
  tenantId?: string
): Promise<SubscriptionPayment[]> {
  const { data } = await backendApi.get<SubscriptionPayment[]>('/finance/subscription-payments', {
    params: tenantId ? { tenantId } : undefined,
  });
  return data;
}

export async function fetchBillingHistory(
  tenantId?: string
): Promise<BillingHistoryItem[]> {
  const { data } = await backendApi.get<BillingHistoryItem[]>('/finance/billing-history', {
    params: tenantId ? { tenantId } : undefined,
  });
  return data;
}

export async function generateSubscriptionInvoice(
  tenantId: string,
  params: { amount: number; description: string; due_date: string }
): Promise<{ invoiceId: string }> {
  const { data } = await backendApi.post<{ invoiceId: string }>(
    `/finance/tenants/${tenantId}/invoices`,
    params
  );
  return data;
}

export async function recordSubscriptionPayment(
  invoiceId: string,
  params: { amount: number; method: string; transactionId?: string }
): Promise<{ paymentId: string }> {
  const { data } = await backendApi.post<{ paymentId: string }>(
    `/finance/invoices/${invoiceId}/payments`,
    params
  );
  return data;
}

export async function updateSubscriptionInvoice(
  invoiceId: string,
  params: Partial<{ amount: number; due_date: string; status: string }>
): Promise<void> {
  await backendApi.patch(`/finance/invoices/${invoiceId}`, params);
}

export async function fetchOrganizationBillingContact(
  orgId: string
): Promise<{ name: string; email: string; phone?: string } | null> {
  try {
    const { data } = await backendApi.get<{ name: string; email: string; phone?: string }>(
      `/finance/organizations/${orgId}/billing-contact`
    );
    return data;
  } catch {
    return null;
  }
}

export async function cancelSubscriptionInvoice(invoiceId: string): Promise<void> {
  await backendApi.post(`/finance/invoices/${invoiceId}/cancel`);
}

// ============================================================================
// PAYMENT GATEWAY SETTINGS
// ============================================================================

export interface MpesaSettings {
  consumer_key: string;
  consumer_secret: string;
  business_shortcode: string;
  passkey: string;
  is_sandbox: boolean;
  is_enabled: boolean;
}

export interface StripeSettings {
  publishable_key: string;
  secret_key: string;
  webhook_secret?: string;
  is_enabled: boolean;
}

export async function fetchMpesaSettings(): Promise<MpesaSettings | null> {
  try {
    const { data } = await backendApi.get<MpesaSettings>('/finance/settings/mpesa');
    return data;
  } catch {
    return null;
  }
}

export async function fetchStripeSettings(): Promise<StripeSettings | null> {
  try {
    const { data } = await backendApi.get<StripeSettings>('/finance/settings/stripe');
    return data;
  } catch {
    return null;
  }
}

export async function upsertMpesaSettings(settings: MpesaSettings): Promise<void> {
  await backendApi.post('/finance/settings/mpesa', settings);
}

export async function upsertStripeSettings(settings: StripeSettings): Promise<void> {
  await backendApi.post('/finance/settings/stripe', settings);
}

export async function testMpesaConnection(): Promise<{ success: boolean; message?: string }> {
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/mpesa/test'
  );
  return data;
}

export async function testStripeConnection(): Promise<{ success: boolean; message?: string }> {
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/stripe/test'
  );
  return data;
}

// ============================================================================
// PAYMENT ANALYTICS
// ============================================================================

export interface PaymentAnalytics {
  total_collected: number;
  total_pending: number;
  total_overdue: number;
  collection_rate: number;
  avg_payment_time_days: number;
  payment_method_breakdown: Array<{ method: string; amount: number; count: number }>;
}

export async function fetchPaymentAnalytics(): Promise<PaymentAnalytics> {
  const { data } = await backendApi.get<PaymentAnalytics>('/finance/analytics/payments');
  return data;
}

// ============================================================================
// BILLING DASHBOARD
// ============================================================================

export async function fetchAllSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/all');
  return data;
}

export async function fetchRecentSubscriptionInvoices(
  limit = 10
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/recent', {
    params: { limit },
  });
  return data;
}

export async function fetchUpcomingDueInvoices(
  days = 30
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>('/finance/subscription-invoices/upcoming', {
    params: { days },
  });
  return data;
}

// ============================================================================
// BANK ACCOUNTS
// ============================================================================

export interface BankAccount {
  id: string;
  tenant_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  bank_code?: string;
  is_primary: boolean;
  balance?: number;
  last_synced_at?: string;
  created_at: string;
}

export interface BankTransaction {
  id: string;
  account_id: string;
  type: 'credit' | 'debit';
  amount: number;
  description: string;
  reference?: string;
  balance_after: number;
  transaction_date: string;
  created_at: string;
}

export async function fetchBankAccounts(): Promise<BankAccount[]> {
  const { data } = await backendApi.get<BankAccount[]>('/finance/bank-accounts');
  return data;
}

export async function fetchBankTransactions(
  accountId: string,
  limit = 100
): Promise<BankTransaction[]> {
  const { data } = await backendApi.get<BankTransaction[]>(
    `/finance/bank-accounts/${accountId}/transactions`,
    { params: { limit } }
  );
  return data;
}

export async function syncBankAccount(accountId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/finance/bank-accounts/${accountId}/sync`
  );
  return data;
}

// ============================================================================
// PAYMENT GATEWAYS
// ============================================================================

export interface PaymentGateway {
  id: string;
  name: string;
  type: 'stripe' | 'mpesa' | 'paypal' | 'manual';
  is_configured: boolean;
  is_enabled: boolean;
  settings?: Record<string, unknown>;
}

export interface PaymentTransaction {
  id: string;
  gateway_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  external_id?: string;
  created_at: string;
}

export async function fetchPaymentGateways(): Promise<PaymentGateway[]> {
  const { data } = await backendApi.get<PaymentGateway[]>('/finance/payment-gateways');
  return data;
}

export async function configurePaymentGateway(
  gatewayId: string,
  settings: Record<string, unknown>
): Promise<PaymentGateway> {
  const { data } = await backendApi.post<PaymentGateway>(
    `/finance/payment-gateways/${gatewayId}/configure`,
    settings
  );
  return data;
}

export async function togglePaymentGateway(
  gatewayId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(`/finance/payment-gateways/${gatewayId}/toggle`, { enabled });
}

export async function fetchPaymentTransactions(
  gatewayId?: string,
  limit = 100
): Promise<PaymentTransaction[]> {
  const { data } = await backendApi.get<PaymentTransaction[]>('/finance/payment-transactions', {
    params: { gatewayId, limit },
  });
  return data;
}

// ============================================================================
// MOBILE MONEY (MTN, AIRTEL)
// ============================================================================

export interface MobileMoneyPaymentResult {
  success: boolean;
  transaction_id?: string;
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
}

export async function initiateMTNPayment(
  input: { phone: string; amount: number; reference: string }
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/mtn/initiate',
    input
  );
  return data;
}

export async function initiateAirtelPayment(
  input: { phone: string; amount: number; reference: string }
): Promise<MobileMoneyPaymentResult> {
  const { data } = await backendApi.post<MobileMoneyPaymentResult>(
    '/finance/payments/airtel/initiate',
    input
  );
  return data;
}

// ============================================================================
// HOUSEHOLDS
// ============================================================================

export interface Household {
  id: string;
  tenant_id: string;
  name: string;
  primary_contact_name?: string;
  primary_contact_phone?: string;
  primary_contact_email?: string;
  address?: string;
  created_at: string;
}

export async function fetchHouseholds(): Promise<Household[]> {
  const { data } = await backendApi.get<Household[]>('/finance/households');
  return data;
}

export async function createHousehold(
  input: Omit<Household, 'id' | 'tenant_id' | 'created_at'>
): Promise<Household> {
  const { data } = await backendApi.post<Household>('/finance/households', input);
  return data;
}

export async function updateHousehold(
  householdId: string,
  updates: Partial<Household>
): Promise<Household> {
  const { data } = await backendApi.patch<Household>(
    `/finance/households/${householdId}`,
    updates
  );
  return data;
}

export async function linkStudentToHousehold(
  householdId: string,
  studentId: string
): Promise<void> {
  await backendApi.post(`/finance/households/${householdId}/students`, { studentId });
}

// ============================================================================
// SUBSCRIPTION MANAGEMENT
// ============================================================================

export interface SubscriptionPlanData {
  id: string;
  name: string;
  code?: string;
  description?: string;
  tier?: string;
  price_monthly?: number;
  price_annually?: number;
  max_students?: number;
  max_staff?: number;
  features: unknown;
  limits?: Record<string, number>;
  is_active: boolean;
}

export interface OrganizationInstitution {
  id: string;
  organization_id: string;
  tenant_id: string;
  tenant_name: string;
  assigned_at: string;
}

export interface SubscriptionAddon {
  id: string;
  name: string;
  description?: string;
  addon_type?: string;
  price: number;
  billing_cycle: 'monthly' | 'annually' | 'one_time';
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlanData[]> {
  const { data } = await backendApi.get<SubscriptionPlanData[]>('/finance/subscription-plans');
  return data;
}

export async function createSubscriptionPlan(
  plan: Omit<SubscriptionPlanData, 'id'>
): Promise<SubscriptionPlanData> {
  const { data } = await backendApi.post<SubscriptionPlanData>(
    '/finance/subscription-plans',
    plan
  );
  return data;
}

export async function updateSubscriptionPlan(
  planId: string,
  updates: Partial<SubscriptionPlanData>
): Promise<SubscriptionPlanData> {
  const { data } = await backendApi.patch<SubscriptionPlanData>(
    `/finance/subscription-plans/${planId}`,
    updates
  );
  return data;
}

export async function deleteSubscriptionPlan(planId: string): Promise<void> {
  await backendApi.delete(`/finance/subscription-plans/${planId}`);
}

export async function fetchOrganizationInstitutions(
  orgId: string
): Promise<OrganizationInstitution[]> {
  const { data } = await backendApi.get<OrganizationInstitution[]>(
    `/finance/organizations/${orgId}/institutions`
  );
  return data;
}

export async function assignInstitutionToOrg(
  orgId: string,
  tenantId: string
): Promise<void> {
  await backendApi.post(`/finance/organizations/${orgId}/institutions`, { tenantId });
}

export async function removeInstitutionFromOrg(
  orgId: string,
  tenantId: string
): Promise<void> {
  await backendApi.delete(`/finance/organizations/${orgId}/institutions/${tenantId}`);
}

export async function fetchSubscriptionAddons(): Promise<SubscriptionAddon[]> {
  const { data } = await backendApi.get<SubscriptionAddon[]>('/finance/subscription-addons');
  return data;
}

export async function createSubscriptionAddon(
  addon: Omit<SubscriptionAddon, 'id'>
): Promise<SubscriptionAddon> {
  const { data } = await backendApi.post<SubscriptionAddon>(
    '/finance/subscription-addons',
    addon
  );
  return data;
}

export async function fetchAvailableTenantsForOrg(
  orgId: string
): Promise<Array<{ id: string; name: string }>> {
  const { data } = await backendApi.get<Array<{ id: string; name: string }>>(
    `/finance/organizations/${orgId}/available-tenants`
  );
  return data;
}

export async function fetchUserOrganization(
  userId: string
): Promise<{ id: string; name: string } | null> {
  try {
    const { data } = await backendApi.get<{ id: string; name: string }>(
      `/finance/users/${userId}/organization`
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertOrganizationBillingContact(
  orgId: string,
  contact: { name: string; email: string; phone?: string }
): Promise<void> {
  await backendApi.post(`/finance/organizations/${orgId}/billing-contact`, contact);
}

// ============================================================================
// STUDENT FEE SEARCH
// ============================================================================

export interface StudentFeeSearchResult {
  id: string;
  admission_number: string;
  status: string;
  profiles?: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
  } | null;
}

/**
 * Search students by name or admission number (for fee lookup)
 */
export async function searchStudentsForFees(
  searchTerm: string,
  limit = 10
): Promise<StudentFeeSearchResult[]> {
  const { data } = await backendApi.get<StudentFeeSearchResult[]>(
    '/finance/students/search',
    { params: { q: searchTerm, limit } }
  );
  return data;
}

/**
 * Fetch invoices for a student (with terms relation)
 */
export async function fetchStudentFeeInvoices(studentId: string) {
  const { data } = await backendApi.get(`/finance/students/${studentId}/invoices`);
  return data;
}

/**
 * Fetch payments by invoice IDs
 */
export async function fetchPaymentsByInvoiceIds(invoiceIds: string[]) {
  const { data } = await backendApi.get('/finance/payments/by-invoices', {
    params: { invoiceIds: invoiceIds.join(',') },
  });
  return data;
}

// ============================================================================
// INVOICE STUDENT PROFILE
// ============================================================================

/**
 * Fetch invoice with student profile (for receipt emails)
 */
export async function fetchInvoiceStudentProfile(invoiceId: string) {
  const { data } = await backendApi.get(`/finance/invoices/${invoiceId}/student-profile`);
  return data;
}

// ============================================================================
// RECEIPT VERIFICATION
// ============================================================================

/**
 * Verify a receipt (approve, reject, or flag)
 */
export async function verifyReceipt(
  receiptId: string,
  input: { status: string; notes: string; verifiedBy?: string }
): Promise<void> {
  await backendApi.patch(`/finance/receipts/${receiptId}/verify`, input);
}

/**
 * Check if a receipt number is unique within the tenant.
 * Routed through backend to enforce tenant isolation.
 */
export async function verifyReceiptUniquenessViaBackend(
  receiptNumber: string
): Promise<boolean> {
  const { data } = await backendApi.post<{ unique: boolean }>(
    '/finance/payments/verify-receipt',
    { receipt_number: receiptNumber }
  );
  return data.unique;
}

// ============================================================================
// DUPLICATE PAYMENT CHECK
// ============================================================================

export interface DuplicatePaymentResult {
  id: string;
  invoice_id: string | null;
  amount: number;
  transaction_id: string | null;
  status: string;
  created_at: string;
  invoices?: {
    id: string;
    invoice_number: string;
    students?: {
      profiles?: { full_name: string } | null;
    } | null;
  } | null;
}

/**
 * Check for duplicate payment by transaction ID and method
 */
export async function checkDuplicatePayment(
  transactionId: string,
  paymentMethod: string
): Promise<DuplicatePaymentResult | null> {
  try {
    const { data } = await backendApi.get<DuplicatePaymentResult | null>(
      '/finance/payments/check-duplicate',
      { params: { transactionId, paymentMethod } }
    );
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// PAYMENT PLANS WITH DETAILS
// ============================================================================

export interface PaymentPlanWithDetails {
  id: string;
  total_amount: number;
  status: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  installments: Array<{
    id: string;
    amount: number;
    due_date: string;
    status: string;
    paid_date: string | null;
  }>;
}

/**
 * Fetch payment plans with student and installment details
 */
export async function fetchPaymentPlansWithDetails(): Promise<PaymentPlanWithDetails[]> {
  const { data } = await backendApi.get<PaymentPlanWithDetails[]>(
    '/finance/payment-plans/detailed'
  );
  return data;
}

// ============================================================================
// PAYMENT HISTORY TIMELINE
// ============================================================================

export interface PaymentHistoryItem {
  id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  transaction_id: string;
  status: string;
}

/**
 * Fetch payment history for timeline display
 */
export async function fetchPaymentHistoryForTimeline(params: {
  studentId?: string;
  invoiceId?: string;
  limit?: number;
}): Promise<PaymentHistoryItem[]> {
  const { data } = await backendApi.get<PaymentHistoryItem[]>(
    '/finance/payments/history',
    { params }
  );
  return data;
}

// ============================================================================
// STUDENTS LIST (BASIC) FOR INVOICE CREATION
// ============================================================================

export interface StudentBasicInfo {
  id: string;
  admission_number: string;
  profiles?: { full_name: string } | null;
}

/**
 * Fetch basic students list for invoice creation dropdowns
 */
export async function fetchStudentsListBasic(): Promise<StudentBasicInfo[]> {
  const { data } = await backendApi.get<StudentBasicInfo[]>(
    '/finance/students/list-basic'
  );
  return data;
}

// ============================================================================
// BANK ACCOUNT BY ID
// ============================================================================

/**
 * Fetch a single bank account by ID
 */
export async function fetchBankAccountById(id: string): Promise<BankAccount> {
  const { data } = await backendApi.get<BankAccount>(`/finance/bank-accounts/${id}`);
  return data;
}

// ============================================================================
// CREATE BANK ACCOUNT
// ============================================================================

export interface CreateBankAccountInput {
  name: string;
  bank_name: string;
  account_number: string;
  account_type: string;
  currency: string;
  balance: number;
}

/**
 * Create a bank account manually
 */
export async function createBankAccountManual(
  input: CreateBankAccountInput
): Promise<BankAccount> {
  const { data } = await backendApi.post<BankAccount>('/finance/bank-accounts', input);
  return data;
}

// ============================================================================
// FINANCIAL REPORT BY TERM
// ============================================================================

export interface FinancialReportByTerm {
  totalExpected: number;
  totalCollected: number;
  totalOutstanding: number;
  collectionRate: string;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  invoices: Array<{
    id: string;
    total_amount: number;
    paid_amount: number;
    status: string;
    due_date: string;
    student_id: string;
    students?: {
      profiles?: { full_name: string } | null;
    } | null;
  }>;
}

/**
 * Fetch financial report data by term
 */
export async function fetchFinancialReportByTerm(
  termId: string
): Promise<FinancialReportByTerm> {
  const { data } = await backendApi.get<FinancialReportByTerm>(
    '/finance/reports/by-term',
    { params: { termId } }
  );
  return data;
}

// ============================================================================
// ACADEMIC YEARS BY SCHOOL
// ============================================================================

/**
 * Fetch academic years for a specific school
 */
export async function fetchAcademicYearsBySchool(
  schoolId: string
): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>('/academic/years', {
    params: { schoolId },
  });
  return data;
}

// ============================================================================
// FINANCE SUMMARY STATS (for dashboard cards)
// ============================================================================

export interface FinanceSummaryStats {
  totalRevenue: number;
  totalPending: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  totalOutstanding: number;
}

/**
 * Fetch finance summary stats for dashboard
 */
export async function fetchFinanceSummaryStats(): Promise<FinanceSummaryStats> {
  const { data } = await backendApi.get<FinanceSummaryStats>('/finance/summary-stats');
  return data;
}

// ============================================================================
// FEE REMINDERS
// ============================================================================

export interface FeeReminderRule {
  id: string;
  tenant_id: string;
  name: string;
  trigger_type: 'before_due' | 'on_due' | 'after_due';
  days_offset: number;
  message_template_id?: string;
  channels: string[];
  is_enabled: boolean;
  created_at: string;
}

export interface FeeReminderLog {
  id: string;
  rule_id: string;
  student_id: string;
  sent_at: string;
  channel: string;
  status: 'sent' | 'failed' | 'delivered';
  error?: string;
}

export interface FeeReminderStats {
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  delivery_rate: number;
}

export interface MessageTemplate {
  id: string;
  tenant_id: string;
  name: string;
  type: 'sms' | 'email' | 'whatsapp';
  subject?: string;
  body: string;
  variables: string[];
  is_default: boolean;
  created_at: string;
}

export async function fetchFeeReminderRules(): Promise<FeeReminderRule[]> {
  const { data } = await backendApi.get<FeeReminderRule[]>('/finance/fee-reminders/rules');
  return data;
}

export async function createFeeReminderRule(
  rule: Omit<FeeReminderRule, 'id' | 'tenant_id' | 'created_at'>
): Promise<FeeReminderRule> {
  const { data } = await backendApi.post<FeeReminderRule>('/finance/fee-reminders/rules', rule);
  return data;
}

export async function updateFeeReminderRule(
  ruleId: string,
  updates: Partial<FeeReminderRule>
): Promise<FeeReminderRule> {
  const { data } = await backendApi.patch<FeeReminderRule>(
    `/finance/fee-reminders/rules/${ruleId}`,
    updates
  );
  return data;
}

export async function deleteFeeReminderRule(ruleId: string): Promise<void> {
  await backendApi.delete(`/finance/fee-reminders/rules/${ruleId}`);
}

export async function toggleFeeReminderRule(
  ruleId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(`/finance/fee-reminders/rules/${ruleId}/toggle`, { enabled });
}

export async function fetchFeeReminderLogs(
  ruleId?: string,
  limit = 100
): Promise<FeeReminderLog[]> {
  const { data } = await backendApi.get<FeeReminderLog[]>('/finance/fee-reminders/logs', {
    params: { ruleId, limit },
  });
  return data;
}

export async function fetchFeeReminderStats(): Promise<FeeReminderStats> {
  const { data } = await backendApi.get<FeeReminderStats>('/finance/fee-reminders/stats');
  return data;
}

export async function fetchMessageTemplates(
  type?: 'sms' | 'email' | 'whatsapp'
): Promise<MessageTemplate[]> {
  const { data } = await backendApi.get<MessageTemplate[]>('/finance/message-templates', {
    params: type ? { type } : undefined,
  });
  return data;
}

export async function createMessageTemplate(
  template: Omit<MessageTemplate, 'id' | 'tenant_id' | 'created_at'>
): Promise<MessageTemplate> {
  const { data } = await backendApi.post<MessageTemplate>('/finance/message-templates', template);
  return data;
}

export async function updateMessageTemplate(
  templateId: string,
  updates: Partial<MessageTemplate>
): Promise<MessageTemplate> {
  const { data } = await backendApi.patch<MessageTemplate>(
    `/finance/message-templates/${templateId}`,
    updates
  );
  return data;
}

export async function deleteMessageTemplate(templateId: string): Promise<void> {
  await backendApi.delete(`/finance/message-templates/${templateId}`);
}

export async function triggerFeeReminders(
  ruleId?: string
): Promise<{ triggered: number; errors: number }> {
  const { data } = await backendApi.post<{ triggered: number; errors: number }>(
    '/finance/fee-reminders/trigger',
    { ruleId }
  );
  return data;
}

// ============================================================================
// PAYMENT PLANS
// ============================================================================

export interface PaymentPlan {
  id: string;
  tenant_id: string;
  student_id: string;
  total_amount: number;
  installments: number;
  payment_schedule: Array<{
    due_date: string;
    amount: number;
    status: 'pending' | 'paid' | 'overdue';
  }>;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
}

export async function fetchPaymentPlans(studentId?: string): Promise<PaymentPlan[]> {
  const { data } = await backendApi.get<PaymentPlan[]>('/finance/payment-plans', {
    params: studentId ? { studentId } : undefined,
  });
  return data;
}

export async function createPaymentPlan(
  plan: Omit<PaymentPlan, 'id' | 'tenant_id' | 'created_at'>
): Promise<PaymentPlan> {
  const { data } = await backendApi.post<PaymentPlan>('/finance/payment-plans', plan);
  return data;
}

export async function updatePaymentPlanProgress(
  planId: string,
  installmentIndex: number,
  status: 'paid'
): Promise<PaymentPlan> {
  const { data } = await backendApi.patch<PaymentPlan>(
    `/finance/payment-plans/${planId}/installments/${installmentIndex}`,
    { status }
  );
  return data;
}
