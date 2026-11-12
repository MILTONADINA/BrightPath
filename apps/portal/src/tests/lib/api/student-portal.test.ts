/**
 * Tests for lib/api/student-portal.ts
 *
 * Note: student-portal.ts also imports prodConsole — mocked to suppress output.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { studentPortalService } from '@/lib/api/student-portal';

describe('api/student-portal - studentPortalService', () => {
  beforeEach(() => {
    mockGet.mockReset().mockResolvedValue({ data: null });
    mockPost.mockReset().mockResolvedValue({ data: {} });
    mockPatch.mockReset().mockResolvedValue({});
  });

  // ---- Student Profile ----

  it('getStudentProfile calls GET /students/by-profile/:id/with-enrollments', async () => {
    const profile = { id: 's1', admission_number: 'A001', student_enrollments: [] };
    mockGet.mockResolvedValue({ data: profile });
    const result = await studentPortalService.getStudentProfile('u1');
    expect(mockGet).toHaveBeenCalledWith('/students/by-profile/u1/with-enrollments');
    expect(result?.id).toBe('s1');
  });

  it('getStudentProfile returns null when not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await studentPortalService.getStudentProfile('u1');
    expect(result).toBeNull();
  });

  it('getCoursesCount calls GET /students/:id/courses-count and returns count', async () => {
    mockGet.mockResolvedValue({ data: { count: 6 } });
    const result = await studentPortalService.getCoursesCount('s1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/students/s1/courses-count');
    expect(result).toBe(6);
  });

  it('loads enrollment-scoped materials and maps the raw LMS response', async () => {
    mockGet.mockResolvedValue({ data: { data: [{
      id: 'material-tagged', title: 'Subject-linked Notes', material_type: 'document',
      file_size_bytes: 4096, file_url: '/tagged.pdf', description: 'tagged description',
      created_at: '2026-08-17T00:00:00.000Z', course_id: 'course-tagged',
      courses: { name: 'Biology', code: 'BIO-TAG' }, profiles: { full_name: 'Lecturer Tagged' },
    }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
    const result = await studentPortalService.getCourseMaterials(['subject-uuid-not-course'], 'tenant-1');

    expect(result).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledWith('/lms/materials/detailed', { params: { limit: 100 } });
    expect(result[0]).toMatchObject({
      id: 'material-tagged', file_name: 'Subject-linked Notes', file_type: 'document',
      file_size: 4096, course: { id: 'course-tagged', name: 'Biology', code: 'BIO-TAG' },
    });
    expect(mockGet).not.toHaveBeenCalledWith('/academic/materials/by-courses', expect.anything());
  });

  it('preserves a genuine empty enrolled-material response', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    await expect(studentPortalService.getCourseMaterials([], 'tenant-1')).resolves.toEqual([]);
    expect(mockGet).toHaveBeenCalledWith('/lms/materials/detailed', { params: { limit: 100 } });
  });

  // ---- Grades ----

  it('getRecentGrades calls GET /grades/student/:id with limit=5 and returns the raw grade shape', async () => {
    const grades = [{ id: 'g1', marks_obtained: '85.00', max_marks: 100, percentage: '85.00', letter_grade: 'A' }];
    mockGet.mockResolvedValue({ data: grades });
    const result = await studentPortalService.getRecentGrades('s1');
    expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { limit: 5 } });
    expect(result[0].marks_obtained).toBe('85.00');
    expect(result[0].letter_grade).toBe('A');
  });

  it('getStudentGrades calls GET /grades/student/:id with termId param when provided', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'g1' }] });
    await studentPortalService.getStudentGrades('s1', 'term1');
    expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { termId: 'term1', limit: 100 } });
  });

  it('getStudentGrades omits params when termId is "all"', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await studentPortalService.getStudentGrades('s1', 'all');
    expect(mockGet).toHaveBeenCalledWith('/grades/student/s1', { params: { limit: 100 } });
  });

  // ---- Finance ----

  it('getStudentInvoices calls GET /finance/students/:id/invoices', async () => {
    const invoices = [{ id: 'inv1', invoice_number: 'INV-001', total_amount: 5000, paid_amount: 3000, status: 'partial', due_date: '2026-03-01', created_at: '2026-01-01', description: null, terms: null, academic_years: null }];
    mockGet.mockResolvedValue({
      data: {
        data: invoices,
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await studentPortalService.getStudentInvoices('s1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/invoices', {
      params: { limit: 100 },
    });
    expect(result[0].invoice_number).toBe('INV-001');
  });

  it('getChildInvoices calls GET /finance/students/:id/invoices', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
    await studentPortalService.getChildInvoices('s1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/invoices', {
      params: { limit: 100 },
    });
  });

  it('loads more than 100 invoices for the student fee history', async () => {
    const rows = Array.from({ length: 250 }, (_, index) => ({
      id: `invoice-${index + 1}`,
      total_amount: '1000',
      amount_paid: '0',
    }));
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: rows.slice(0, 100),
          meta: { hasMore: true, nextCursor: 'invoice-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: rows.slice(100, 200),
          meta: { hasMore: true, nextCursor: 'invoice-200' },
        },
      })
      .mockResolvedValueOnce({
        data: { data: rows.slice(200), meta: { hasMore: false } },
      });

    const invoices = await studentPortalService.getStudentInvoices('s1', 't1');

    expect(invoices).toHaveLength(250);
    expect(invoices.length).toBeGreaterThan(100);
    expect(invoices[invoices.length - 1]?.id).toBe('invoice-250');
  });

  it('loads more than 100 invoices for the parent fee history', async () => {
    const rows = Array.from({ length: 250 }, (_, index) => ({
      id: `invoice-${index + 1}`,
      total_amount: '1000',
      amount_paid: '0',
      balance: '1000',
    }));
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: rows.slice(0, 100),
          meta: { hasMore: true, nextCursor: 'invoice-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: rows.slice(100, 200),
          meta: { hasMore: true, nextCursor: 'invoice-200' },
        },
      })
      .mockResolvedValueOnce({
        data: { data: rows.slice(200), meta: { hasMore: false } },
      });

    const invoices = await studentPortalService.getChildInvoices('s1', 't1');

    expect(invoices).toHaveLength(250);
    expect(invoices.length).toBeGreaterThan(100);
    expect(invoices[invoices.length - 1]?.id).toBe('invoice-250');
  });

  it('getChildInvoices maps the real wire columns (amount_paid -> paid_amount) so Paid is not 0 (R25-02)', async () => {
    // Backend returns RAW Prisma invoices rows: total_amount / amount_paid /
    // balance (Decimal -> JSON strings). There is NO paid_amount column. Before
    // the fix the client returned the row unmapped, so inv.paid_amount was
    // undefined and the parent ChildFees page rendered Paid=0 / full balance.
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'inv1',
          invoice_number: 'INV-001',
          total_amount: '5000.00',
          amount_paid: '2000.00',
          balance: '3000.00',
          status: 'partial',
          due_date: '2026-03-01',
          created_at: '2026-01-01',
          description: null,
          terms: null,
          academic_years: null,
        },
      ],
    });
    const result = await studentPortalService.getChildInvoices('s1', 't1');
    // paid_amount must be the real amount_paid coerced from the Decimal string,
    // NOT undefined/0.
    expect(result[0].paid_amount).toBe('2000.00');
    expect(result[0].total_amount).toBe('5000.00');
    expect(result[0].balance).toBe('3000.00');
    // No phantom field leaks the raw column name onward.
    expect((result[0] as Record<string, unknown>).amount_paid).toBeUndefined();
  });

  it('getChildInvoices derives balance when the column is absent', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'inv2',
          invoice_number: 'INV-002',
          total_amount: 8000,
          amount_paid: 8000,
          status: 'paid',
          due_date: null,
          created_at: '2026-01-01',
          description: null,
          terms: null,
          academic_years: null,
        },
      ],
    });
    const result = await studentPortalService.getChildInvoices('s2', 't1');
    expect(result[0].paid_amount).toBe('8000.00');
    expect(result[0].balance).toBe('0.00');
  });

  it('getStudentPayments calls GET /finance/payments/by-invoices with invoiceIds', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pay1' }] });
    const result = await studentPortalService.getStudentPayments(['inv1', 'inv2'], 't1');
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/by-invoices', {
      params: { invoiceIds: 'inv1,inv2' },
    });
    expect(result[0].id).toBe('pay1');
  });

  it('getStudentPayments returns empty array when invoiceIds is empty', async () => {
    const result = await studentPortalService.getStudentPayments([], 't1');
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  // ---- Terms ----

  it('getTerms calls GET /academic/terms', async () => {
    const terms = [{ id: 'term1', name: 'Term 1', is_current: true }];
    mockGet.mockResolvedValue({ data: { data: terms } });
    const result = await studentPortalService.getTerms('t1');
    expect(mockGet).toHaveBeenCalledWith('/academic/terms');
    expect(result[0].is_current).toBe(true);
  });

  // ---- Timetable ----

  it('getLegacyTimetableEntries fans out to the per-class schedule route and flattens', async () => {
    // R63: must hit the real plural `/timetables/class/:id/schedule` route per
    // class section (the old `/timetable/by-classes` was a 404 that silently
    // dead-ended the whole Student Materials page).
    mockGet
      .mockResolvedValueOnce({ data: [{ id: 'e1', subjects: { id: 'su1' } }] })
      .mockResolvedValueOnce({ data: [{ id: 'e2', subjects: { id: 'su2' } }] });
    const result = await studentPortalService.getLegacyTimetableEntries(['cs1', 'cs2']);
    expect(mockGet).toHaveBeenCalledWith('/timetables/class/cs1/schedule');
    expect(mockGet).toHaveBeenCalledWith('/timetables/class/cs2/schedule');
    expect(mockGet).not.toHaveBeenCalledWith(
      '/timetable/by-classes',
      expect.anything(),
    );
    expect(result).toHaveLength(2);
  });

  it('getLegacyTimetableEntries returns empty array when classIds is empty', async () => {
    const result = await studentPortalService.getLegacyTimetableEntries([]);
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  // ---- Files ----

  it('getSignedUrl calls GET /files/:id and returns the signed URL', async () => {
    mockGet.mockResolvedValue({ data: { signedUrl: 'https://cdn.example.com/signed/file' } });
    const result = await studentPortalService.getSignedUrl('file1');
    expect(mockGet).toHaveBeenCalledWith('/files/file1');
    expect(result).toBe('https://cdn.example.com/signed/file');
  });

  it('getSignedUrl returns null on error', async () => {
    mockGet.mockRejectedValue(new Error('Not found'));
    const result = await studentPortalService.getSignedUrl('badfile');
    expect(result).toBeNull();
  });

  // ---- Library ----

  it('getBorrowedBooks maps raw library_borrowings columns (borrowed_date/borrower_id + Decimal fine_amount)', async () => {
    // Backend returns RAW library_borrowings rows: borrowed_date / returned_date /
    // borrower_id and a Decimal fine_amount (JSON string). There is NO issue_date /
    // student_id column, and unmapped the component crashed on parseISO(undefined)
    // and fine_amount.toFixed (string has no toFixed).
    const books = [{ id: 'lt1', book_id: 'b1', borrower_id: 's1', borrowed_date: '2026-01-01', returned_date: null, due_date: '2026-01-15', status: 'borrowed', fine_amount: '5.50' }];
    mockGet.mockResolvedValue({ data: books });
    const result = await studentPortalService.getBorrowedBooks('s1', 't1');
    expect(mockGet).toHaveBeenCalledWith('/library/borrowings/student/s1');
    expect(result[0].book_id).toBe('b1');
    expect(result[0].issue_date).toBe('2026-01-01');
    expect(result[0].student_id).toBe('s1');
    expect(result[0].return_date).toBeNull();
    expect(result[0].fine_amount).toBe('5.50');
    const firstRow: Record<string, unknown> = { ...result[0] };
    expect(firstRow.borrowed_date).toBeUndefined();
  });

  it('getBorrowedBooks coerces a missing fine_amount to 0', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'lt2', book_id: 'b2', borrower_id: 's1', borrowed_date: '2026-02-01', due_date: '2026-02-15', status: 'borrowed' }] });
    const result = await studentPortalService.getBorrowedBooks('s1', 't1');
    expect(result[0].fine_amount).toBe('0.00');
  });

  // ---- Parent ----

  it('getParentChildren calls GET /parents/:id/children', async () => {
    const children = [{ id: 'ch1', full_name: 'Jane Doe', admission_number: 'A001' }];
    mockGet.mockResolvedValue({ data: children });
    const result = await studentPortalService.getParentChildren('parent1');
    expect(mockGet).toHaveBeenCalledWith('/parents/parent1/children');
    expect(result[0].full_name).toBe('Jane Doe');
  });

  it('updateParentProfile calls PATCH /users/me/profile (self-update via JWT)', async () => {
    mockPatch.mockResolvedValue({});
    await studentPortalService.updateParentProfile('u1', { full_name: 'New Name' });
    expect(mockPatch).toHaveBeenCalledWith('/users/me/profile', { full_name: 'New Name' });
  });

  it('upsertNotificationPreferences calls POST /users/notification-preferences', async () => {
    mockPost.mockResolvedValue({});
    await studentPortalService.upsertNotificationPreferences('u1', 't1', { email_enabled: true, sms_enabled: false });
    expect(mockPost).toHaveBeenCalledWith('/users/notification-preferences', { email_enabled: true, sms_enabled: false });
  });

  // ---- Announcements (read-render field drift) ----

  it('getAnnouncements unwraps { data } and hits /communication/announcements', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } } });
    const result = await studentPortalService.getAnnouncements('t1');
    expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
      params: { type: 'announcement', page: 1, limit: 100 },
    });
    expect(result).toEqual([]);
  });

  it('getAnnouncements maps the real wire columns (title->subject, content->body, users->profiles)', async () => {
    // The backend returns RAW Prisma announcements rows: the columns are
    // `title` / `content` (NOT subject / body) and the author is joined as
    // `users: { first_name, last_name }` (NOT profiles.full_name). Before the
    // fix the client typed every row as { subject, body, profiles } so the
    // StudentAnnouncements page rendered a blank heading + body for EVERY card.
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'a1',
            title: 'School closed Friday',
            content: 'No classes due to a public holiday.',
            priority: 'urgent',
            created_at: '2026-01-01T08:00:00Z',
            publish_at: '2026-01-01T08:00:00Z',
            users: { first_name: 'Grace', last_name: 'Mwangi' },
          },
        ], meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await studentPortalService.getAnnouncements('t1');
    expect(result[0].subject).toBe('School closed Friday');
    expect(result[0].body).toBe('No classes due to a public holiday.');
    expect(result[0].priority).toBe('urgent');
    expect(result[0].profiles?.full_name).toBe('Grace Mwangi');
    expect(result[0].type).toBe('announcement');
    expect(result[0].sent_at).toBe('2026-01-01T08:00:00Z');
    // No raw column names leak onward.
    expect((result[0] as Record<string, unknown>).title).toBeUndefined();
    expect((result[0] as Record<string, unknown>).content).toBeUndefined();
  });

  it('getAnnouncements leaves profiles null when the author join is missing', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'a2', title: 'Notice', content: 'Body', created_at: '2026-01-02T00:00:00Z' }], meta: { total: 1, page: 1, limit: 100, hasMore: false } },
    });
    const result = await studentPortalService.getAnnouncements('t1');
    expect(result[0].subject).toBe('Notice');
    expect(result[0].profiles).toBeNull();
  });

  it('getStudentMessages maps the canonical sender name and preserves recipient read state', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{
          id: 'm1',
          subject: 'Library reminder',
          body: 'Please return your book.',
          created_at: '2026-07-31T08:00:00.000Z',
          read_at: '2026-07-31T09:00:00.000Z',
          sender: { id: 'u2', first_name: 'Grace', last_name: 'Mwangi' },
        }], meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });

    const result = await studentPortalService.getStudentMessages('student-1', 'tenant-1');

    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { page: 1, limit: 100 },
    });
    expect(result[0].read_at).toBe('2026-07-31T09:00:00.000Z');
    expect(result[0].sender?.full_name).toBe('Grace Mwangi');
  });

  it('exhausts communication pages and reads unread count from the mailbox aggregate', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      id: `m${index + 1}`, subject: 'Message', body: 'Body', created_at: '2026-01-01T00:00:00Z',
    }));
    mockGet
      .mockResolvedValueOnce({ data: { data: first, meta: { total: 101, page: 1, limit: 100, hasMore: true } } })
      .mockResolvedValueOnce({ data: { data: [{ id: 'm101', subject: 'Page two', body: 'Body', created_at: '2026-01-01T00:00:00Z' }], meta: { total: 101, page: 2, limit: 100, hasMore: false } } })
      .mockResolvedValueOnce({ data: { sent: 0, received: 101, unread: 7, total: 101 } });

    const messages = await studentPortalService.getStudentMessages('student-1', 'tenant-1');
    const unread = await studentPortalService.getStudentUnreadMessageCount();

    expect(messages).toHaveLength(101);
    expect(messages[100].subject).toBe('Page two');
    expect(unread).toBe(7);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/communication/messages', {
      params: { page: 2, limit: 100 },
    });
    expect(mockGet).toHaveBeenLastCalledWith('/communication/messages/stats');
  });
});
