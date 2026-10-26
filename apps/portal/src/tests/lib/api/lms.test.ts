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
  uploadCourseMaterial,
  fetchCourseMaterials,
  updateCourseMaterial,
  deleteCourseMaterial,
  createLMSAssignment,
  fetchLMSAssignments,
  fetchLMSAssignmentById,
  updateLMSAssignment,
  deleteLMSAssignment,
  submitAssignment,
  gradeAssignmentSubmission,
  fetchAssignmentSubmissions,
  createDiscussionForum,
  fetchDiscussionForums,
  fetchForumPosts,
  fetchLearningProgress,
} from '@/lib/api/lms';

describe('api/lms', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'mat1' } });
    mockPatch.mockResolvedValue({ data: { id: 'mat1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('uploadCourseMaterial', () => {
    it('calls POST /lms/materials', async () => {
      const input = {
        organization_id: 'org1',
        title: 'Chapter 1',
        material_type: 'document' as const,
        uploaded_by: 'u1',
        visibility: 'students_only' as const,
      };
      await uploadCourseMaterial(input);
      expect(mockPost).toHaveBeenCalledWith('/lms/materials', input);
    });
  });

  describe('fetchCourseMaterials', () => {
    it('calls GET /lms/materials with params and an explicit page', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCourseMaterials({ courseId: 'c1' });
      expect(mockGet).toHaveBeenCalledWith('/lms/materials', {
        params: { courseId: 'c1', page: 1, limit: 100 },
      });
    });

    it('follows pages past the backend 100-row cap instead of truncating', async () => {
      const page = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i}` }));
      mockGet
        .mockResolvedValueOnce({ data: page(100) })
        .mockResolvedValueOnce({ data: page(4) });
      await expect(fetchCourseMaterials({ courseId: 'c1' })).resolves.toHaveLength(104);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/lms/materials', {
        params: { courseId: 'c1', page: 2, limit: 100 },
      });
    });
  });

  describe('updateCourseMaterial', () => {
    it('calls PATCH /lms/materials/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'mat1' } });
      await updateCourseMaterial('mat1', { title: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/lms/materials/mat1', { title: 'Updated' });
    });
  });

  describe('deleteCourseMaterial', () => {
    it('calls DELETE /lms/materials/:id', async () => {
      await deleteCourseMaterial('mat1');
      expect(mockDelete).toHaveBeenCalledWith('/lms/materials/mat1');
    });
  });

  describe('createLMSAssignment', () => {
    it('calls POST /lms/assignments', async () => {
      const input = {
        title: 'Essay',
        description: 'Write an essay',
        max_score: 100,
        allow_late_submission: false,
        created_by: 'u1',
        is_published: true,
      };
      await createLMSAssignment(input);
      expect(mockPost).toHaveBeenCalledWith('/lms/assignments', input);
    });
  });

  describe('fetchLMSAssignments', () => {
    it('calls GET /assignments with params', async () => {
      await fetchLMSAssignments({ classId: 'cls1', isPublished: true });
      expect(mockGet).toHaveBeenCalledWith('/assignments', {
        params: { classId: 'cls1', status: 'published', limit: 100 },
      });
    });
  });

  describe('fetchLMSAssignmentById', () => {
    it('calls GET /assignments/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'asgn1' } });
      await fetchLMSAssignmentById('asgn1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/asgn1');
    });
  });

  describe('updateLMSAssignment', () => {
    it('calls PATCH /lms/assignments/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'asgn1' } });
      await updateLMSAssignment('asgn1', { is_published: false });
      expect(mockPatch).toHaveBeenCalledWith('/lms/assignments/asgn1', { is_published: false });
    });
  });

  describe('deleteLMSAssignment', () => {
    it('calls DELETE /assignments/:id', async () => {
      await deleteLMSAssignment('asgn1');
      expect(mockDelete).toHaveBeenCalledWith('/assignments/asgn1');
    });
  });

  describe('submitAssignment', () => {
    it('calls POST /lms/assignments/:id/submit', async () => {
      mockPost.mockResolvedValue({ data: { id: 'sub1' } });
      await submitAssignment('asgn1', 'stu1', { submission_text: 'My answer' });
      expect(mockPost).toHaveBeenCalledWith('/lms/assignments/asgn1/submit', {
        submission_text: 'My answer',
      });
    });
  });

  describe('fetchAssignmentSubmissions', () => {
    it('calls GET /assignments/:id/submissions (served by AssignmentSubmissionsController)', async () => {
      await fetchAssignmentSubmissions('asgn1');
      expect(mockGet).toHaveBeenCalledWith('/assignments/asgn1/submissions');
    });
  });

  describe('gradeAssignmentSubmission', () => {
    it('calls POST /assignments/submissions/:id/grade (matches @Controller(assignments))', async () => {
      await gradeAssignmentSubmission('sub1', 'u1', { score: 90, feedback: 'Good' });
      expect(mockPost).toHaveBeenCalledWith('/assignments/submissions/sub1/grade', {
        score: 90,
        feedback: 'Good',
      });
    });
  });

  describe('createDiscussionForum', () => {
    it('calls POST /lms/forums', async () => {
      const input = { title: 'Q&A', created_by: 'u1', is_locked: false };
      await createDiscussionForum(input);
      expect(mockPost).toHaveBeenCalledWith('/lms/forums', input);
    });
  });

  describe('fetchDiscussionForums', () => {
    it('calls GET /lms/forums with params', async () => {
      await fetchDiscussionForums({ classId: 'cls1' });
      expect(mockGet).toHaveBeenCalledWith('/lms/forums', { params: { classId: 'cls1' } });
    });
  });

  describe('fetchForumPosts', () => {
    it('calls GET /lms/forums/:id/posts', async () => {
      await fetchForumPosts('forum1');
      expect(mockGet).toHaveBeenCalledWith('/lms/forums/forum1/posts');
    });
  });

  describe('fetchLearningProgress', () => {
    it('calls GET /lms/progress/student/:studentId', async () => {
      await fetchLearningProgress('stu1');
      expect(mockGet).toHaveBeenCalledWith('/lms/progress/student/stu1', { params: { courseId: undefined } });
    });

    it('passes courseId when provided', async () => {
      await fetchLearningProgress('stu1', 'c1');
      expect(mockGet).toHaveBeenCalledWith('/lms/progress/student/stu1', { params: { courseId: 'c1' } });
    });
  });
});
