/**
 * Type Helpers for Supabase Database
 * Provides convenient type aliases for commonly used database types
 */

import type { Database } from "@/integrations/supabase/types";

// ============================================
// Table Row Types
// ============================================
export type Student = Database["public"]["Tables"]["students"]["Row"];
export type StudentInsert = Database["public"]["Tables"]["students"]["Insert"];
export type StudentUpdate = Database["public"]["Tables"]["students"]["Update"];

export type Staff = Database["public"]["Tables"]["staff"]["Row"];
export type StaffInsert = Database["public"]["Tables"]["staff"]["Insert"];
export type StaffUpdate = Database["public"]["Tables"]["staff"]["Update"];

export type Payment = Database["public"]["Tables"]["payments"]["Row"];
export type PaymentInsert = Database["public"]["Tables"]["payments"]["Insert"];
export type PaymentUpdate = Database["public"]["Tables"]["payments"]["Update"];

export type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
export type InvoiceInsert = Database["public"]["Tables"]["invoices"]["Insert"];
export type InvoiceUpdate = Database["public"]["Tables"]["invoices"]["Update"];

export type Receipt = Database["public"]["Tables"]["receipts"]["Row"];
export type ReceiptInsert = Database["public"]["Tables"]["receipts"]["Insert"];
export type ReceiptUpdate = Database["public"]["Tables"]["receipts"]["Update"];

export type Department = Database["public"]["Tables"]["departments"]["Row"];
export type DepartmentInsert = Database["public"]["Tables"]["departments"]["Insert"];
export type DepartmentUpdate = Database["public"]["Tables"]["departments"]["Update"];

export type ClassSection = Database["public"]["Tables"]["class_sections"]["Row"];
export type ClassSectionInsert = Database["public"]["Tables"]["class_sections"]["Insert"];
export type ClassSectionUpdate = Database["public"]["Tables"]["class_sections"]["Update"];

export type Enrollment = Database["public"]["Tables"]["student_enrollments"]["Row"];
export type EnrollmentInsert = Database["public"]["Tables"]["student_enrollments"]["Insert"];
export type EnrollmentUpdate = Database["public"]["Tables"]["student_enrollments"]["Update"];

export type Grade = Database["public"]["Tables"]["grades"]["Row"];
export type GradeInsert = Database["public"]["Tables"]["grades"]["Insert"];
export type GradeUpdate = Database["public"]["Tables"]["grades"]["Update"];

export type Attendance = Database["public"]["Tables"]["attendance"]["Row"];
export type AttendanceInsert = Database["public"]["Tables"]["attendance"]["Insert"];
export type AttendanceUpdate = Database["public"]["Tables"]["attendance"]["Update"];

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type ProfileInsert = Database["public"]["Tables"]["profiles"]["Insert"];
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

// ============================================
// Enum Types
// ============================================
export type PaymentMethod = Database["public"]["Enums"]["payment_method"];
export type PaymentStatus = Database["public"]["Enums"]["payment_status"];
export type InvoiceStatus = Database["public"]["Enums"]["invoice_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];
export type AssessmentStatus = Database["public"]["Enums"]["assessment_status"];
export type BillingCadence = Database["public"]["Enums"]["billing_cadence"];
export type BillingCycle = Database["public"]["Enums"]["billing_cycle"];
export type DelegationPermission = Database["public"]["Enums"]["delegation_permission"];
export type FeatureType = Database["public"]["Enums"]["feature_type"];
export type InstitutionLevel = Database["public"]["Enums"]["institution_level"];
export type PlanStatus = Database["public"]["Enums"]["plan_status"];
export type PlanTier = Database["public"]["Enums"]["plan_tier"];

// ============================================
// Common Query Result Patterns
// ============================================

/**
 * Helper type for adding relations to a base type
 */
export type WithRelation<T, K extends string, R> = T & {
  [P in K]: R | null;
};

/**
 * Student with profile relation
 */
export interface StudentWithProfile extends Student {
  profiles: Profile | null;
}

/**
 * Staff with profile relation
 */
export interface StaffWithProfile extends Staff {
  profiles: Profile | null;
}

/**
 * Payment with invoice relation
 */
export interface PaymentWithInvoice extends Payment {
  invoices: Invoice | null;
}

/**
 * Invoice with student relation
 */
export interface InvoiceWithStudent extends Invoice {
  students: Student | null;
}

/**
 * Grade with assessment relation
 */
export interface GradeWithAssessment extends Grade {
  assessments: {
    id: string;
    title: string;
    total_marks: number;
  } | null;
}

// ============================================
// Json Type Helpers
// ============================================

/**
 * Type-safe Json type from Supabase
 */
export type Json = Database["public"]["Tables"]["profiles"]["Row"]["metadata"];

/**
 * Helper to convert Record to Json
 */
export function toJson(obj: Record<string, unknown>): Json {
  // Type-safe conversion: Json is a union type that includes Record<string, unknown>
  return obj as Json;
}

/**
 * Helper to convert Json to Record
 */
export function fromJson<T = Record<string, unknown>>(json: Json): T {
  // Type-safe conversion: Json can be safely cast to T
  return json as T;
}

// ============================================
// Query Type Helpers
// ============================================

/**
 * Standard query result type
 */
export interface QueryResult<T> {
  data: T | null;
  error: Error | null;
}

/**
 * Array query result type
 */
export interface QueryArrayResult<T> {
  data: T[] | null;
  error: Error | null;
}

/**
 * Count query result
 */
export interface CountResult {
  count: number | null;
  error: Error | null;
}

