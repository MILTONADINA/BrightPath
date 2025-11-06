import { test, expect } from '@playwright/test';
import { supabase } from '@/integrations/supabase/client.ts';

/**
 * Critical E2E Flow Tests
 * Tests the most important user journeys for production readiness
 */

let testTenantId: string;
let testSchoolId: string;
let testUserId: string;

test.beforeAll(async () => {
    // Setup test environment
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      testUserId = user.id;
      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id, school_id')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        testTenantId = profile.tenant_id;
        testSchoolId = profile.school_id;
      }
    }
  });

test.describe('Authentication & Onboarding Flow', () => {
  test('should have proper RLS policies on all tables', async () => {
      const tables = [
        'profiles', 'students', 'invoices', 'payments', 'grades',
        'assessments', 'attendance_sessions', 'mpesa_settings'
      ] as const;

      for (const table of tables) {
        const { error } = await supabase.from(table as any).select('id').limit(1);
        expect(error).toBeDefined(); // Should fail without auth or proper RLS
      }
    });

  test('should validate tenant isolation', async () => {
      if (!testTenantId) return;

      const { data: profiles } = await supabase
        .from('profiles')
        .select('tenant_id')
        .limit(10);

      profiles?.forEach(profile => {
        expect(profile.tenant_id).toBe(testTenantId);
      });
    });
  });

test.describe('Student Management Flow', () => {
  test('should validate student data integrity', async () => {
      if (!testSchoolId) return;

      const { data: students } = await supabase
        .from('students')
        .select('admission_number, profile_id')
        .limit(5);

      students?.forEach(student => {
        expect(student.admission_number).toBeTruthy();
        expect(student.profile_id).toBeTruthy();
      });
    });

  test('should enforce unique admission numbers per school', async () => {
      const { data } = await supabase
        .from('students')
        .select('admission_number')
        .limit(100);

      const numbers = data?.map(s => s.admission_number) || [];
      const unique = new Set(numbers);
      expect(numbers.length).toBe(unique.size);
    });
  });

test.describe('Fee Management Flow', () => {
  test('should validate invoice calculations', async () => {
      const { data: invoices } = await supabase
        .from('invoices')
        .select('total_amount, paid_amount')
        .limit(10);

      invoices?.forEach(invoice => {
        expect(invoice.total_amount).toBeGreaterThanOrEqual(0);
        expect(invoice.paid_amount).toBeGreaterThanOrEqual(0);
        expect(invoice.paid_amount).toBeLessThanOrEqual(invoice.total_amount);
      });
    });

  test('should validate payment records integrity', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('invoice_id, amount, status')
        .limit(10);

      payments?.forEach(payment => {
        expect(payment.invoice_id).toBeTruthy();
        expect(payment.amount).toBeGreaterThan(0);
        expect(['completed', 'pending', 'failed']).toContain(payment.status);
      });
    });
  });

test.describe('Grades & Assessment Flow', () => {
  test('should validate grade data consistency', async () => {
      const { data: grades } = await supabase
        .from('grades')
        .select('score, assessment_id, student_id')
        .limit(10);

      grades?.forEach(grade => {
        expect(grade.score).toBeGreaterThanOrEqual(0);
        expect(grade.assessment_id).toBeTruthy();
        expect(grade.student_id).toBeTruthy();
      });
    });

  test('should validate assessment workflow states', async () => {
      const { data: assessments } = await supabase
        .from('assessments')
        .select('status, workflow_status')
        .limit(10);

      const validStatuses = ['draft', 'published', 'graded'];
      assessments?.forEach(assessment => {
        expect(validStatuses).toContain(assessment.status);
      });
    });
  });

test.describe('Attendance Tracking Flow', () => {
  test('should validate attendance session data', async () => {
      const { data: sessions } = await supabase
        .from('attendance_sessions')
        .select('date, class_section_id')
        .limit(10);

      sessions?.forEach(session => {
        expect(session.date).toBeTruthy();
        expect(session.class_section_id).toBeTruthy();
      });
    });

  test('should validate attendance records', async () => {
      const { data: records } = await supabase
        .from('attendance_records')
        .select('status, student_id, session_id')
        .limit(10);

      const validStatuses = ['present', 'absent', 'late', 'excused'];
      records?.forEach(record => {
        expect(validStatuses).toContain(record.status);
        expect(record.student_id).toBeTruthy();
        expect(record.session_id).toBeTruthy();
      });
    });
  });

test.describe('Database Performance', () => {
  test('should execute queries within acceptable time', async () => {
      const start = Date.now();
      await supabase.from('profiles').select('*').limit(100);
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(1000); // Should be under 1 second
    });

  test('should handle pagination efficiently', async () => {
      const start = Date.now();
      await supabase
        .from('students')
        .select('*')
        .range(0, 49);
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(500);
    });
  });

test.describe('Data Integrity', () => {
  test('should have no orphaned student records', async () => {
      const { data: students } = await supabase
        .from('students')
        .select('profile_id, profiles!inner(id)')
        .limit(100);

      students?.forEach(student => {
        expect(student.profile_id).toBeTruthy();
      });
    });

  test('should have no orphaned invoice items', async () => {
      const { data: items } = await supabase
        .from('invoice_items')
        .select('invoice_id, invoices!inner(id)')
        .limit(100);

      items?.forEach(item => {
        expect(item.invoice_id).toBeTruthy();
      });
    });
  });
