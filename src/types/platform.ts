/**
 * Platform and Subscription Types
 * Type definitions for subscription plans, addons, and platform features
 */

import { Database } from '@/integrations/supabase/types';

// Plan Template Types
export interface PlanTemplate {
  id: string;
  name: string;
  description?: string | null;
  tier: string;
  base_price: number;
  currency: string;
  billing_cycle: 'monthly' | 'yearly';
  max_institutions: number;
  max_students: number;
  max_staff: number;
  max_storage_gb: number;
  base_countries?: string[] | null;
  pricing_tiers?: PricingTier[] | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PricingTier {
  min_seats: number;
  max_seats?: number | null;
  price_per_seat: number;
}

export interface AddonCatalog {
  id: string;
  name: string;
  description?: string | null;
  addon_type: string;
  base_price: number;
  currency: string;
  billing_cycle: 'monthly' | 'yearly';
  unit?: string | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlanInstance {
  id: string;
  tenant_id: string;
  plan_template_id: string;
  name: string;
  description?: string | null;
  tier: string;
  base_price: number;
  currency: string;
  billing_cycle: 'monthly' | 'yearly';
  max_institutions: number;
  max_students: number;
  max_staff: number;
  max_storage_gb: number;
  base_countries?: string[] | null;
  pricing_tiers?: PricingTier[] | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// Transfer Request Types
export interface TransferRequest {
  id: string;
  tenant_id: string;
  from_school_id: string;
  to_school_id: string;
  principal_id: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  comments?: string | null;
}

export interface TransferRequestRow extends TransferRequest {
  from_school?: {
    name: string;
  } | null;
  to_school?: {
    name: string;
  } | null;
  principal?: {
    profiles?: {
      full_name: string;
    } | null;
  } | null;
}

// Integration Settings Types
export interface MpesaSettings {
  id: string;
  tenant_id: string;
  shortcode?: string | null;
  consumer_key?: string | null;
  consumer_secret?: string | null;
  passkey?: string | null;
  is_sandbox?: boolean;
  is_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SMSSettings {
  id: string;
  tenant_id: string;
  provider?: string | null;
  api_key?: string | null;
  api_secret?: string | null;
  sender_id?: string | null;
  is_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppSettings {
  id: string;
  tenant_id: string;
  phone_number_id?: string | null;
  access_token?: string | null;
  verify_token?: string | null;
  is_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

// Payment Gateway Types
export interface PaymentGateway {
  id: string;
  tenant_id: string;
  provider: string;
  config: Record<string, unknown>;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentTransaction {
  id: string;
  payment_id: string;
  gateway: string;
  transaction_ref: string;
  amount: number;
  status: string;
  created_at: string;
}

// OTP Types
export interface OTPCode {
  id: string;
  code: string;
  user_id: string;
  purpose: string;
  expires_at: string;
  used: boolean;
  created_at: string;
}

// Fee Structure Types
export interface FeeStructure {
  id: string;
  name: string;
  amount: number;
  frequency: string;
  is_active: boolean;
  academic_year_id?: string | null;
  created_at: string;
  updated_at: string;
}

// Department Types
export interface DepartmentWithType {
  id: string;
  name: string;
  code: string;
  type?: 'academic' | 'administrative';
  tags?: string[];
}

// Assessment Types
export interface AssessmentRow {
  id: string;
  name: string;
  assessment_type: string;
  date?: string | null;
  total_marks?: number | null;
  status: string;
  class_sections?: {
    name: string;
  } | null;
  courses?: {
    code: string;
  } | null;
}

// Grade Status
export type GradeStatus = 'draft' | 'submitted' | 'verified' | 'released';

// Library Types
export interface LibraryBook {
  id: string;
  title: string;
  author?: string | null;
  isbn?: string | null;
  category?: string | null;
  total_copies: number;
  available_copies: number;
  created_at: string;
  updated_at: string;
}

// User Role Types
export interface UserRole {
  role: string;
  school_id?: string | null;
}

// School Types
export interface SchoolWithInstitutionLevel {
  id: string;
  name: string;
  institution_level?: string | null;
}

// Currency Info
export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

// Education Info
export interface EducationInfo {
  levels: string[];
  terms_per_year: number;
  academic_year_start_month: number;
}

// Institution Multipliers
export interface InstitutionMultipliers {
  primary?: number;
  secondary?: number;
  tvet?: number;
  university?: number;
}

// Multi-School Config
export interface MultiSchoolConfig {
  base_price: number;
  per_school_price: number;
}

// Annual Config
export interface AnnualConfig {
  discount_percentage: number;
}

