/**
 * Rubrics API Service
 *
 * Handles grading rubrics, criteria, levels, and scoring.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import type { Database } from '@/integrations/supabase/types';

// ============================================
// Types
// ============================================

type GradingRubric = Database['public']['Tables']['grading_rubrics']['Row'];
type RubricCriteria = Database['public']['Tables']['rubric_criteria']['Row'];
type RubricLevel = Database['public']['Tables']['rubric_levels']['Row'];
type SubmissionRubricScore = Database['public']['Tables']['submission_rubric_scores']['Row'];

export interface RubricWithDetails extends GradingRubric {
  criteria?: (RubricCriteria & { levels?: RubricLevel[] })[];
}

export interface RubricScoreWithDetails extends SubmissionRubricScore {
  criteria?: RubricCriteria;
  level?: RubricLevel;
}

export type { GradingRubric, RubricCriteria, RubricLevel, SubmissionRubricScore };

/**
 * Whether the per-rubric active/inactive toggle is available. The
 * `grading_rubrics` table has no `is_active` column yet — enabling the toggle
 * requires an owner-gated PROD migration. Until that lands the toggle is shown
 * disabled with a coming-soon tooltip and `is_active` is never sent to the API.
 * Flip to `true` once the migration adds `grading_rubrics.is_active`.
 */
export const RUBRIC_ACTIVE_TOGGLE_AVAILABLE = false;

// ============================================
// Rubric Queries
// ============================================

export async function fetchRubrics(
  _tenantId?: string,
  activeOnly?: boolean
): Promise<GradingRubric[]> {
  try {
    // Full rubric CRUD now lives behind /rubrics (list/detail/create/update/
    // delete) and /rubrics/submissions/* (scoring). Only the active/inactive
    // toggle is still owner-gated (needs a grading_rubrics.is_active column —
    // see RUBRIC_ACTIVE_TOGGLE_AVAILABLE). We still degrade a failed list to an
    // empty array so the page renders its empty state instead of crashing.
    const { data } = await backendApi.get<GradingRubric[] | { data: GradingRubric[] }>('/rubrics', {
      params: { activeOnly },
    });
    return Array.isArray(data) ? data : (data?.data ?? []);
  } catch {
    return [];
  }
}

export async function fetchRubricDetails(rubricId: string): Promise<RubricWithDetails> {
  const { data } = await backendApi.get<RubricWithDetails>(`/rubrics/${rubricId}`);
  return data;
}

// ============================================
// Rubric Mutations
// ============================================

export interface CreateRubricInput {
  name: string;
  description?: string;
  max_points: number;
  is_template?: boolean;
  criteria?: {
    name: string;
    description?: string;
    points: number;
    sort_order: number;
    levels: {
      name: string;
      description?: string;
      points: number;
      sort_order: number;
    }[];
  }[];
}

export async function createRubric(
  input: CreateRubricInput,
  _tenantId?: string,
  _userId?: string
): Promise<GradingRubric> {
  const { data } = await backendApi.post<GradingRubric>('/rubrics', input);
  return data;
}

export async function updateRubric(
  id: string,
  updates: {
    name?: string;
    description?: string;
    max_points?: number;
    is_active?: boolean;
    is_template?: boolean;
  }
): Promise<GradingRubric> {
  // `is_active` has no backing column yet (owner-gated migration); strip it so
  // we never send a field the backend UpdateRubricDto would reject.
  const { is_active: _isActive, ...payload } = updates;
  void _isActive;
  const { data } = await backendApi.patch<GradingRubric>(`/rubrics/${id}`, payload);
  return data;
}

export async function deleteRubric(id: string): Promise<void> {
  await backendApi.delete(`/rubrics/${id}`);
}

// ============================================
// Rubric Scoring
// ============================================

export async function fetchSubmissionRubricScores(
  submissionId: string
): Promise<RubricScoreWithDetails[]> {
  const { data } = await backendApi.get<RubricScoreWithDetails[]>(
    `/rubrics/submissions/${submissionId}/scores`
  );
  return data;
}

export async function saveRubricScore(
  scoreData: {
    submission_id: string;
    criteria_id: string;
    level_id?: string;
    points_awarded: number;
    feedback?: string;
  },
  _tenantId?: string
): Promise<SubmissionRubricScore> {
  // `submission_id` is a route param, not a body field. The bound backend
  // SaveRubricScoreDto whitelists only criteria_id/level_id/points_awarded/
  // feedback (forbidNonWhitelisted:true), so sending submission_id in the body
  // would 400. Strip it and post only the DTO fields.
  const { submission_id, ...body } = scoreData;
  const { data } = await backendApi.post<SubmissionRubricScore>(
    `/rubrics/submissions/${submission_id}/scores`,
    body
  );
  return data;
}

export async function calculateRubricScore(submissionId: string): Promise<number> {
  const { data } = await backendApi.get<{ totalScore: number }>(
    `/rubrics/submissions/${submissionId}/calculate`
  );
  return data.totalScore;
}
