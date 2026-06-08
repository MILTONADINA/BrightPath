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

// ============================================
// Rubric Queries
// ============================================

export async function fetchRubrics(
  _tenantId?: string,
  activeOnly?: boolean
): Promise<GradingRubric[]> {
  try {
    // NOTE: the backend has no /rubrics controller yet. Degrade to an empty
    // list so the page renders its empty state instead of crashing on 404.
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
  const { data } = await backendApi.patch<GradingRubric>(`/rubrics/${id}`, updates);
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
  const { data } = await backendApi.post<SubmissionRubricScore>(
    `/rubrics/submissions/${scoreData.submission_id}/scores`,
    scoreData
  );
  return data;
}

export async function calculateRubricScore(submissionId: string): Promise<number> {
  const { data } = await backendApi.get<{ totalScore: number }>(
    `/rubrics/submissions/${submissionId}/calculate`
  );
  return data.totalScore;
}
