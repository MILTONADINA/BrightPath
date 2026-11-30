/**
 * Tests for assignments.ts API service layer
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));
// Assignment file mechanics only: the FR-007 V1 denial is proven in src/tests/ux-file-upload-denial.test.ts.
vi.mock('@/lib/files/portal-upload-gate', () => ({
  portalFileUploadsInBuild: () => true,
  assertPortalFileUploadsInBuild: () => undefined,
}));

import {
  fetchTeacherAssignments,
  fetchAssignment,
  createAssignment,
  updateAssignment,
  publishAssignment,
  closeAssignment,
  deleteAssignment,
  fetchAssignmentSubmissions,
  fetchStudentSubmissions,
  submitAssignment,
  gradeSubmission,
  returnSubmission,
  uploadAssignmentFile,
  uploadSubmissionFile,
  deleteAssignmentFile,
  deleteSubmissionFile,
  fetchTeacherAssignmentsWithTenant,
  fetchAssignmentWithFiles,
  createAssignmentWithContext,
  fetchSubmissionsWithDetails,
  fetchSubmissionWithDetails,
  gradeSubmissionRPC,
  returnSubmissionWithFeedback,
  fetchStudentAssignmentsWithSubmissions,
  fetchStudentSubmission,
  submitAssignmentRPC,
  saveAssignmentDraft,
  uploadFileToStorage,
  deleteFileRecord,
  fetchParentChildAssignments,
  bulkDownloadSubmissions,
  fetchAssignmentReminders,
  createAssignmentReminders,
  updateAssignmentReminder,
  deleteAssignmentReminder,
} from '@/lib/api/assignments';

describe('assignments API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================
  // ASSIGNMENTS CRUD
  // ============================

  describe('fetchTeacherAssignments', () => {
    it('should GET /assignments with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1' }] });
      const result = await fetchTeacherAssignments({ courseId: 'c1', status: 'published' });
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: {
          courseId: 'c1',
          classId: undefined,
          termId: undefined,
          status: 'published',
          limit: 100,
        },
      });
      expect(result).toHaveLength(1);
    });

    it('should GET /assignments without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTeacherAssignments();
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: {
          courseId: undefined,
          classId: undefined,
          termId: undefined,
          status: undefined,
          limit: 100,
        },
      });
    });

    it('keeps an actionable assignment returned after the first page', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: [{ id: 'a1', title: 'Newest' }],
          meta: { hasMore: true, nextCursor: 'assignment-page-2' },
        })
        .mockResolvedValueOnce({
          data: [{ id: 'a101', title: 'Older and due', is_published: true }],
          meta: { hasMore: false, nextCursor: null },
        });

      const result = await fetchTeacherAssignments({ status: 'published' });

      expect(result.map((row) => row.id)).toEqual(['a1', 'a101']);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/assignments', {
        params: {
          courseId: undefined,
          classId: undefined,
          termId: undefined,
          status: 'published',
          limit: 100,
          after: 'assignment-page-2',
        },
      });
    });

    it('normalizes Prisma relation names and Decimal max_score for list consumers', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'a1',
            max_score: '75.00',
            courses: { id: 'c1', course_name: 'Mathematics', course_code: 'MTH101' },
            classes: { id: 'cs1', name: 'Grade 5A' },
          },
        ],
      });

      const [assignment] = await fetchTeacherAssignments();

      expect(assignment.course).toEqual({ id: 'c1', name: 'Mathematics', code: 'MTH101' });
      expect(assignment.class_section).toEqual({ id: 'cs1', name: 'Grade 5A' });
      expect(assignment.total_points).toBe(75);
    });
  });

  describe('fetchAssignment', () => {
    it('should GET /assignments/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', title: 'HW1' } });
      const result = await fetchAssignment('a1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1');
      expect(result.title).toBe('HW1');
    });
  });

  describe('createAssignment', () => {
    it('should POST to /assignments', async () => {
      const input = {
        title: 'HW1',
        assignment_type: 'homework' as const,
        course_id: 'c1',
        class_section_id: 'cs1',
        term_id: 't1',
        due_date: '2026-05-01',
        total_points: 100,
      };
      mockPost.mockResolvedValue({ data: { id: 'a1', ...input } });
      const result = await createAssignment(input);
      expect(mockPost).toHaveBeenCalledWith('/assignments', input);
      expect(result.id).toBe('a1');
    });
  });

  describe('updateAssignment', () => {
    it('should PATCH /assignments/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', title: 'Updated' } });
      const result = await updateAssignment('a1', { title: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/assignments/a1', { title: 'Updated' });
      expect(result.title).toBe('Updated');
    });
  });

  describe('publishAssignment', () => {
    it('should POST an immutable version to /assignments/:id/publications with an intent', async () => {
      mockPost.mockResolvedValue({
        status: 201,
        data: { publicationId: 'pub1', version: 1, audienceCount: 30 },
      });
      const result = await publishAssignment('a1', 0, 'intent-pub');
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/a1/publications',
        { intent_id: 'intent-pub', version: 0 },
        { headers: { 'Idempotency-Key': 'intent-pub' } },
      );
      expect(mockPatch).not.toHaveBeenCalled();
      expect(result).toEqual({
        id: 'a1', publicationId: 'pub1', version: 1, audienceCount: 30, replayed: false,
      });
    });
  });

  describe('closeAssignment', () => {
    it('should PATCH /assignments/:id/close', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', status: 'closed' } });
      const result = await closeAssignment('a1');
      expect(mockPatch).toHaveBeenCalledWith('/assignments/a1/close');
      expect(result).toEqual({ id: 'a1', status: 'closed' });
    });
  });

  describe('deleteAssignment', () => {
    it('should DELETE /assignments/:id', async () => {
      mockDelete.mockResolvedValue({});
      await deleteAssignment('a1');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/a1');
    });
  });

  // ============================
  // SUBMISSIONS
  // ============================

  describe('fetchAssignmentSubmissions', () => {
    it('should GET /assignments/:id/submissions', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'sub1' }] });
      const result = await fetchAssignmentSubmissions('a1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1/submissions');
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchStudentSubmissions', () => {
    it('should GET /assignments/submissions/student/:id', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchStudentSubmissions('s1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/submissions/student/s1');
    });
  });

  describe('submitAssignment', () => {
    const draftView = {
      attempt: { id: 'att1', attempt_no: 1, state: 'draft' },
      version: { state: 'draft' },
      receipt: null,
      lateness: null,
    };
    const submitView = {
      attempt: { id: 'att1', attempt_no: 1, state: 'submitted' },
      version: { state: 'submitted' },
      receipt: { received_at: '2026-11-17T00:00:00.000Z' },
      lateness: null,
    };

    it('creates a draft then submits it on the lms routes with text and attempt_id', async () => {
      mockPost
        .mockResolvedValueOnce({ status: 201, data: draftView })
        .mockResolvedValueOnce({ status: 201, data: submitView });
      const result = await submitAssignment('a1', { text_content: 'Answer', intent_id: 'intent-att' });
      const draftBody = mockPost.mock.calls[0][1] as { intent_id: string; text: string };
      expect(mockPost).toHaveBeenNthCalledWith(
        1,
        '/lms/assignments/a1/attempts',
        draftBody,
        { headers: { 'Idempotency-Key': draftBody.intent_id } },
      );
      expect(draftBody.text).toBe('Answer');
      expect(draftBody.intent_id).not.toBe('intent-att');
      expect(draftBody).not.toHaveProperty('linkUrl');
      expect(draftBody).not.toHaveProperty('fileIds');
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/lms/assignments/a1/submit',
        { intent_id: 'intent-att', attempt_id: 'att1', text: 'Answer' },
        { headers: { 'Idempotency-Key': 'intent-att' } },
      );
      expect(result.id).toBe('att1');
      expect(result.state).toBe('submitted');
      expect(result.submitted).toBe(true);
      expect(result.receiptAt).toBe('2026-11-17T00:00:00.000Z');
      expect(result.replayed).toBe(false);
    });

    it('shows a lost commit answer as INDETERMINATE, never submitted', async () => {
      mockPost
        .mockResolvedValueOnce({ status: 201, data: draftView })
        .mockResolvedValueOnce({
          status: 201,
          data: {
            attempt: { state: 'INDETERMINATE', intent_id: 'intent-att' },
            version: null,
            receipt: null,
            lateness: null,
          },
        });
      const result = await submitAssignment('a1', { text_content: 'Answer', intent_id: 'intent-att' });
      expect(result).toMatchObject({ id: 'att1', state: 'INDETERMINATE', submitted: false, receiptAt: null });
    });

    it('refuses submission notes instead of silently dropping them', async () => {
      await expect(
        submitAssignment('a1', { text_content: 'Answer', submission_notes: 'Done' }),
      ).rejects.toThrow('Submission notes are not part of a submission.');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('gradeSubmission', () => {
    it('should POST a versioned result to /assignments/submissions/:id/results', async () => {
      mockPost.mockResolvedValue({
        status: 201,
        data: { resultId: 'res1', resultVersion: 1, state: 'SAVED' },
      });
      const result = await gradeSubmission({
        submission_id: 'sub1',
        score: 90,
        feedback: 'Great work',
        intent_id: 'intent-res',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/submissions/sub1/results',
        { intent_id: 'intent-res', score: '90', feedback: 'Great work', action: 'SAVE', baseResultVersion: 0 },
        { headers: { 'Idempotency-Key': 'intent-res' } },
      );
      expect(result.id).toBe('res1');
      expect(result.resultVersion).toBe(1);
    });
  });

  describe('returnSubmission', () => {
    it('should record a RETURN result version (legacy PATCH .../return is retired)', async () => {
      mockPost.mockResolvedValue({
        status: 201,
        data: { resultId: 'res2', resultVersion: 2, state: 'RETURNED' },
      });
      await returnSubmission('sub1', {
        score: '70', feedback: 'Needs revision', baseResultVersion: 1, intent_id: 'intent-ret',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/submissions/sub1/results',
        { intent_id: 'intent-ret', score: '70', feedback: 'Needs revision', action: 'RETURN', baseResultVersion: 1 },
        { headers: { 'Idempotency-Key': 'intent-ret' } },
      );
      expect(mockPatch).not.toHaveBeenCalled();
    });
  });

  // ============================
  // FILES
  // ============================

  describe('uploadAssignmentFile', () => {
    it('refuses direct multipart upload before any request (FR-007)', async () => {
      const file = new File(['content'], 'test.pdf');
      await expect(uploadAssignmentFile('a1', file)).rejects.toThrow(
        'Direct assignment file upload is no longer available.',
      );
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('uploadSubmissionFile', () => {
    it('refuses direct multipart upload before any request (FR-007)', async () => {
      const file = new File(['content'], 'answer.pdf');
      await expect(uploadSubmissionFile('sub1', file)).rejects.toThrow(
        'Direct submission file upload is no longer available.',
      );
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('deleteAssignmentFile', () => {
    it('should DELETE /assignments/files/:id', async () => {
      mockDelete.mockResolvedValue({});
      await deleteAssignmentFile('f1');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/files/f1');
    });
  });

  describe('deleteSubmissionFile', () => {
    it('should DELETE /assignments/submissions/files/:id', async () => {
      mockDelete.mockResolvedValue({});
      await deleteSubmissionFile('f1');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/submissions/files/f1');
    });
  });

  // ============================
  // EXTENDED FUNCTIONS
  // ============================

  describe('fetchTeacherAssignmentsWithTenant', () => {
    it('should delegate to fetchTeacherAssignments', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTeacherAssignmentsWithTenant('ten1', { courseId: 'c1' });
      expect(mockGet).toHaveBeenCalled();
    });
  });

  describe('fetchAssignmentWithFiles', () => {
    it('should GET /assignments/:id?include=files', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1', files: [] } });
      const result = await fetchAssignmentWithFiles('a1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1?include=files');
      expect(result.files).toEqual([]);
    });

    it('should map backend courses/classes relations onto course/class contract', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'a1',
          max_score: '75.00',
          courses: { id: 'c1', course_name: 'Math', course_code: 'MTH101' },
          classes: { id: 'cs1', name: 'Grade 5A' },
        },
      });
      const result = await fetchAssignmentWithFiles('a1');
      expect(result.course).toEqual({ id: 'c1', name: 'Math', code: 'MTH101' });
      expect(result.class).toEqual({ id: 'cs1', name: 'Grade 5A' });
      expect(result.total_points).toBe(75);
      expect(result.files).toEqual([]);
    });

    it('should map course/class to null when relations are absent', async () => {
      mockGet.mockResolvedValue({ data: { id: 'a1' } });
      const result = await fetchAssignmentWithFiles('a1');
      expect(result.course).toBeNull();
      expect(result.class).toBeNull();
    });
  });

  describe('createAssignmentWithContext', () => {
    it('should delegate to createAssignment', async () => {
      const input = {
        title: 'HW1',
        assignment_type: 'homework' as const,
        course_id: 'c1',
        class_section_id: 'cs1',
        term_id: 't1',
        due_date: '2026-05-01',
        total_points: 100,
      };
      mockPost.mockResolvedValue({ data: { id: 'a1' } });
      await createAssignmentWithContext('ten1', input);
      expect(mockPost).toHaveBeenCalledWith('/assignments', input);
    });
  });

  describe('fetchSubmissionsWithDetails', () => {
    it('should delegate to fetchAssignmentSubmissions', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchSubmissionsWithDetails('a1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1/submissions');
    });
  });

  describe('fetchSubmissionWithDetails', () => {
    it('should GET /assignments/submissions/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'sub1' } });
      const result = await fetchSubmissionWithDetails('sub1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/submissions/sub1');
      expect(result.id).toBe('sub1');
    });
  });

  describe('gradeSubmissionRPC', () => {
    it('should delegate to gradeSubmission', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1' } });
      await gradeSubmissionRPC({ submission_id: 'sub1', score: 85 });
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('returnSubmissionWithFeedback', () => {
    it('should delegate to returnSubmission (a RETURN result version)', async () => {
      mockPost.mockResolvedValue({
        status: 201,
        data: { resultId: 'res3', resultVersion: 2, state: 'RETURNED' },
      });
      await returnSubmissionWithFeedback('sub1', {
        score: '60', feedback: 'Redo section 3', baseResultVersion: 1, intent_id: 'intent-redo',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/submissions/sub1/results',
        { intent_id: 'intent-redo', score: '60', feedback: 'Redo section 3', action: 'RETURN', baseResultVersion: 1 },
        { headers: { 'Idempotency-Key': 'intent-redo' } },
      );
    });
  });

  describe('fetchStudentAssignmentsWithSubmissions', () => {
    it('should GET /assignments (the real STUDENT-authorized, draft-hiding route)', async () => {
      mockGet.mockResolvedValue({ data: [] });
      // /assignments/student/:id never existed (404) — repointed to /assignments.
      await fetchStudentAssignmentsWithSubmissions('s1');
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: { limit: 100 },
      });
    });

    it("joins the student's scoped submissions onto assignments as my_submission", async () => {
      mockGet.mockImplementation((url: string) => {
        if (url === '/assignments') {
          return Promise.resolve({ data: [{ id: 'a1' }, { id: 'a2' }] });
        }
        if (url === '/assignments/submissions/student/s1') {
          return Promise.resolve({
            data: [{ id: 'sub1', assignment_id: 'a1', status: 'graded', score: 18 }],
          });
        }
        return Promise.reject(new Error(`Unexpected URL: ${url}`));
      });

      const assignments = await fetchStudentAssignmentsWithSubmissions('s1');

      expect(mockGet).toHaveBeenCalledWith('/assignments/submissions/student/s1');
      expect(assignments[0].my_submission).toMatchObject({
        id: 'sub1',
        status: 'graded',
        score: 18,
      });
      expect(assignments[1].my_submission).toBeNull();
    });
  });

  describe('fetchStudentSubmission', () => {
    it('should GET the JWT-bound submission without putting a student id in the URL', async () => {
      mockGet.mockResolvedValue({ data: { id: 'sub1' } });
      const result = await fetchStudentSubmission('a1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1/submissions/me');
      expect(result?.id).toBe('sub1');
    });

    it('returns null only for the legitimate not-submitted 404', async () => {
      mockGet.mockRejectedValue({ response: { status: 404 } });
      const result = await fetchStudentSubmission('a1', 's1');
      expect(result).toBeNull();
    });

    it('propagates other read failures instead of rendering an authored draft as absent (INV-TRUTH-001)', async () => {
      const failure = new Error('database unavailable');
      mockGet.mockRejectedValue(failure);
      await expect(fetchStudentSubmission('a1', 's1')).rejects.toBe(failure);
    });
  });

  describe('submitAssignmentRPC', () => {
    it('should delegate to submitAssignment with (tenantId, assignmentId, payload)', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1' } });
      await submitAssignmentRPC('ten1', 'a1', { text_content: 'Answer', submission_notes: 'Done' });
      // assignmentId comes through as the route param — never undefined.
      expect(mockPost).toHaveBeenCalledWith('/assignments/a1/submit', {
        text_content: 'Answer',
        submission_notes: 'Done',
      });
    });
  });

  describe('saveAssignmentDraft', () => {
    it('should PATCH /assignments/:assignmentId/draft with the text/notes payload', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'sub1', status: 'draft' } });
      // :id is the ASSIGNMENT id (mirrors submit) — the prior bug PATCHed
      // /submissions/[object Object]/draft against a non-existent backend route.
      await saveAssignmentDraft('a1', { text_content: 'Draft body', submission_notes: 'WIP' });
      expect(mockPatch).toHaveBeenCalledWith('/assignments/a1/draft', {
        text_content: 'Draft body',
        submission_notes: 'WIP',
      });
    });
  });

  describe('uploadFileToStorage (reservation, capability PUT, confirm)', () => {
    let fetchSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(null, { status: 200, statusText: 'OK' }));
    });

    afterEach(() => {
      fetchSpy.mockRestore();
    });

    function stubReservation(fileId: string) {
      mockPost
        .mockResolvedValueOnce({
          data: {
            reservationId: 'res-1',
            uploadUrl: 'https://capability.example/put',
            expiresAt: '2026-11-17T00:10:00.000Z',
          },
        })
        .mockResolvedValueOnce({ data: { id: fileId, state: 'QUARANTINED' } });
    }

    it('reserves, PUTs bytes to the capability, and confirms an assignment file', async () => {
      const file = new File(['data'], 'doc.pdf', { type: 'application/pdf' });
      stubReservation('f1');

      const result = await uploadFileToStorage(file, 'assignment', 'a1', 'org-1');

      expect(mockPost).toHaveBeenNthCalledWith(1, '/files/reservations', {
        organization_id: 'org-1',
        category: 'assignment',
        file_name: 'doc.pdf',
        mime_type: 'application/pdf',
        size_bytes: 4,
        intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      });
      expect(fetchSpy).toHaveBeenCalledWith('https://capability.example/put', expect.objectContaining({
        method: 'PUT',
        credentials: 'omit',
      }));
      expect(mockPost).toHaveBeenNthCalledWith(
        2,
        '/files/reservations/res-1/confirm',
        { organization_id: 'org-1', intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/) },
        { headers: { 'Idempotency-Key': expect.stringMatching(/^[0-9a-f-]{36}$/) } },
      );
      expect(mockPost.mock.calls.map(([path]) => path)).not.toContain('/assignments/a1/files');
      expect(result).toEqual({ id: 'f1', url: '', fileName: 'doc.pdf', fileSize: 4 });
      expect(result.url).not.toContain('capability');
    });

    it('uses the same reservation flow for a submission file', async () => {
      const file = new File(['x'], 'ans.pdf', { type: 'application/pdf' });
      stubReservation('f2');

      const result = await uploadFileToStorage(file, 'submission', 'sub1', 'org-1');

      expect(mockPost.mock.calls.map(([path]) => path)).toEqual([
        '/files/reservations',
        '/files/reservations/res-1/confirm',
      ]);
      expect(mockPost.mock.calls.map(([path]) => path)).not.toContain('/assignments/submissions/sub1/files');
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'f2', url: '', fileName: 'ans.pdf', fileSize: 1 });
    });
  });

  describe('deleteFileRecord', () => {
    it('should delete assignment file when type is assignment', async () => {
      mockDelete.mockResolvedValue({});
      await deleteFileRecord('f1', 'assignment');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/files/f1');
    });

    it('should delete submission file when type is submission', async () => {
      mockDelete.mockResolvedValue({});
      await deleteFileRecord('f1', 'submission');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/submissions/files/f1');
    });
  });

  describe('fetchParentChildAssignments', () => {
    it('loads the linked child feed from the guarded backend route', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'assignment-1', max_score: '25.00' }],
      });
      const result = await fetchParentChildAssignments('student-1');
      expect(mockGet).toHaveBeenCalledWith(
        '/assignments/parent/student-1/children'
      );
      expect(result).toEqual([
        expect.objectContaining({ id: 'assignment-1', total_points: 25 }),
      ]);
    });
  });

  describe('bulkDownloadSubmissions (honest degrade)', () => {
    // R28-03: the fn returned a string downloadUrl while the hook treated it as a
    // base64 blob object (atob(data.content)) → atob(undefined). There is no
    // /assignments/:id/submissions/bulk-download backend route, so it now throws
    // a clear message instead of crashing or hitting a dead route.
    it('throws a clear "not available" error and calls no dead route', async () => {
      await expect(bulkDownloadSubmissions('a1')).rejects.toThrow(/not available/i);
      expect(mockGet).not.toHaveBeenCalledWith(expect.stringContaining('bulk-download'));
    });
  });

  // ============================
  // REMINDERS
  // ============================

  describe('fetchAssignmentReminders', () => {
    it('should GET /assignments/:id/reminders', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1', reminder_type: 'before_due' }] });
      const result = await fetchAssignmentReminders('a1');
      expect(result[0].reminder_type).toBe('before_due');
    });
  });

  describe('createAssignmentReminders', () => {
    it('should POST to /assignments/:id/reminders', async () => {
      const reminders = [
        { reminder_type: 'before_due' as const, days_offset: 1, is_enabled: true },
      ];
      mockPost.mockResolvedValue({ data: [{ id: 'r1', ...reminders[0] }] });
      const result = await createAssignmentReminders('a1', reminders);
      expect(mockPost).toHaveBeenCalledWith('/assignments/a1/reminders', { reminders });
      expect(result).toHaveLength(1);
    });
  });

  describe('updateAssignmentReminder', () => {
    it('should PATCH /assignments/reminders/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'r1', is_enabled: false } });
      const result = await updateAssignmentReminder('r1', { is_enabled: false });
      expect(mockPatch).toHaveBeenCalledWith('/assignments/reminders/r1', { is_enabled: false });
      expect(result.is_enabled).toBe(false);
    });
  });

  describe('deleteAssignmentReminder', () => {
    it('should DELETE /assignments/reminders/:id', async () => {
      mockDelete.mockResolvedValue({});
      await deleteAssignmentReminder('r1');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/reminders/r1');
    });
  });
});
