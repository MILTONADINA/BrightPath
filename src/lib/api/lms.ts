/**
 * LMS (Learning Management System) API Service
 * 
 * Handles course materials, assignments, submissions, and discussions
 */

import { supabase } from '@/integrations/supabase/client';

export interface CourseMaterial {
    id: string;
    tenant_id: string;
    organization_id: string;
    course_id?: string | null;
    subject_id?: string | null;
    class_id?: string | null;
    material_type: 'document' | 'video' | 'audio' | 'link' | 'presentation' | 'ebook' | 'interactive';
    title: string;
    description?: string | null;
    file_url?: string | null;
    external_url?: string | null;
    file_size_bytes?: number | null;
    duration_seconds?: number | null;
    uploaded_by: string;
    visibility: 'public' | 'students_only' | 'draft';
    display_order?: number | null;
    created_at: string;
    updated_at: string;
}

export interface LMSAssignment {
    id: string;
    tenant_id: string;
    course_id?: string | null;
    course_offering_id?: string | null;
    subject_id?: string | null;
    class_id?: string | null;
    title: string;
    description: string;
    instructions?: string | null;
    max_score: number;
    due_date?: string | null;
    allow_late_submission: boolean;
    late_penalty_percent?: number | null;
    created_by: string;
    is_published: boolean;
    created_at: string;
    updated_at: string;
}

export interface AssignmentSubmission {
    id: string;
    tenant_id: string;
    assignment_id: string;
    student_id: string;
    submission_text?: string | null;
    file_urls?: string[] | null;
    submitted_at?: string | null;
    status: 'draft' | 'submitted' | 'graded' | 'returned';
    score?: number | null;
    feedback?: string | null;
    graded_by?: string | null;
    graded_at?: string | null;
    created_at: string;
    updated_at: string;
}

export interface DiscussionForum {
    id: string;
    tenant_id: string;
    course_id?: string | null;
    subject_id?: string | null;
    class_id?: string | null;
    title: string;
    description?: string | null;
    created_by: string;
    is_locked: boolean;
    created_at: string;
    updated_at: string;
}

export interface ForumPost {
    id: string;
    tenant_id: string;
    forum_id: string;
    parent_post_id?: string | null;
    author_id: string;
    content: string;
    attachments?: Record<string, unknown>[] | null;
    is_pinned: boolean;
    created_at: string;
    updated_at: string;
}

/**
 * Upload course material
 */
export async function uploadCourseMaterial(
    input: Omit<CourseMaterial, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
    userId: string
) {
    const { data, error } = await supabase
        .from('course_materials')
        .insert({
            ...input,
            uploaded_by: userId,
        })
        .select()
        .single();

    if (error) throw error;
    return data as CourseMaterial;
}

/**
 * Fetch course materials
 */
export async function fetchCourseMaterials(params: {
    courseId?: string;
    subjectId?: string;
    classId?: string;
}) {
    let query = supabase
        .from('course_materials')
        .select('*')
        .eq('visibility', 'students_only')
        .order('display_order', { ascending: true });

    if (params.courseId) {
        query = query.eq('course_id', params.courseId);
    }
    if (params.subjectId) {
        query = query.eq('subject_id', params.subjectId);
    }
    if (params.classId) {
        query = query.eq('class_id', params.classId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as CourseMaterial[];
}

/**
 * Create assignment
 */
export async function createLMSAssignment(
    input: Omit<LMSAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
    userId: string
) {
    const { data, error } = await supabase
        .from('lms_assignments')
        .insert({
            ...input,
            created_by: userId,
        })
        .select()
        .single();

    if (error) throw error;
    return data as LMSAssignment;
}

/**
 * Fetch assignments
 */
export async function fetchLMSAssignments(params: {
    courseId?: string;
    classId?: string;
    isPublished?: boolean;
}) {
    let query = supabase
        .from('lms_assignments')
        .select('*')
        .order('due_date', { ascending: true });

    if (params.courseId) {
        query = query.eq('course_id', params.courseId);
    }
    if (params.classId) {
        query = query.eq('class_id', params.classId);
    }
    if (params.isPublished !== undefined) {
        query = query.eq('is_published', params.isPublished);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as LMSAssignment[];
}

/**
 * Submit assignment
 */
export async function submitAssignment(
    assignmentId: string,
    studentId: string,
    input: {
        submission_text?: string;
        file_urls?: string[];
    }
) {
    const { data, error } = await supabase
        .from('assignment_submissions')
        .upsert({
            assignment_id: assignmentId,
            student_id: studentId,
            ...input,
            submitted_at: new Date().toISOString(),
            status: 'submitted',
        })
        .select()
        .single();

    if (error) throw error;
    return data as AssignmentSubmission;
}

/**
 * Grade assignment submission
 */
export async function gradeAssignmentSubmission(
    submissionId: string,
    userId: string,
    input: {
        score: number;
        feedback?: string;
    }
) {
    const { data, error } = await supabase
        .from('assignment_submissions')
        .update({
            score: input.score,
            feedback: input.feedback,
            graded_by: userId,
            graded_at: new Date().toISOString(),
            status: 'graded',
        })
        .eq('id', submissionId)
        .select()
        .single();

    if (error) throw error;
    return data as AssignmentSubmission;
}

/**
 * Fetch student submissions for an assignment
 */
export async function fetchAssignmentSubmissions(assignmentId: string) {
    const { data, error } = await supabase
        .from('assignment_submissions')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        admission_number
      )
    `)
        .eq('assignment_id', assignmentId)
        .order('submitted_at', { ascending: true });

    if (error) throw error;
    return data;
}

/**
 * Create discussion forum
 */
export async function createDiscussionForum(
    input: Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
    userId: string
) {
    const { data, error } = await supabase
        .from('discussion_forums')
        .insert({
            ...input,
            created_by: userId,
        })
        .select()
        .single();

    if (error) throw error;
    return data as DiscussionForum;
}

/**
 * Fetch discussion forums
 */
export async function fetchDiscussionForums(params: {
    courseId?: string;
    classId?: string;
}) {
    let query = supabase
        .from('discussion_forums')
        .select('*')
        .eq('is_locked', false)
        .order('created_at', { ascending: false });

    if (params.courseId) {
        query = query.eq('course_id', params.courseId);
    }
    if (params.classId) {
        query = query.eq('class_id', params.classId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as DiscussionForum[];
}

/**
 * Create forum post
 */
export async function createForumPost(
    forumId: string,
    userId: string,
    input: {
        content: string;
        parent_post_id?: string;
        attachments?: Record<string, unknown>[];
    }
) {
    const { data, error } = await supabase
        .from('forum_posts')
        .insert({
            forum_id: forumId,
            author_id: userId,
            ...input,
            is_pinned: false,
        })
        .select()
        .single();

    if (error) throw error;
    return data as ForumPost;
}

/**
 * Fetch forum posts
 */
export async function fetchForumPosts(forumId: string) {
    const { data, error } = await supabase
        .from('forum_posts')
        .select(`
      *,
      author:users!forum_posts_author_id_fkey (
        id,
        email,
        profiles (
          full_name,
          avatar_url
        )
      )
    `)
        .eq('forum_id', forumId)
        .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
}
