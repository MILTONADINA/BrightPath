/**
 * Tests for parent.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AxiosHeaders } from 'axios';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  summaryPayment,
  summaryStudentId,
  validStudentFinancialSummary,
} from '@/tests/fixtures/student-financial-summary';
import {
  fetchParentChildren,
  fetchChildGrades,
  fetchChildFees,
  fetchParentMessages,
  fetchParentProfile,
  fetchNotificationPreferences,
  updateParentProfile,
  updateNotificationPreferences,
  fetchParentTerms,
  fetchParentGradesForTerm,
  fetchParentalConsents,
  updateConsentResponse,
  fetchParentLinkedStudents,
  fetchConsentRecords,
  grantConsent,
  fetchStudentClassInfo,
  fetchPrincipal,
  fetchChildFeesDetails,
  fetchChildInvoices,
  fetchChildPayments,
  fetchCurrentTerm,
  fetchParentLinkedChildrenActive,
  fetchChildAttendanceForMonth,
  fetchPaymentReceipts,
  generateReportCard,
  fetchStudentGradesCard,
  fetchStudentAttendanceStats,
  fetchStudentInvoices,
  fetchStudentPayments,
  fetchStudentSubjectPerformance,
} from '@/lib/api/parent';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);

describe('Parent API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // PARENT DASHBOARD
  // ==========================================================================

  describe('fetchParentChildren', () => {
    it('should fetch parent children', async () => {
      const children = [{ id: 'c-1', student_id: 'stu-1', full_name: 'Alice' }];
      mockGet.mockResolvedValue({ data: children } as any);

      const result = await fetchParentChildren('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/parent-1/children');
      expect(result).toEqual(children);
    });
  });

  describe('fetchChildGrades', () => {
    it('should fetch child grades', async () => {
      const grades = [{ id: 'g-1', subject_name: 'Math', marks_obtained: 85 }];
      mockGet.mockResolvedValue({ data: grades } as any);

      const result = await fetchChildGrades('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/grades/student/stu-1', { params: { limit: 100 } });
      expect(result).toEqual(grades);
    });
  });

  describe('fetchChildFees', () => {
    it('should fetch child fees', async () => {
      const fees = [{ id: 'f-1', amount: 5000, status: 'paid' }];
      mockGet.mockResolvedValue({ data: fees } as any);

      const result = await fetchChildFees('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/finance/students/stu-1/fees', {
        params: { limit: 100 },
      });
      expect(result).toEqual(fees);
    });
  });

  describe('fetchParentMessages', () => {
    // F-059: hit the real /communication/messages route (no /inbox alias) and
    // send the folder predicate before the server applies its cap.
    it('requests a server-filtered inbox before the 50-row cap', async () => {
      const messages = [
        { id: 'm-1', subject: 'Hello', sender_id: 'someone' },
        { id: 'm-2', subject: 'Mine', sender_id: 'parent-1' },
      ];
      mockGet.mockResolvedValue({ data: messages } as any);

      const result = await fetchParentMessages('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
        params: { limit: 50, folder: 'inbox' },
      });
      expect((result as Array<{ id: string }>).map((m) => m.id)).toEqual(['m-1', 'm-2']);
    });

    it('never calls the non-existent /messages/inbox route (F-059)', async () => {
      mockGet.mockResolvedValue({ data: [] } as any);
      await fetchParentMessages('parent-1');
      const url = mockGet.mock.calls[0][0] as string;
      expect(url).not.toContain('/inbox');
    });
  });

  // ==========================================================================
  // PARENT PROFILE
  // ==========================================================================

  describe('fetchParentProfile', () => {
    it('should fetch parent profile', async () => {
      const profile = { id: 'u-1', full_name: 'Jane Doe', email: 'jane@test.com' };
      mockGet.mockResolvedValue({ data: profile } as any);

      const result = await fetchParentProfile('u-1');

      expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
      expect(result).toEqual(profile);
    });

    it('should return null when profile not found', async () => {
      mockGet.mockResolvedValue({ data: null } as any);

      const result = await fetchParentProfile('u-missing');
      expect(result).toBeNull();
    });
  });

  describe('fetchNotificationPreferences', () => {
    it('should fetch notification preferences', async () => {
      const prefs = { user_id: 'u-1', email_enabled: true, sms_enabled: false };
      mockGet.mockResolvedValue({ data: prefs } as any);

      const result = await fetchNotificationPreferences('u-1');

      expect(mockGet).toHaveBeenCalledWith('/users/me/notification-preferences');
      expect(result).toEqual(prefs);
    });
  });

  describe('updateParentProfile', () => {
    it('should update parent profile', async () => {
      mockPatch.mockResolvedValue({} as any);

      await updateParentProfile('u-1', { full_name: 'Jane Smith', phone: '+254700000000' });

      // Self-update: the backend derives the target user from the JWT, so the
      // canonical route is PATCH /users/me/profile.
      expect(mockPatch).toHaveBeenCalledWith('/users/me/profile', {
        full_name: 'Jane Smith',
        phone: '+254700000000',
      });
    });
  });

  describe('updateNotificationPreferences', () => {
    it('should update notification preferences', async () => {
      mockPost.mockResolvedValue({} as any);
      const prefs = {
        email_notifications: true,
        sms_notifications: false,
        whatsapp_notifications: true,
        marketing_emails: false,
        photo_consent: true,
        data_sharing_consent: false,
      };

      await updateNotificationPreferences('u-1', 'tenant-1', prefs);

      expect(mockPost).toHaveBeenCalledWith('/users/u-1/notification-preferences', prefs);
    });
  });

  // ==========================================================================
  // PARENT GRADES PAGE
  // ==========================================================================

  describe('fetchParentTerms', () => {
    it('should fetch terms', async () => {
      const terms = [{ id: 't-1', name: 'Term 1', number: 1, is_current: true }];
      mockGet.mockResolvedValue({ data: { data: terms } } as any);

      const result = await fetchParentTerms();

      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
      expect(result).toEqual(terms);
    });

    it('should accept optional tenantId', async () => {
      mockGet.mockResolvedValue({ data: { data: [] } } as any);

      await fetchParentTerms('tenant-1');

      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
    });
  });

  describe('fetchParentGradesForTerm', () => {
    // F-009: canonical route /grades/student/:id (no /detailed alias exists);
    // the route returns the enriched assessments{terms} shape.
    it('should fetch grades for a student and term from the canonical route', async () => {
      const grades = [{ id: 'g-1', marks_obtained: 90, grade: 'A' }];
      mockGet.mockResolvedValue({ data: grades } as any);

      const result = await fetchParentGradesForTerm('stu-1', 'term-1');

      expect(mockGet).toHaveBeenCalledWith('/grades/student/stu-1', {
        params: { termId: 'term-1', limit: 100 },
      });
      expect(result).toEqual(grades);
    });

    it('never calls the non-existent /detailed alias (F-009)', async () => {
      mockGet.mockResolvedValue({ data: [] } as any);
      await fetchParentGradesForTerm('stu-1', 'term-1');
      const url = mockGet.mock.calls[0][0] as string;
      expect(url).not.toContain('/detailed');
    });
  });

  // ==========================================================================
  // PARENTAL CONSENT
  // ==========================================================================

  describe('fetchParentalConsents', () => {
    it('should fetch consent requests', async () => {
      const consents = [{ id: 'con-1', consent_type: 'photo', title: 'Photo Consent' }];
      mockGet.mockResolvedValue({ data: consents } as any);

      const result = await fetchParentalConsents('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/parent-1/consents');
      expect(result).toEqual(consents);
    });
  });

  describe('updateConsentResponse', () => {
    it('should approve a consent', async () => {
      mockPost.mockResolvedValue({} as any);

      await updateConsentResponse('con-1', 'approved');

      expect(mockPost).toHaveBeenCalledWith('/parents/consents/con-1/respond', { response: 'approved' });
    });

    it('should deny a consent', async () => {
      mockPost.mockResolvedValue({} as any);

      await updateConsentResponse('con-1', 'denied');

      expect(mockPost).toHaveBeenCalledWith('/parents/consents/con-1/respond', { response: 'denied' });
    });
  });

  describe('fetchParentLinkedStudents', () => {
    it('should fetch linked students', async () => {
      const students = [{ id: 'stu-1', first_name: 'Alice', last_name: 'Doe' }];
      mockGet.mockResolvedValue({ data: students } as any);

      const result = await fetchParentLinkedStudents('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/parent-1/linked-students');
      expect(result).toEqual(students);
    });
  });

  describe('fetchConsentRecords', () => {
    it('should fetch consent records', async () => {
      const records = [{ id: 'cr-1', consent_type: 'data_sharing', granted: true }];
      mockGet.mockResolvedValue({ data: records } as any);

      const result = await fetchConsentRecords('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/parent-1/consent-record-pages', {
        params: { limit: 100, after: undefined },
      });
      expect(result).toEqual(records);
    });
  });

  describe('grantConsent', () => {
    it('should grant consent', async () => {
      mockPost.mockResolvedValue({} as any);

      await grantConsent('parent-1', 'tenant-1', 'stu-1', 'photo', true);

      expect(mockPost).toHaveBeenCalledWith('/parents/parent-1/consents/grant', {
        studentId: 'stu-1',
        consentType: 'photo',
        granted: true,
      });
    });

    it('should revoke consent', async () => {
      mockPost.mockResolvedValue({} as any);

      await grantConsent('parent-1', 'tenant-1', 'stu-1', 'photo', false);

      expect(mockPost).toHaveBeenCalledWith('/parents/parent-1/consents/grant', {
        studentId: 'stu-1',
        consentType: 'photo',
        granted: false,
      });
    });
  });

  // ==========================================================================
  // PARENT MESSAGES PAGE
  // ==========================================================================

  describe('fetchStudentClassInfo', () => {
    it('should fetch student class info', async () => {
      const info = {
        classTeacher: { id: 't-1', name: 'Mr. Smith', email: 'smith@school.com' },
        subjectTeachers: [],
        className: '5A',
      };
      mockGet.mockResolvedValue({ data: info } as any);

      const result = await fetchStudentClassInfo('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/student/stu-1/class-info');
      expect(result).toEqual(info);
    });

    it('should return null when no class info', async () => {
      mockGet.mockResolvedValue({ data: null } as any);

      const result = await fetchStudentClassInfo('stu-missing');
      expect(result).toBeNull();
    });
  });

  describe('fetchPrincipal', () => {
    it('should fetch school principal', async () => {
      const principal = { id: 'p-1', name: 'Dr. Johnson', email: 'johnson@school.com' };
      mockGet.mockResolvedValue({ data: principal } as any);

      const result = await fetchPrincipal('school-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/school/school-1/principal');
      expect(result).toEqual(principal);
    });

    it('should return null when no principal', async () => {
      mockGet.mockResolvedValue({ data: null } as any);

      const result = await fetchPrincipal('school-missing');
      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // CHILD FEES
  // ==========================================================================

  describe('fetchChildFeesDetails', () => {
    it('should fetch detailed fees for a child', async () => {
      const fees = [{ id: 'f-1', amount: 5000, status: 'paid' }];
      mockGet.mockResolvedValue({ data: fees } as any);

      const result = await fetchChildFeesDetails('stu-1');

      expect(mockGet).toHaveBeenCalledWith(
        '/finance/students/stu-1/fees/detailed',
        { params: { limit: 100 } },
      );
      expect(result).toEqual(fees);
    });
  });

  describe('fetchChildInvoices', () => {
    it('maps the real wire columns (amount_paid -> paid_amount) so Paid is not 0 (R25-02)', async () => {
      // Backend returns raw invoices rows: total_amount / amount_paid (Decimal
      // -> JSON string); there is NO paid_amount column.
      mockGet.mockResolvedValue({
        data: [{
          id: 'inv-1',
          invoice_number: 'INV-001',
          total_amount: '10000.00',
          amount_paid: '4000.00',
          balance: null,
          currency: 'GHS',
          status: 'partial',
          due_date: '2026-08-31T00:00:00.000Z',
        }],
      } as any);

      const result = await fetchChildInvoices('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/finance/students/stu-1/invoices', {
        params: { limit: 100 },
      });
      expect(result[0].total_amount).toBe('10000.00');
      expect(result[0].paid_amount).toBe('4000.00');
      // The raw wire column name does not leak onward.
      expect((result[0] as unknown as Record<string, unknown>).amount_paid).toBeUndefined();
    });
  });

  describe('fetchChildPayments', () => {
    it('should fetch payments for given invoice IDs', async () => {
      const payments = [{ id: 'pay-1', amount: 5000 }];
      mockGet.mockResolvedValue({ data: payments } as any);

      const result = await fetchChildPayments('tenant-1', ['inv-1', 'inv-2']);

      expect(mockGet).toHaveBeenCalledWith('/finance/payments/by-invoices', {
        params: { invoiceIds: 'inv-1,inv-2' },
      });
      expect(result).toEqual(payments);
    });

    it('should return empty array when no invoice IDs', async () => {
      const result = await fetchChildPayments('tenant-1', []);

      expect(mockGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  // ==========================================================================
  // CURRENT TERM
  // ==========================================================================

  describe('fetchCurrentTerm', () => {
    it('should fetch current term', async () => {
      const term = { id: 't-1', name: 'Term 1', is_current: true };
      mockGet.mockResolvedValue({ data: { data: [
        { id: 't-old', name: 'Term 3', is_current: false },
        term,
      ] } } as any);

      const result = await fetchCurrentTerm();

      expect(mockGet).toHaveBeenCalledWith('/academic/terms');
      expect(result).toEqual(term);
    });

    it('should return null when no current term', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 't-old', name: 'Term 3', is_current: false }] } } as any);

      const result = await fetchCurrentTerm();
      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // CHILD ASSIGNMENTS
  // ==========================================================================

  describe('fetchParentLinkedChildrenActive', () => {
    it('should fetch active linked children', async () => {
      const children = [{ id: 'stu-1', full_name: 'Alice Doe' }];
      mockGet.mockResolvedValue({ data: children } as any);

      const result = await fetchParentLinkedChildrenActive('parent-1');

      expect(mockGet).toHaveBeenCalledWith('/parents/parent-1/children/active');
      expect(result).toEqual(children);
    });
  });

  // ==========================================================================
  // CHILD ATTENDANCE
  // ==========================================================================

  describe('fetchChildAttendanceForMonth', () => {
    it('should fetch attendance for a month', async () => {
      const records = [{ id: 'a-1', date: '2025-01-15', status: 'present' }];
      mockGet.mockResolvedValue({
        data: { data: records, meta: { total: 1, page: 1, limit: 100, hasMore: false } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { headers: new AxiosHeaders() },
      });

      const result = await fetchChildAttendanceForMonth('stu-1', 'tenant-1', '2025-01-01', '2025-01-31');

      expect(mockGet).toHaveBeenCalledWith('/attendance/student/stu-1/records', {
        params: { fromDate: '2025-01-01', toDate: '2025-01-31', page: 1, limit: 100 },
      });
      expect(result).toEqual(records);
    });
  });

  // ==========================================================================
  // PAYMENT RECEIPTS
  // ==========================================================================

  describe('fetchPaymentReceipts', () => {
    it('should fetch receipts for an invoice', async () => {
      const receipts = [{ id: 'r-1', receipts: { receipt_number: 'REC-001' } }];
      mockGet.mockResolvedValue({ data: receipts } as any);

      const result = await fetchPaymentReceipts('inv-1');

      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv-1/receipts');
      expect(result).toEqual(receipts);
    });
  });

  // ==========================================================================
  // REPORT CARD
  // ==========================================================================

  describe('generateReportCard', () => {
    it('should generate report card and return URL', async () => {
      mockPost.mockResolvedValue({ data: { url: 'https://example.com/report.pdf' } } as any);

      const result = await generateReportCard('stu-1', 'term-1');

      expect(mockPost).toHaveBeenCalledWith('/reports/report-card', {
        studentId: 'stu-1',
        termId: 'term-1',
      });
      expect(result).toBe('https://example.com/report.pdf');
    });
  });

  // ==========================================================================
  // STUDENT GRADES CARD
  // ==========================================================================

  describe('fetchStudentGradesCard', () => {
    it('should fetch student grades card data', async () => {
      const data = {
        subjects: [{ name: 'Math', score: 85, grade: 'A' }],
        overallAverage: 85,
      };
      mockGet.mockResolvedValue({ data } as any);

      const result = await fetchStudentGradesCard('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/grades/student/stu-1/card');
      expect(result).toEqual(data);
    });
  });

  // ==========================================================================
  // STUDENT ATTENDANCE STATS
  // ==========================================================================

  describe('fetchStudentAttendanceStats', () => {
    it('should fetch attendance stats', async () => {
      const stats = { present: 80, absent: 10, late: 5, total: 95, rate: 84.2 };
      mockGet.mockResolvedValue({ data: stats } as any);

      const result = await fetchStudentAttendanceStats('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/attendance/stats/student/stu-1');
      expect(result).toEqual(stats);
    });
  });

  // ==========================================================================
  // STUDENT INVOICES & PAYMENTS
  // ==========================================================================

  describe('fetchStudentInvoices', () => {
    it('maps the real wire columns (amount_paid -> paid_amount, derives balance) (R25-02)', async () => {
      mockGet.mockResolvedValue({
        data: [{
          id: 'inv-1',
          invoice_number: 'INV-001',
          total_amount: '10000.00',
          amount_paid: '4000.00',
          balance: null,
          currency: 'GHS',
          status: 'partial',
          due_date: '2026-08-31T00:00:00.000Z',
        }],
      } as any);

      const result = await fetchStudentInvoices('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/finance/students/stu-1/invoices', {
        params: { limit: 100 },
      });
      expect(result[0].total_amount).toBe('10000.00');
      expect(result[0].paid_amount).toBe('4000.00');
      expect(result[0].balance).toBe('6000.00');
      expect((result[0] as unknown as Record<string, unknown>).amount_paid).toBeUndefined();
    });
  });

  describe('fetchStudentPayments', () => {
    it('derives payments from the parent-accessible summary route (no dead /payments route)', async () => {
      // R63: GET /finance/students/:id/payments does not exist (404). The list is
      // derived from GET /finance/students/:id/summary which returns { payments }.
      mockGet.mockResolvedValue({
        data: validStudentFinancialSummary(summaryStudentId, {
          payments: [summaryPayment(summaryStudentId, {
            amount: '5000.00',
            payment_reference: 'MPX123',
          })],
        }),
      } as any);

      const result = await fetchStudentPayments(summaryStudentId);

      expect(mockGet).toHaveBeenCalledWith(
        `/finance/students/${summaryStudentId}/summary`,
      );
      expect(result).toEqual([
        {
          id: '80000000-0000-4000-8000-000000000001',
          amount: '5000.00',
          currency: 'KES',
          payment_method: 'mpesa',
          // payment_reference is coalesced into the field the UI reads
          transaction_reference: 'MPX123',
          payment_date: '2026-08-25T00:00:00.000Z',
          status: 'completed',
        },
      ]);
    });

    it('rejects a missing payment list instead of reporting no payments', async () => {
      const malformed = validStudentFinancialSummary(summaryStudentId);
      delete (malformed as { payments?: unknown[] }).payments;
      mockGet.mockResolvedValue({ data: malformed } as any);
      await expect(fetchStudentPayments(summaryStudentId)).rejects.toThrow(
        'Student financial summary is incomplete or inconsistent',
      );
    });
  });

  // ==========================================================================
  // SUBJECT PERFORMANCE
  // ==========================================================================

  describe('fetchStudentSubjectPerformance', () => {
    it('should fetch subject performance', async () => {
      const performance = [
        { subject: 'Math', term1: 85, term2: 88, term3: null, average: 86.5, grade: 'A', position: 3 },
      ];
      mockGet.mockResolvedValue({ data: performance } as any);

      const result = await fetchStudentSubjectPerformance('stu-1');

      expect(mockGet).toHaveBeenCalledWith('/grades/student/stu-1/subject-performance');
      expect(result).toEqual(performance);
    });
  });
});
