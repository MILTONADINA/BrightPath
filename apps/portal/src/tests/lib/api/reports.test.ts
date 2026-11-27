/**
 * Tests for lib/api/reports.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  generateFinancialReport,
  fetchReportTerms,
  generateStudentReport,
  fetchReportTemplates,
  createReportTemplate,
  updateReportTemplate,
  deleteReportTemplate,
  generateSubscriptionInvoicePDF,
  generateAndEmailInvoicePDF,
  generateEnrollmentReport,
} from '@/lib/api/reports';
import type { FinancialReport } from '@/lib/api/reports';

describe('api/reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({});
    mockDelete.mockResolvedValue({});
  });

  // ---- Report Generation ----

  it('generateFinancialReport returns the actual /finance/summary contract with scoped date params', async () => {
    const report = {
      currency: 'KES',
      totalInvoiced: '1000.00',
      totalCollected: '800.00',
      totalPending: '200.00',
      totalInvoices: 4,
      paidCount: 2,
      pendingCount: 1,
      overdueCount: 1,
    };
    type ExactKeys<Actual, Expected> =
      Exclude<keyof Actual, keyof Expected> extends never
        ? Exclude<keyof Expected, keyof Actual> extends never
          ? Actual
          : never
        : never;
    // Compile-time exact-key proof: a stale transport type that requires OR
    // merely permits fabricated collectionRate/byPaymentMethod fields cannot
    // accept the real payload.
    const contract: ExactKeys<FinancialReport, typeof report> = report;
    mockGet.mockResolvedValue({ data: contract });

    const result = await generateFinancialReport('org1', '2026-01-01', '2026-03-31');
    expect(mockGet).toHaveBeenCalledWith('/finance/summary', {
      params: {
        organizationId: 'org1',
        startDate: '2026-01-01',
        endDate: '2026-03-31',
      },
    });
    expect(result).toEqual(contract);
    expect(result).not.toHaveProperty('outstanding');
    expect(result).not.toHaveProperty('collectionRate');
    expect(result).not.toHaveProperty('byPaymentMethod');
  });

  it.each(['totalInvoiced', 'totalCollected', 'totalPending'] as const)(
    'generateFinancialReport rejects numeric wire money in %s',
    async (field) => {
      mockGet.mockResolvedValue({
        data: {
          currency: 'KES',
          totalInvoiced: '1000.00',
          totalCollected: '800.00',
          totalPending: '200.00',
          totalInvoices: 4,
          paidCount: 2,
          pendingCount: 1,
          overdueCount: 1,
          [field]: 9007199254740992,
        },
      });

      await expect(
        generateFinancialReport('org1', '2026-01-01', '2026-03-31'),
      ).rejects.toThrow(`Invalid financial report ${field}`);
    },
  );

  it('generateFinancialReport preserves exact money above MAX_SAFE_INTEGER', async () => {
    mockGet.mockResolvedValue({
      data: {
        currency: 'KES',
        totalInvoiced: '9007199254740993.01',
        totalCollected: '9007199254740992.99',
        totalPending: '0.02',
        totalInvoices: 2,
        paidCount: 1,
        pendingCount: 1,
        overdueCount: 0,
      },
    });

    const result = await generateFinancialReport(
      'org1',
      '2026-01-01',
      '2026-03-31',
    );
    expect(result.totalInvoiced).toBe('9007199254740993.01');
    expect(result.totalCollected).toBe('9007199254740992.99');
  });

  // The official report-card response owns student identity, term, weighted
  // subject results and assessment counts. Attendance is then bounded to the
  // exact dates returned for that same term.
  const mockReportRoutes = (failingUrl?: string) => {
    mockGet.mockImplementation((url: string) => {
      if (url === failingUrl) {
        return Promise.reject(new Error(`required source failed: ${url}`));
      }
      if (url === '/grades/report-card/s1') {
        return Promise.resolve({
          data: {
            student: {
              first_name: 'Alice',
              last_name: 'M',
              admission_number: 'A001',
              student_enrollments: [{ class_sections: { id: 'section-row-uuid', name: '3A' } }],
            },
            term: {
              id: 'term-row-uuid',
              name: 'Term One',
              start_date: '2026-01-05',
              end_date: '2026-04-02',
            },
            generatedAt: '2026-04-03T08:30:00.000Z',
            subjects: [
              {
                subject: 'Math', percentage: 90,
                assessments: [
                  { assessment: 'Math Quiz', marks: 9, maxMarks: 10 },
                  { assessment: 'Math Exam', marks: 81, maxMarks: 90 },
                ],
              },
              {
                subject: 'English', percentage: 80,
                assessments: [{ assessment: 'English Exam', marks: 80, maxMarks: 100 }],
              },
            ],
            summary: { average: 85, subjectsCount: 2 },
          },
        });
      }
      if (url === '/attendance/stats/student/s1') {
        return Promise.resolve({
          data: { present: 95, absent: 5, late: 0, total: 100, attendanceRate: 95 },
        });
      }
      return Promise.reject(new Error(`unexpected route: ${url}`));
    });
  };

  it('fetchReportTerms returns real term IDs rather than academic-year IDs', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{
        id: 'term-row-uuid', name: 'Term One', start_date: '2026-01-05',
        end_date: '2026-04-02', academic_year_id: 'academic-year-uuid',
      }] },
    });

    const terms = await fetchReportTerms();

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/academic/terms');
    expect(terms).toHaveLength(1);
    expect(terms[0].id).toBe('term-row-uuid');
    expect(terms[0].id).not.toBe('academic-year-uuid');
  });

  it('generateStudentReport composes one canonical term-scoped report', async () => {
    mockReportRoutes();

    const result = await generateStudentReport('s1', 'term-row-uuid');

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/grades/report-card/s1', {
      params: { termId: 'term-row-uuid' },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/attendance/stats/student/s1', {
      params: { startDate: '2026-01-05', endDate: '2026-04-02' },
    });

    const report = result!.report;
    expect(report.student).toEqual({ name: 'Alice M', class: '3A', admissionNumber: 'A001' });
    expect(report.term).toEqual({ id: 'term-row-uuid', name: 'Term One' });
    expect(report.attendance).toEqual({ total: 100, present: 95, absent: 5, rate: 95 });
    expect(report.academics.overallAverage).toBe(85);
    expect(report.academics.totalAssessments).toBe(3);
    expect(report.academics.subjectPerformance).toEqual([
      { subject: 'Math', average: 90, total: 2, percentage: 90 },
      { subject: 'English', average: 80, total: 1, percentage: 80 },
    ]);
    expect(report.generatedAt).toBe('2026-04-03T08:30:00.000Z');
  });

  it.each([
    ['/grades/report-card/s1', 1],
    ['/attendance/stats/student/s1', 2],
  ])('generateStudentReport rejects when required source %s fails', async (failingUrl, callCount) => {
    mockReportRoutes(failingUrl);

    await expect(generateStudentReport('s1', 'term-row-uuid')).rejects.toThrow(
      `required source failed: ${failingUrl}`
    );
    expect(mockGet).toHaveBeenCalledTimes(callCount);
  });

  it('generateStudentReport preserves verified zero and empty source data', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/grades/report-card/s1') return Promise.resolve({ data: {
        student: {
          first_name: 'Zero', last_name: 'Learner', admission_number: 'ZERO-1',
          student_enrollments: [{ class_sections: { id: 'section-zero', name: '3Z' } }],
        },
        // Prisma serialises the @db.Date bounds as UTC-midnight timestamps.
        term: { id: 'term-zero', name: 'Empty Term', start_date: '2026-05-01T00:00:00.000Z', end_date: '2026-07-31T00:00:00.000Z' },
        generatedAt: '2026-08-01T00:00:00.000Z', subjects: [],
        summary: { average: 0, subjectsCount: 0 },
      } });
      if (url === '/attendance/stats/student/s1') {
        return Promise.resolve({ data: { present: 0, absent: 0, late: 0, total: 0 } });
      }
      return Promise.reject(new Error(`unexpected route: ${url}`));
    });

    const report = (await generateStudentReport('s1', 'term-zero'))!.report;

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/attendance/stats/student/s1', {
      params: { startDate: '2026-05-01', endDate: '2026-07-31' },
    });
    expect(report.student).toEqual({ name: 'Zero Learner', class: '3Z', admissionNumber: 'ZERO-1' });
    expect(report.term).toEqual({ id: 'term-zero', name: 'Empty Term' });
    expect(report.attendance).toEqual({ total: 0, present: 0, absent: 0, rate: 0 });
    expect(report.academics).toEqual({ overallAverage: 0, totalAssessments: 0, subjectPerformance: [] });
  });

  it('generateStudentReport refuses to mix periods when no term is selected', async () => {
    await expect(generateStudentReport('s1')).rejects.toThrow('A term is required');
    expect(mockGet).toHaveBeenCalledTimes(0);
  });

  it.each([
    ['a missing start date', { start_date: null, end_date: '2026-04-02T00:00:00.000Z' }],
    ['a missing end date', { start_date: '2026-01-05T00:00:00.000Z', end_date: null }],
    ['a non-midnight end timestamp', { start_date: '2026-01-05T00:00:00.000Z', end_date: '2026-04-02T12:00:00.000Z' }],
  ])(
    'generateStudentReport fails closed on %s and never fetches all-time attendance',
    async (_label, bounds) => {
      mockGet.mockImplementation((url: string) => {
        if (url === '/grades/report-card/s1') return Promise.resolve({ data: {
          student: { first_name: 'Alice', last_name: 'M', admission_number: 'A001', student_enrollments: [] },
          term: { id: 'term-unbounded', name: 'Term One', ...bounds },
          generatedAt: '2026-04-03T08:30:00.000Z', subjects: [],
          summary: { average: 0, subjectsCount: 0 },
        } });
        return Promise.resolve({ data: { present: 1, absent: 0, total: 1 } });
      });

      await expect(generateStudentReport('s1', 'term-unbounded')).rejects.toThrow(
        'The term has no calendar start and end date'
      );
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(mockGet).not.toHaveBeenCalledWith('/attendance/stats/student/s1', expect.anything());
    }
  );

  // ---- Report Templates ----

  it('fetchReportTemplates calls GET /reports/templates', async () => {
    const templates = [{ id: 'tpl1', name: 'Attendance' }];
    mockGet.mockResolvedValue({ data: templates });

    const result = await fetchReportTemplates();
    expect(mockGet).toHaveBeenCalledWith('/reports/templates');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('tpl1');
  });

  it('fetchReportTemplates propagates request failures', async () => {
    const requestError = new Error('templates unavailable');
    mockGet.mockRejectedValueOnce(requestError);

    await expect(fetchReportTemplates()).rejects.toBe(requestError);
  });

  it('createReportTemplate calls POST /reports/templates', async () => {
    const template = { id: 'tpl1', name: 'Finance', tenant_id: 't1', organization_id: null, description: null, report_type: 'finance' as const, query_config: {}, visualization_config: {}, filters: {}, is_public: false, created_by: null, created_at: '2026-01-01', updated_at: '2026-01-01' };
    mockPost.mockResolvedValue({ data: template });

    const result = await createReportTemplate({
      name: 'Finance',
      organization_id: null,
      description: null,
      report_type: 'finance',
      query_config: {},
      visualization_config: {},
      filters: {},
      is_public: false,
    });
    expect(mockPost).toHaveBeenCalledWith('/reports/templates', expect.any(Object));
    expect(result.id).toBe('tpl1');
  });

  it('updateReportTemplate calls PATCH /reports/templates/:id', async () => {
    await updateReportTemplate('tpl1', { name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/reports/templates/tpl1', { name: 'Updated' });
  });

  it('deleteReportTemplate calls DELETE /reports/templates/:id', async () => {
    await deleteReportTemplate('tpl1');
    expect(mockDelete).toHaveBeenCalledWith('/reports/templates/tpl1');
  });

  // ---- PDF Generation ----

  it('generateSubscriptionInvoicePDF calls GET /finance/subscription-invoices/:id/pdf', async () => {
    mockGet.mockResolvedValue({ data: { url: 'data:application/pdf;base64,AAAA' } });
    const result = await generateSubscriptionInvoicePDF('inv1');
    expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/inv1/pdf');
    expect(result.url).toBe('data:application/pdf;base64,AAAA');
    expect(result.pdfUrl).toBe('data:application/pdf;base64,AAAA');
  });

  it('generateSubscriptionInvoicePDF tolerates a null body', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await generateSubscriptionInvoicePDF('inv1');
    expect(result.url).toBeUndefined();
  });

  it('generateAndEmailInvoicePDF POSTs to the subscription-invoice resend route', async () => {
    mockPost.mockResolvedValue({ data: { sent: true } });
    const result = await generateAndEmailInvoicePDF('inv1', 'operation-123');
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/subscription-invoices/inv1/resend',
      undefined,
      {
        headers: {
          'idempotency-key': 'subscription-invoice:inv1:operation-123',
        },
      },
    );
    expect(result.sent).toBe(true);
  });

  // ---- Additional Reports ----

  it('generateEnrollmentReport calls GET /reports/enrollment', async () => {
    const enrollment = { total: 500, byGrade: { '3': 100 }, byClass: { '3A': 30 }, trends: [{ month: 'Jan', count: 50 }] };
    mockGet.mockResolvedValue({ data: enrollment });

    const result = await generateEnrollmentReport('ay1');
    expect(mockGet).toHaveBeenCalledWith('/reports/enrollment', { params: { academicYearId: 'ay1' } });
    expect(result.total).toBe(500);
  });
});
