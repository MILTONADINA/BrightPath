/**
 * Test Data Generator Utilities
 * Provides functions to generate realistic test data for development and testing
 */

import { supabase } from "@/integrations/supabase/client";

export interface TestStudentData {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  admission_number: string;
  admission_date: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
  guardian_relationship: string;
}

const FIRST_NAMES_MALE = ["John", "James", "David", "Michael", "Brian", "Kevin", "Peter", "Paul", "Moses", "Daniel"];
const FIRST_NAMES_FEMALE = ["Mary", "Jane", "Grace", "Sarah", "Lucy", "Ann", "Rose", "Faith", "Joy", "Ruth"];
const LAST_NAMES = ["Mwangi", "Kamau", "Otieno", "Ochieng", "Wanjiru", "Njoroge", "Mutua", "Kimani", "Wafula", "Omondi"];

const GUARDIAN_RELATIONSHIPS = ["Father", "Mother", "Guardian", "Uncle", "Aunt", "Grandfather", "Grandmother"];

/**
 * Generate a random test student
 */
export function generateTestStudent(index: number): TestStudentData {
  const isMale = Math.random() > 0.5;
  const firstName = isMale
    ? FIRST_NAMES_MALE[Math.floor(Math.random() * FIRST_NAMES_MALE.length)]
    : FIRST_NAMES_FEMALE[Math.floor(Math.random() * FIRST_NAMES_FEMALE.length)];
  const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
  const fullName = `${firstName} ${lastName}`;

  const year = 2010 + Math.floor(Math.random() * 8); // Ages 7-14
  const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
  const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
  const dateOfBirth = `${year}-${month}-${day}`;

  const admissionYear = new Date().getFullYear();
  const admissionNumber = `STU${admissionYear}${String(index + 1).padStart(4, '0')}`;

  const guardianFirstName = isMale ? FIRST_NAMES_MALE[0] : FIRST_NAMES_FEMALE[0];
  const guardianName = `${guardianFirstName} ${lastName}`;
  const guardianRelationship = GUARDIAN_RELATIONSHIPS[Math.floor(Math.random() * GUARDIAN_RELATIONSHIPS.length)];

  return {
    full_name: fullName,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@testschool.com`,
    phone: `+2547${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`,
    date_of_birth: dateOfBirth,
    gender: isMale ? "Male" : "Female",
    admission_number: admissionNumber,
    admission_date: new Date().toISOString().split('T')[0],
    guardian_name: guardianName,
    guardian_phone: `+2547${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`,
    guardian_email: `${guardianFirstName.toLowerCase()}.${lastName.toLowerCase()}@parent.com`,
    guardian_relationship: guardianRelationship,
  };
}

/**
 * Create multiple test students
 */
export async function createTestStudents(count: number, onProgress?: (current: number, total: number) => void) {
  const results = {
    success: [] as string[],
    failed: [] as { index: number; error: string }[],
  };

  for (let i = 0; i < count; i++) {
    try {
      const studentData = generateTestStudent(i);

      const { data, error } = await supabase.rpc('create_student_with_profile', {
        p_full_name: studentData.full_name,
        p_email: studentData.email,
        p_phone: studentData.phone,
        p_date_of_birth: studentData.date_of_birth,
        p_gender: studentData.gender,
        p_admission_number: studentData.admission_number,
        p_admission_date: studentData.admission_date,
        p_guardian_name: studentData.guardian_name,
        p_guardian_phone: studentData.guardian_phone,
        p_guardian_email: studentData.guardian_email,
        p_guardian_relationship: studentData.guardian_relationship,
        p_medical_info: null,
      });

      if (error) throw error;

      results.success.push(studentData.full_name);
      if (onProgress) onProgress(i + 1, count);

    } catch (error) {
      results.failed.push({
        index: i,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return results;
}

/**
 * Generate test assessment data
 */
export async function createTestAssessment(
  name: string,
  courseId: string,
  classId: string,
  termId: string,
  totalMarks: number = 100
) {
  const { data, error } = await supabase
    .from('assessments')
    .insert({
      name,
      course_id: courseId,
      class_id: classId,
      term_id: termId,
      assessment_type: 'exam',
      date: new Date().toISOString().split('T')[0],
      total_marks: totalMarks,
      passing_marks: totalMarks * 0.5,
      status: 'draft',
    })
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('Failed to create assessment. You may not have permission.');
  }
  return data;
}

/**
 * Generate random grades for an assessment
 */
export async function generateTestGrades(assessmentId: string, studentIds: string[], totalMarks: number = 100) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile) throw new Error("Profile not found");

  const grades = studentIds.map(studentId => {
    // Generate realistic grade distribution
    const random = Math.random();
    let score: number;

    if (random < 0.1) {
      // 10% excellent (90-100)
      score = 90 + Math.floor(Math.random() * 11);
    } else if (random < 0.3) {
      // 20% very good (80-89)
      score = 80 + Math.floor(Math.random() * 10);
    } else if (random < 0.6) {
      // 30% good (70-79)
      score = 70 + Math.floor(Math.random() * 10);
    } else if (random < 0.85) {
      // 25% average (60-69)
      score = 60 + Math.floor(Math.random() * 10);
    } else {
      // 15% below average (40-59)
      score = 40 + Math.floor(Math.random() * 20);
    }

    return {
      assessment_id: assessmentId,
      student_id: studentId,
      score: Math.min(score, totalMarks),
      submitted_at: new Date().toISOString(),
      tenant_id: profile.tenant_id,
    };
  });

  // Use Edge Function for bulk grade insertion (test data only)
  const { error } = await supabase.functions.invoke('seed-production-test-data', {
    body: { type: 'grades', data: grades }
  });
  if (error) throw error;

  return grades.length;
}

/**
 * Generate test invoices for students
 */
export async function generateTestInvoices(studentIds: string[], termId: string, feeProfileIds: string[]) {
  const results = {
    success: 0,
    failed: 0,
  };

  for (const studentId of studentIds) {
    try {
      const invoiceNumber = `INV${new Date().getFullYear()}${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
      const totalAmount = Math.floor(Math.random() * 50000) + 10000; // 10,000 - 60,000

      const { data: invoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert({
          invoice_number: invoiceNumber,
          student_id: studentId,
          term_id: termId,
          total_amount: totalAmount,
          paid_amount: 0,
          status: 'pending',
          due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
        })
        .select()
        .maybeSingle();

      if (invoiceError) throw invoiceError;
      if (!invoice) {
        throw new Error('Failed to create test invoice. You may not have permission.');
      }

      // Add invoice items
      const items = feeProfileIds.map(feeProfileId => ({
        invoice_id: invoice.id,
        fee_profile_id: feeProfileId,
        description: 'Test Fee Item',
        amount: totalAmount / feeProfileIds.length,
      }));

      // Use Edge Function for invoice items (test data only)
      const { error: itemsError } = await supabase.functions.invoke('seed-production-test-data', {
        body: { type: 'invoice_items', data: items }
      });
      if (itemsError) throw itemsError;

      results.success++;
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error('Failed to create invoice:', error);
      results.failed++;
    }
  }

  return results;
}

/**
 * Clean up test data (use with caution!)
 */
export async function cleanupTestData(confirmationText: string) {
  if (confirmationText !== 'DELETE ALL TEST DATA') {
    throw new Error('Invalid confirmation text. Data not deleted.');
  }

  // Delete test students (those created by test data generator)
  const { error: studentsError } = await supabase
    .from('students')
    .delete()
    .ilike('admission_number', 'STU%TEST%');

  if (studentsError) throw studentsError;

  // Delete test invoices
  const { error: invoicesError } = await supabase
    .from('invoices')
    .delete()
    .ilike('invoice_number', 'INV%TEST%');

  if (invoicesError) throw invoicesError;

  return { success: true, message: 'Test data cleaned up successfully' };
}

/**
 * Validation utilities
 */
export function validatePhone(phone: string): boolean {
  // Simple phone validation for Kenya format: +254 followed by 9 digits (total 13 after +)
  // Reject SQL injection, XSS, and invalid formats
  const cleaned = phone.replace(/[\s\-()]/g, '');

  // Reject malicious patterns
  if (/[<>'";()]/.test(cleaned) || cleaned.toLowerCase().includes('script') || cleaned.toLowerCase().includes('drop') || cleaned.toLowerCase().includes('union')) {
    return false;
  }

  // Kenya format: +254 followed by exactly 9 digits (must start with 7 or 1)
  const kenyaPhoneRegex = /^\+254[17]\d{8}$/;
  return kenyaPhoneRegex.test(cleaned);
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validateAdmissionNumber(admissionNumber: string): boolean {
  // Format: STUYEARXXXX (e.g., STU20240001)
  const regex = /^STU\d{8}$/;
  return regex.test(admissionNumber);
}
