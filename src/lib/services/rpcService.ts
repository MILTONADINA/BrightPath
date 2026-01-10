/**
 * RPC Service - Abstracts Supabase RPC operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/integrations/supabase/client";

/**
 * Initialize tenant for standalone school signup
 */
export async function initializeTenantForSignup(params: {
  schoolName: string;
  countryCode: string;
  currency: string;
  schoolType: string;
  fullName: string;
  email: string;
}) {
  const { data, error } = await supabase.rpc("initialize_tenant_for_signup", {
    p_school_name: params.schoolName,
    p_country_code: params.countryCode,
    p_currency: params.currency,
    p_school_type: params.schoolType,
    p_full_name: params.fullName,
    p_email: params.email,
  });
  if (error) throw error;
  return data;
}

/**
 * Initialize tenant for group/organization signup
 */
export async function initializeTenantForGroupSignup(params: {
  organizationName: string;
  countryCode: string;
  currency: string;
  fullName: string;
  email: string;
}) {
  const { data, error } = await supabase.rpc("initialize_tenant_for_group_signup", {
    p_organization_name: params.organizationName,
    p_country_code: params.countryCode,
    p_currency: params.currency,
    p_full_name: params.fullName,
    p_email: params.email,
  });
  if (error) throw error;
  return data;
}

/**
 * Create payment plan with installments
 */
export async function createPaymentPlanWithInstallments(params: {
  studentId: string;
  totalAmount: number;
  installmentsCount: number;
  frequency: string;
  startDate: string;
  currency: string;
}) {
  const { data, error } = await supabase.rpc("create_payment_plan_with_installments", {
    p_student_id: params.studentId,
    p_total_amount: params.totalAmount,
    p_installments_count: params.installmentsCount,
    p_frequency: params.frequency,
    p_start_date: params.startDate,
    p_currency: params.currency,
  });
  if (error) throw error;
  return data;
}

/**
 * Verify receipt uniqueness
 */
export async function verifyReceiptUniqueness(receiptNumber: string): Promise<boolean> {
  // Type assertion needed as this RPC may not be in generated types
  const { data, error } = await (supabase.rpc as CallableFunction)("verify_receipt_uniqueness", {
    p_receipt_number: receiptNumber,
  });
  if (error) throw error;
  return data as boolean;
}
