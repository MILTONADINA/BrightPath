/**
 * Test Data Generator Utilities - Backend-First Architecture
 * Provides functions to generate realistic test data for development and testing
 */

import { supabase } from "@/integrations/supabase/client"; // For auth only
import { backendApi } from "@/lib/api/backendApi";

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

  // Dev-only test-data generator. The `/students/create-with-profile` RPC route
  // does not exist on the backend (404), and seeding fake students must never
  // run against a production tenant. Gate the whole generator to non-production
  // builds so it cannot fire in prod.
  if (import.meta.env.PROD) {
    throw new Error(
      'createTestStudents is a development-only utility and is disabled in production',
    );
  }

  for (let i = 0; i < count; i++) {
    try {
      const studentData = generateTestStudent(i);

      await backendApi.post('/students/create-with-profile', studentData);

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
  const { data } = await backendApi.post('/assessments', {
    name,
    course_id: courseId,
    class_id: classId,
    term_id: termId,
    assessment_type: 'exam',
    date: new Date().toISOString().split('T')[0],
    total_marks: totalMarks,
    passing_marks: totalMarks * 0.5,
    status: 'draft',
  });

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
    };
  });

  // Use backend API for bulk grade insertion
  await backendApi.post('/grades/bulk', { grades });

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

      const items = feeProfileIds.map(feeProfileId => ({
        fee_profile_id: feeProfileId,
        description: 'Test Fee Item',
        amount: totalAmount / feeProfileIds.length,
      }));

      await backendApi.post('/finance/invoices', {
        invoice_number: invoiceNumber,
        student_id: studentId,
        term_id: termId,
        total_amount: totalAmount,
        paid_amount: 0,
        status: 'pending',
        due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        items,
      });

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

  await backendApi.delete('/admin/test-data/cleanup', {
    data: { confirmationText }
  });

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
  if (/[<>'"();]/.test(cleaned) || cleaned.toLowerCase().includes('script') || cleaned.toLowerCase().includes('drop') || cleaned.toLowerCase().includes('union')) {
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
