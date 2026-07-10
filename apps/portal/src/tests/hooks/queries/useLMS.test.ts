/**
 * Tests for useLMS hooks (hooks/queries/useLMS.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/lms', () => ({
  uploadCourseMaterial: vi.fn().mockResolvedValue({ id: 'mat1', title: 'Chapter 1' }),
  fetchCourseMaterials: vi.fn().mockResolvedValue([{ id: 'mat1', title: 'Chapter 1' }]),
  createLMSAssignment: vi.fn().mockResolvedValue({ id: 'asgn1', title: 'Assignment 1' }),
  fetchLMSAssignments: vi.fn().mockResolvedValue([{ id: 'asgn1', title: 'Assignment 1' }]),
  submitAssignment: vi.fn().mockResolvedValue({ id: 'sub1' }),
  gradeAssignmentSubmission: vi.fn().mockResolvedValue({ id: 'sub1', score: 90 }),
  fetchAssignmentSubmissions: vi.fn().mockResolvedValue([{ id: 'sub1' }]),
  createDiscussionForum: vi.fn().mockResolvedValue({ id: 'forum1', title: 'Forum 1' }),
  fetchDiscussionForums: vi.fn().mockResolvedValue([{ id: 'forum1', title: 'Forum 1' }]),
  createForumPost: vi.fn().mockResolvedValue({ id: 'post1' }),
  fetchForumPosts: vi.fn().mockResolvedValue([{ id: 'post1' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCourseMaterials,
  useLMSAssignments,
  useAssignmentSubmissions,
  useDiscussionForums,
  useForumPosts,
  useUploadCourseMaterial,
  useCreateLMSAssignment,
  useSubmitAssignment,
  useGradeSubmission,
  useCreateForum,
  useCreateForumPost,
} from '@/hooks/queries/useLMS';

import * as lmsApi from '@/lib/api/lms';

describe('useLMS hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useCourseMaterials', () => {
    it('fetches course materials when courseId is provided', async () => {
      const { result } = renderHook(() => useCourseMaterials({ courseId: 'c1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'mat1', title: 'Chapter 1' }]);
      expect(lmsApi.fetchCourseMaterials).toHaveBeenCalledWith({ courseId: 'c1' });
    });

    it('is disabled when no ids provided', () => {
      const { result } = renderHook(() => useCourseMaterials({}), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useLMSAssignments', () => {
    it('fetches assignments', async () => {
      const { result } = renderHook(() => useLMSAssignments({ courseId: 'c1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'asgn1', title: 'Assignment 1' }]);
    });
  });

  describe('useAssignmentSubmissions', () => {
    it('fetches submissions for an assignment', async () => {
      const { result } = renderHook(() => useAssignmentSubmissions('asgn1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(lmsApi.fetchAssignmentSubmissions).toHaveBeenCalledWith('asgn1');
    });

    it('is disabled when assignmentId is empty', () => {
      const { result } = renderHook(() => useAssignmentSubmissions(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useDiscussionForums', () => {
    it('fetches discussion forums', async () => {
      const { result } = renderHook(() => useDiscussionForums({ courseId: 'c1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'forum1', title: 'Forum 1' }]);
    });

    it('is disabled (no fetch) when enabled is false', () => {
      const { result } = renderHook(() => useDiscussionForums({}, { enabled: false }), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
      expect(lmsApi.fetchDiscussionForums).not.toHaveBeenCalled();
    });
  });

  describe('useForumPosts', () => {
    it('fetches forum posts when forumId is provided', async () => {
      const { result } = renderHook(() => useForumPosts('forum1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(lmsApi.fetchForumPosts).toHaveBeenCalledWith('forum1');
    });

    it('is disabled when forumId is empty', () => {
      const { result } = renderHook(() => useForumPosts(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useUploadCourseMaterial', () => {
    it('uploads a course material', async () => {
      const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
      await act(async () => {
        result.current.mutate({ title: 'Chapter 1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.uploadCourseMaterial).toHaveBeenCalled();
    });
  });

  describe('useCreateLMSAssignment', () => {
    it('creates an assignment', async () => {
      const { result } = renderHook(() => useCreateLMSAssignment(), { wrapper });
      await act(async () => {
        result.current.mutate({ title: 'Assignment 1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.createLMSAssignment).toHaveBeenCalled();
    });
  });

  describe('useSubmitAssignment', () => {
    it('submits an assignment', async () => {
      const { result } = renderHook(() => useSubmitAssignment(), { wrapper });
      await act(async () => {
        result.current.mutate({ assignmentId: 'asgn1', input: { submission_text: 'My answer' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.submitAssignment).toHaveBeenCalled();
    });
  });

  describe('useGradeSubmission', () => {
    it('grades a submission', async () => {
      const { result } = renderHook(() => useGradeSubmission(), { wrapper });
      await act(async () => {
        result.current.mutate({ submissionId: 'sub1', input: { score: 90 } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.gradeAssignmentSubmission).toHaveBeenCalled();
    });
  });

  describe('useCreateForum', () => {
    it('creates a discussion forum', async () => {
      const { result } = renderHook(() => useCreateForum(), { wrapper });
      await act(async () => {
        result.current.mutate({ title: 'Forum 1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.createDiscussionForum).toHaveBeenCalled();
    });
  });

  describe('useCreateForumPost', () => {
    it('creates a forum post', async () => {
      const { result } = renderHook(() => useCreateForumPost(), { wrapper });
      await act(async () => {
        result.current.mutate({ forumId: 'forum1', input: { content: 'Hello' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(lmsApi.createForumPost).toHaveBeenCalled();
    });
  });
});
