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
  generateClassPerformanceReport,
  generateStudentAttendanceReport,
  generateFinancialReport,
  generateStudentReport,
  fetchReportTemplates,
  createReportTemplate,
  updateReportTemplate,
  deleteReportTemplate,
  generateSubscriptionInvoicePDF,
  generateAndEmailInvoicePDF,
  generateEnrollmentReport,
  generateTeacherPerformanceReport,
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

  it('generateClassPerformanceReport calls GET /reports/academic/class-performance with params', async () => {
    const report = { totalStudents: 30, averageGrade: 75, topPerformers: [], subjectPerformance: {} };
    mockGet.mockResolvedValue({ data: report });

    const result = await generateClassPerformanceReport('c1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/reports/academic/class-performance', {
      params: { classId: 'c1', termId: 't1' },
    });
    expect(result.totalStudents).toBe(30);
  });

  it('generateStudentAttendanceReport calls GET /reports/attendance/student/:id with date range', async () => {
    const report = { totalDays: 100, presentDays: 90, absentDays: 10, lateDays: 5, attendanceRate: 90 };
    mockGet.mockResolvedValue({ data: report });

    const result = await generateStudentAttendanceReport('s1', '2026-01-01', '2026-03-31');
    expect(mockGet).toHaveBeenCalledWith('/reports/attendance/student/s1', {
      params: { startDate: '2026-01-01', endDate: '2026-03-31' },
    });
    expect(result.attendanceRate).toBe(90);
  });

  it('generateFinancialReport calls GET /reports/finance/summary with date params', async () => {
    const report = { totalInvoiced: 1000, totalCollected: 800, outstanding: 200, collectionRate: 80, byPaymentMethod: {} };
    mockGet.mockResolvedValue({ data: report });

    const result = await generateFinancialReport('org1', '2026-01-01', '2026-03-31');
    expect(mockGet).toHaveBeenCalledWith('/reports/finance/summary', {
      params: { startDate: '2026-01-01', endDate: '2026-03-31' },
    });
    expect(result.collectionRate).toBe(80);
  });

  it('generateStudentReport calls GET /reports/student/:id with optional termId', async () => {
    const report = { report: { student: { name: 'Alice', class: '3A', admissionNumber: 'A001' }, attendance: { total: 100, present: 95, absent: 5, rate: 95 }, academics: { overallAverage: 88, totalAssessments: 10, subjectPerformance: [] }, generatedAt: '2026-04-01' } };
    mockGet.mockResolvedValue({ data: report });

    const result = await generateStudentReport('s1', 'term1');
    expect(mockGet).toHaveBeenCalledWith('/reports/student/s1', { params: { termId: 'term1' } });
    expect(result).toEqual(report);
  });

  it('generateStudentReport works without termId', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await generateStudentReport('s1');
    expect(mockGet).toHaveBeenCalledWith('/reports/student/s1', { params: { termId: undefined } });
    expect(result).toBeNull();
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

  it('generateSubscriptionInvoicePDF calls POST /reports/pdf/subscription-invoice', async () => {
    mockPost.mockResolvedValue({ data: { pdfUrl: 'https://example.com/invoice.pdf' } });
    const result = await generateSubscriptionInvoicePDF('inv1');
    expect(mockPost).toHaveBeenCalledWith('/reports/pdf/subscription-invoice', { invoiceId: 'inv1' });
    expect(result.pdfUrl).toBe('https://example.com/invoice.pdf');
  });

  it('generateAndEmailInvoicePDF calls POST with invoiceId and email', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const result = await generateAndEmailInvoicePDF('inv1', 'user@example.com');
    expect(mockPost).toHaveBeenCalledWith('/reports/pdf/subscription-invoice/email', {
      invoiceId: 'inv1',
      email: 'user@example.com',
    });
    expect(result.success).toBe(true);
  });

  // ---- Additional Reports ----

  it('generateEnrollmentReport calls GET /reports/enrollment', async () => {
    const enrollment = { total: 500, byGrade: { '3': 100 }, byClass: { '3A': 30 }, trends: [{ month: 'Jan', count: 50 }] };
    mockGet.mockResolvedValue({ data: enrollment });

    const result = await generateEnrollmentReport('ay1');
    expect(mockGet).toHaveBeenCalledWith('/reports/enrollment', { params: { academicYearId: 'ay1' } });
    expect(result.total).toBe(500);
  });

  it('generateTeacherPerformanceReport calls GET /reports/teacher/:id/performance', async () => {
    const perf = { classesCount: 3, studentsCount: 90, averageClassPerformance: 78, attendanceRate: 96 };
    mockGet.mockResolvedValue({ data: perf });

    const result = await generateTeacherPerformanceReport('teacher1', 'term1');
    expect(mockGet).toHaveBeenCalledWith('/reports/teacher/teacher1/performance', {
      params: { termId: 'term1' },
    });
    expect(result.classesCount).toBe(3);
  });
});
