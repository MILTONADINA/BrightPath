/**
 * Tests for assignments.ts API service layer
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  createAssignmentFileRecord,
  createSubmissionFileRecord,
  deleteFileFromStorage,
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
        params: { courseId: 'c1', classId: undefined, termId: undefined, status: 'published' },
      });
      expect(result).toHaveLength(1);
    });

    it('should GET /assignments without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTeacherAssignments();
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: { courseId: undefined, classId: undefined, termId: undefined, status: undefined },
      });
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
      const input = { title: 'HW1', assignment_type: 'homework' as const, course_id: 'c1', class_section_id: 'cs1', term_id: 't1', due_date: '2026-05-01', total_points: 100 };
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
    it('should PATCH /assignments/:id/publish', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', status: 'published' } });
      const result = await publishAssignment('a1');
      expect(mockPatch).toHaveBeenCalledWith('/assignments/a1/publish');
      expect(result.status).toBe('published');
    });
  });

  describe('closeAssignment', () => {
    it('should PATCH /assignments/:id/close', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', status: 'closed' } });
      const result = await closeAssignment('a1');
      expect(result.status).toBe('closed');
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
    it('should POST to /assignments/:id/submit', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1', status: 'submitted' } });
      const result = await submitAssignment('a1', { notes: 'Done' });
      expect(mockPost).toHaveBeenCalledWith('/assignments/a1/submit', { notes: 'Done' });
      expect(result.status).toBe('submitted');
    });
  });

  describe('gradeSubmission', () => {
    it('should POST to /assignments/submissions/:id/grade', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1', score: 90 } });
      const result = await gradeSubmission({ submission_id: 'sub1', score: 90, grade: 'A', feedback: 'Great work' });
      expect(mockPost).toHaveBeenCalledWith('/assignments/submissions/sub1/grade', {
        score: 90, grade: 'A', feedback: 'Great work', return_to_student: undefined,
      });
      expect(result.score).toBe(90);
    });
  });

  describe('returnSubmission', () => {
    it('should PATCH /assignments/submissions/:id/return', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'sub1' } });
      await returnSubmission('sub1', 'Needs revision');
      expect(mockPatch).toHaveBeenCalledWith('/assignments/submissions/sub1/return', { feedback: 'Needs revision' });
    });
  });

  // ============================
  // FILES
  // ============================

  describe('uploadAssignmentFile', () => {
    it('should POST FormData to /assignments/:id/files', async () => {
      const file = new File(['content'], 'test.pdf');
      mockPost.mockResolvedValue({ data: { id: 'f1', file_name: 'test.pdf' } });
      const result = await uploadAssignmentFile('a1', file);
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/a1/files',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(result.file_name).toBe('test.pdf');
    });
  });

  describe('uploadSubmissionFile', () => {
    it('should POST FormData to /assignments/submissions/:id/files', async () => {
      const file = new File(['content'], 'answer.pdf');
      mockPost.mockResolvedValue({ data: { id: 'f1' } });
      await uploadSubmissionFile('sub1', file);
      expect(mockPost).toHaveBeenCalledWith(
        '/assignments/submissions/sub1/files',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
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
  });

  describe('createAssignmentWithContext', () => {
    it('should delegate to createAssignment', async () => {
      const input = { title: 'HW1', assignment_type: 'homework' as const, course_id: 'c1', class_section_id: 'cs1', term_id: 't1', due_date: '2026-05-01', total_points: 100 };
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
      await gradeSubmissionRPC('ten1', { submission_id: 'sub1', score: 85 });
      expect(mockPost).toHaveBeenCalled();
    });
  });

  describe('returnSubmissionWithFeedback', () => {
    it('should delegate to returnSubmission', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'sub1' } });
      await returnSubmissionWithFeedback('ten1', 'sub1', 'Redo section 3');
      expect(mockPatch).toHaveBeenCalledWith('/assignments/submissions/sub1/return', { feedback: 'Redo section 3' });
    });
  });

  describe('fetchStudentAssignmentsWithSubmissions', () => {
    it('should GET /assignments/student/:id', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchStudentAssignmentsWithSubmissions('s1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/student/s1');
    });
  });

  describe('fetchStudentSubmission', () => {
    it('should GET /assignments/:assignmentId/submissions/student/:studentId', async () => {
      mockGet.mockResolvedValue({ data: { id: 'sub1' } });
      const result = await fetchStudentSubmission('a1', 's1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/a1/submissions/student/s1');
      expect(result?.id).toBe('sub1');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchStudentSubmission('a1', 's1');
      expect(result).toBeNull();
    });
  });

  describe('submitAssignmentRPC', () => {
    it('should delegate to submitAssignment', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1' } });
      await submitAssignmentRPC('ten1', 'a1', { notes: 'Done' });
      expect(mockPost).toHaveBeenCalledWith('/assignments/a1/submit', { notes: 'Done' });
    });
  });

  describe('saveAssignmentDraft', () => {
    it('should PATCH /assignments/submissions/:id/draft', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'sub1' } });
      await saveAssignmentDraft('sub1', 'Draft notes');
      expect(mockPatch).toHaveBeenCalledWith('/assignments/submissions/sub1/draft', { notes: 'Draft notes' });
    });
  });

  describe('uploadFileToStorage', () => {
    it('should POST FormData to /storage/upload and return url', async () => {
      const file = new File(['data'], 'doc.pdf');
      mockPost.mockResolvedValue({ data: { url: 'https://storage.example.com/doc.pdf' } });
      const result = await uploadFileToStorage(file, 'assignments/doc.pdf');
      expect(result).toBe('https://storage.example.com/doc.pdf');
    });
  });

  describe('createAssignmentFileRecord', () => {
    it('should POST to /assignments/:id/files/record', async () => {
      const fileData = { file_name: 'doc.pdf', file_url: 'https://example.com/doc.pdf', file_size: 1024 };
      mockPost.mockResolvedValue({ data: { id: 'f1', ...fileData } });
      const result = await createAssignmentFileRecord('a1', fileData);
      expect(mockPost).toHaveBeenCalledWith('/assignments/a1/files/record', fileData);
      expect(result.id).toBe('f1');
    });
  });

  describe('createSubmissionFileRecord', () => {
    it('should POST to /assignments/submissions/:id/files/record', async () => {
      const fileData = { file_name: 'ans.pdf', file_url: 'https://example.com/ans.pdf', file_size: 512 };
      mockPost.mockResolvedValue({ data: { id: 'f1' } });
      await createSubmissionFileRecord('sub1', fileData);
      expect(mockPost).toHaveBeenCalledWith('/assignments/submissions/sub1/files/record', fileData);
    });
  });

  describe('deleteFileFromStorage', () => {
    // No generic /storage/delete proxy exists on the backend — file management is
    // presigned-URL + GC based via the /files module, and physical cleanup happens
    // server-side after the file record is removed. The implementation is a
    // deliberate best-effort no-op that fires no request.
    it('is a no-op that resolves without calling the backend', async () => {
      mockDelete.mockResolvedValue({});
      await expect(deleteFileFromStorage('https://example.com/doc.pdf')).resolves.toBeUndefined();
      expect(mockDelete).not.toHaveBeenCalled();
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
    it('should GET /assignments/parent/:id/children', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchParentChildAssignments('parent1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/parent/parent1/children');
    });
  });

  describe('bulkDownloadSubmissions', () => {
    it('should GET /assignments/:id/submissions/bulk-download and return url', async () => {
      mockGet.mockResolvedValue({ data: { downloadUrl: 'https://example.com/bulk.zip' } });
      const result = await bulkDownloadSubmissions('a1');
      expect(result).toBe('https://example.com/bulk.zip');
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
      const reminders = [{ reminder_type: 'before_due' as const, days_offset: 1, is_enabled: true }];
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
