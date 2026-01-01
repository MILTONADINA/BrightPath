/**
 * React Query Hooks for LMS
 * 
 * Course materials, assignments, submissions, and forums
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    uploadCourseMaterial,
    fetchCourseMaterials,
    createLMSAssignment,
    fetchLMSAssignments,
    submitAssignment,
    gradeAssignmentSubmission,
    fetchAssignmentSubmissions,
    createDiscussionForum,
    fetchDiscussionForums,
    createForumPost,
    fetchForumPosts,
} from '@/lib/api/lms';
import type { CourseMaterial, LMSAssignment, DiscussionForum } from '@/lib/api/lms';

type LMSQueryParams = Record<string, string | boolean | undefined>;
type MaterialInput = Omit<CourseMaterial, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type AssignmentInput = Omit<LMSAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type SubmissionInput = { submission_text?: string; file_urls?: string[] };
type GradeInput = { score: number; feedback?: string };
type ForumInput = Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;
type PostInput = { content: string; parent_post_id?: string; attachments?: Record<string, unknown> };

// Query Keys
export const lmsKeys = {
    all: ['lms'] as const,
    materials: (params: LMSQueryParams) => [...lmsKeys.all, 'materials', params] as const,
    assignments: (params: LMSQueryParams) => [...lmsKeys.all, 'assignments', params] as const,
    submissions: (assignmentId: string) => [...lmsKeys.all, 'submissions', assignmentId] as const,
    forums: (params: LMSQueryParams) => [...lmsKeys.all, 'forums', params] as const,
    posts: (forumId: string) => [...lmsKeys.all, 'posts', forumId] as const,
};

/**
 * Fetch course materials
 */
export function useCourseMaterials(params: {
    courseId?: string;
    subjectId?: string;
    classId?: string;
}) {
    return useQuery({
        queryKey: lmsKeys.materials(params),
        queryFn: () => fetchCourseMaterials(params),
        enabled: !!(params.courseId || params.subjectId || params.classId),
    });
}

/**
 * Upload course material
 */
export function useUploadCourseMaterial() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: MaterialInput) => uploadCourseMaterial(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.all });
        },
    });
}

/**
 * Fetch LMS assignments
 */
export function useLMSAssignments(params: {
    courseId?: string;
    classId?: string;
    isPublished?: boolean;
}) {
    return useQuery({
        queryKey: lmsKeys.assignments(params),
        queryFn: () => fetchLMSAssignments(params),
    });
}

/**
 * Create LMS assignment
 */
export function useCreateLMSAssignment() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: AssignmentInput) => createLMSAssignment(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.all });
        },
    });
}

/**
 * Submit assignment
 */
export function useSubmitAssignment() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ assignmentId, input }: { assignmentId: string; input: SubmissionInput }) =>
            submitAssignment(assignmentId, user?.id || '', input),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.submissions(variables.assignmentId) });
        },
    });
}

/**
 * Fetch assignment submissions
 */
export function useAssignmentSubmissions(assignmentId: string) {
    return useQuery({
        queryKey: lmsKeys.submissions(assignmentId),
        queryFn: () => fetchAssignmentSubmissions(assignmentId),
        enabled: !!assignmentId,
    });
}

/**
 * Grade assignment submission
 */
export function useGradeSubmission() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ submissionId, input }: { submissionId: string; input: GradeInput }) =>
            gradeAssignmentSubmission(submissionId, user?.id || '', input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.all });
        },
    });
}

/**
 * Fetch discussion forums
 */
export function useDiscussionForums(params: {
    courseId?: string;
    classId?: string;
}) {
    return useQuery({
        queryKey: lmsKeys.forums(params),
        queryFn: () => fetchDiscussionForums(params),
    });
}

/**
 * Create discussion forum
 */
export function useCreateForum() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: ForumInput) => createDiscussionForum(input, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.all });
        },
    });
}

/**
 * Fetch forum posts
 */
export function useForumPosts(forumId: string) {
    return useQuery({
        queryKey: lmsKeys.posts(forumId),
        queryFn: () => fetchForumPosts(forumId),
        enabled: !!forumId,
    });
}

/**
 * Create forum post
 */
export function useCreateForumPost() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ forumId, input }: { forumId: string; input: PostInput }) =>
            createForumPost(forumId, user?.id || '', input),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: lmsKeys.posts(variables.forumId) });
        },
    });
}
