/**
 * React Query Hooks for LMS - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { uploadCourseMaterial, fetchCourseMaterials, createLMSAssignment, fetchLMSAssignments, submitAssignment, gradeAssignmentSubmission, fetchAssignmentSubmissions, createDiscussionForum, fetchDiscussionForums, createForumPost, fetchForumPosts } from '@/lib/api/lms';
import type { CourseMaterial, LMSAssignment, DiscussionForum } from '@/lib/api/lms';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type LMSQueryParams = Record<string, string | boolean | undefined>;
type MaterialInput = Omit<CourseMaterial, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type AssignmentInput = Omit<LMSAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type SubmissionInput = { submission_text?: string; file_urls?: string[] };
type GradeInput = { score: number; feedback?: string };
type ForumInput = Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type PostInput = { content: string; parent_post_id?: string; attachments?: Record<string, unknown> };

export const lmsKeys = {
  all: ['lms'] as const,
  materials: (params: LMSQueryParams) => [...lmsKeys.all, 'materials', params] as const,
  assignments: (params: LMSQueryParams) => [...lmsKeys.all, 'assignments', params] as const,
  submissions: (assignmentId: string) => [...lmsKeys.all, 'submissions', assignmentId] as const,
  forums: (params: LMSQueryParams) => [...lmsKeys.all, 'forums', params] as const,
  posts: (forumId: string) => [...lmsKeys.all, 'posts', forumId] as const,
};

// Queries
export function useCourseMaterials(params: { courseId?: string; subjectId?: string; classId?: string }) { return useQuery({ queryKey: lmsKeys.materials(params), queryFn: () => fetchCourseMaterials(params), enabled: !!(params.courseId || params.subjectId || params.classId) }); }
export function useLMSAssignments(params: { courseId?: string; classId?: string; isPublished?: boolean }) { return useQuery({ queryKey: lmsKeys.assignments(params), queryFn: () => fetchLMSAssignments(params) }); }
export function useAssignmentSubmissions(assignmentId: string) { return useQuery({ queryKey: lmsKeys.submissions(assignmentId), queryFn: () => fetchAssignmentSubmissions(assignmentId), enabled: !!assignmentId }); }
export function useDiscussionForums(params: { courseId?: string; classId?: string }, options?: { enabled?: boolean }) { return useQuery({ queryKey: lmsKeys.forums(params), queryFn: () => fetchDiscussionForums(params), enabled: options?.enabled ?? true }); }
export function useForumPosts(forumId: string) { return useQuery({ queryKey: lmsKeys.posts(forumId), queryFn: () => fetchForumPosts(forumId), enabled: !!forumId }); }

// Mutations
export function useUploadCourseMaterial() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: MaterialInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "course_materials");
      const result = await uploadCourseMaterial(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "course_material.uploaded", entityType: "course_material", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: lmsKeys.all }); },
  });
}

export function useCreateLMSAssignment() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: AssignmentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "lms_assignments");
      const result = await createLMSAssignment(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "lms_assignment.created", entityType: "lms_assignment", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: lmsKeys.all }); },
  });
}

export function useSubmitAssignment() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ assignmentId, input }: { assignmentId: string; input: SubmissionInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "assignment_submissions");
      const result = await submitAssignment(assignmentId, user?.id || '', input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "assignment.submitted", entityType: "assignment_submission", entityId: result?.id, details: { assignmentId } });
      return result;
    },
    onSuccess: async (_, variables) => { await queryClient.invalidateQueries({ queryKey: lmsKeys.submissions(variables.assignmentId) }); },
  });
}

export function useGradeSubmission() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ submissionId, input }: { submissionId: string; input: GradeInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "assignment_submissions", submissionId);
      const result = await gradeAssignmentSubmission(submissionId, user?.id || '', input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "submission.graded", entityType: "assignment_submission", entityId: submissionId, details: { score: input.score } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: lmsKeys.all }); },
  });
}

export function useCreateForum() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: ForumInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "discussion_forums");
      const result = await createDiscussionForum(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "discussion_forum.created", entityType: "discussion_forum", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: lmsKeys.all }); },
  });
}

export function useCreateForumPost() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async ({ forumId, input }: { forumId: string; input: PostInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "forum_posts");
      const result = await createForumPost(forumId, user?.id || '', input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "forum_post.created", entityType: "forum_post", entityId: result?.id, details: { forumId } });
      return result;
    },
    onSuccess: async (_, variables) => { await queryClient.invalidateQueries({ queryKey: lmsKeys.posts(variables.forumId) }); },
  });
}
