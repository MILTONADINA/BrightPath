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
  generateStudentReport,
  fetchReportTemplates,
  createReportTemplate,
  updateReportTemplate,
  deleteReportTemplate,
  generateSubscriptionInvoicePDF,
  generateAndEmailInvoicePDF,
  generateEnrollmentReport,
} from '@/lib/api/reports';

describe('api/reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({});
    mockDelete.mockResolvedValue({});
  });

  // ---- Report Generation ----

  it('generateFinancialReport calls GET /reports/finance/summary with date params', async () => {
    const report = { totalInvoiced: 1000, totalCollected: 800, outstanding: 200, collectionRate: 80, byPaymentMethod: {} };
    mockGet.mockResolvedValue({ data: report });

    const result = await generateFinancialReport('org1', '2026-01-01', '2026-03-31');
    expect(mockGet).toHaveBeenCalledWith('/finance/summary', {
      params: { startDate: '2026-01-01', endDate: '2026-03-31' },
    });
    expect(result.collectionRate).toBe(80);
  });

  // There is NO GET /reports/student/:id backend route. The report card is
  // composed from real, built endpoints (grade card + grade rows + attendance
  // stats + student identity). These tests lock that the dead route is gone.
  const mockReportRoutes = (failingUrl?: string) => {
    mockGet.mockImplementation((url: string) => {
      if (url === failingUrl) {
        return Promise.reject(new Error(`required source failed: ${url}`));
      }
      if (url === '/grades/student/s1/card') {
        return Promise.resolve({
          data: {
            subjects: [
              { name: 'Math', score: 90, grade: 'A' },
              { name: 'English', score: 80, grade: 'B' },
            ],
            overallAverage: 85,
          },
        });
      }
      if (url === '/grades/student/s1') {
        return Promise.resolve({
          data: [
            { subjects: { id: 'm', name: 'Math', code: 'M1' } },
            { subjects: { id: 'm', name: 'Math', code: 'M1' } },
            { subjects: { id: 'e', name: 'English', code: 'E1' } },
          ],
        });
      }
      if (url === '/attendance/stats/student/s1') {
        return Promise.resolve({
          data: { present: 95, absent: 5, late: 0, total: 100, attendanceRate: 95 },
        });
      }
      if (url === '/students/s1') {
        return Promise.resolve({
          data: { admission_number: 'A001', first_name: 'Alice', last_name: 'M', class_name: '3A' },
        });
      }
      return Promise.resolve({ data: null });
    });
  };

  it('generateStudentReport composes the report from real endpoints (no dead /reports/student route)', async () => {
    mockReportRoutes();

    const result = await generateStudentReport('s1', 'term1');

    // Must NOT call the unregistered /reports/student/:id route.
    expect(mockGet).not.toHaveBeenCalledWith(
      '/reports/student/s1',
      expect.anything()
    );
    // Pulls from the canonical built endpoints.
    expect(mockGet).toHaveBeenCalledWith('/grades/student/s1/card');
    expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { termId: 'term1' } });
    expect(mockGet).toHaveBeenCalledWith('/attendance/stats/student/s1');
    expect(mockGet).toHaveBeenCalledWith('/students/s1');

    const report = result!.report;
    expect(report.student).toEqual({ name: 'Alice M', class: '3A', admissionNumber: 'A001' });
    expect(report.attendance).toEqual({ total: 100, present: 95, absent: 5, rate: 95 });
    expect(report.academics.overallAverage).toBe(85);
    expect(report.academics.totalAssessments).toBe(3);
    expect(report.academics.subjectPerformance).toEqual([
      { subject: 'Math', average: 90, total: 2, percentage: 90 },
      { subject: 'English', average: 80, total: 1, percentage: 80 },
    ]);
    expect(typeof report.generatedAt).toBe('string');
  });

  it.each([
    '/grades/student/s1/card',
    '/grades/student/s1',
    '/attendance/stats/student/s1',
    '/students/s1',
  ])('generateStudentReport rejects when required source %s fails', async (failingUrl) => {
    mockReportRoutes(failingUrl);

    await expect(generateStudentReport('s1', 'term1')).rejects.toThrow(
      `required source failed: ${failingUrl}`
    );
    expect(mockGet).toHaveBeenCalledTimes(4);
  });

  it('generateStudentReport preserves verified zero and empty source data', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/grades/student/s1/card') {
        return Promise.resolve({ data: { subjects: [], overallAverage: 0 } });
      }
      if (url === '/grades/student/s1') return Promise.resolve({ data: [] });
      if (url === '/attendance/stats/student/s1') {
        return Promise.resolve({ data: { present: 0, absent: 0, late: 0, total: 0 } });
      }
      if (url === '/students/s1') {
        return Promise.resolve({ data: { admission_number: 'ZERO-1', full_name: 'Zero Learner', class_name: '3Z' } });
      }
      return Promise.reject(new Error(`unexpected route: ${url}`));
    });

    const report = (await generateStudentReport('s1', 'term-zero'))!.report;

    expect(mockGet).toHaveBeenCalledTimes(4);
    expect(report.student).toEqual({ name: 'Zero Learner', class: '3Z', admissionNumber: 'ZERO-1' });
    expect(report.attendance).toEqual({ total: 0, present: 0, absent: 0, rate: 0 });
    expect(report.academics).toEqual({ overallAverage: 0, totalAssessments: 0, subjectPerformance: [] });
  });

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
    const result = await generateAndEmailInvoicePDF('inv1');
    expect(mockPost).toHaveBeenCalledWith('/finance/subscription-invoices/inv1/resend');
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
