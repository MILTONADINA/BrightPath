/**
 * Grading Rubrics Hook
 * Manages rubrics for standardized grading
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type GradingRubric = Database["public"]["Tables"]["grading_rubrics"]["Row"];
type RubricCriteria = Database["public"]["Tables"]["rubric_criteria"]["Row"];
type RubricLevel = Database["public"]["Tables"]["rubric_levels"]["Row"];
type SubmissionRubricScore =
  Database["public"]["Tables"]["submission_rubric_scores"]["Row"];

export interface RubricWithDetails extends GradingRubric {
  criteria?: (RubricCriteria & { levels?: RubricLevel[] })[];
}

export interface RubricScoreWithDetails extends SubmissionRubricScore {
  criteria?: RubricCriteria;
  level?: RubricLevel;
}

// ==================== RUBRIC QUERIES ====================

/**
 * Get all rubrics for the current tenant
 */
export function useRubrics(options?: { activeOnly?: boolean }) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["rubrics", profile?.tenant_id, options?.activeOnly],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("grading_rubrics")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("name");

      if (options?.activeOnly) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as GradingRubric[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get a single rubric with all its criteria and levels
 */
export function useRubricDetails(rubricId: string) {
  return useQuery({
    queryKey: ["rubric-details", rubricId],
    queryFn: async () => {
      if (!rubricId) return null;

      // Fetch rubric
      const { data: rubric, error: rubricError } = await supabase
        .from("grading_rubrics")
        .select("*")
        .eq("id", rubricId)
        .single();

      if (rubricError) throw rubricError;

      // Fetch criteria with levels
      const { data: criteria, error: criteriaError } = await supabase
        .from("rubric_criteria")
        .select(
          `
          *,
          levels:rubric_levels(*)
        `
        )
        .eq("rubric_id", rubricId)
        .order("sort_order");

      if (criteriaError) throw criteriaError;

      return {
        ...rubric,
        criteria: criteria.map((c) => ({
          ...c,
          levels:
            (c.levels as RubricLevel[])?.sort((a, b) => b.points - a.points) ||
            [],
        })),
      } as RubricWithDetails;
    },
    enabled: !!rubricId,
  });
}

// ==================== RUBRIC MUTATIONS ====================

/**
 * Create a new rubric
 */
export function useCreateRubric() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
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
    }) => {
      if (!profile?.tenant_id || !profile?.id)
        throw new Error("Not authenticated");

      // Create rubric
      const { data: rubric, error: rubricError } = await supabase
        .from("grading_rubrics")
        .insert({
          tenant_id: profile.tenant_id,
          created_by: profile.id,
          name: data.name,
          description: data.description,
          max_points: data.max_points,
          is_template: data.is_template || false,
        })
        .select()
        .single();

      if (rubricError) throw rubricError;

      // Create criteria and levels
      if (data.criteria && data.criteria.length > 0) {
        for (const criteriaData of data.criteria) {
          const { data: criteria, error: criteriaError } = await supabase
            .from("rubric_criteria")
            .insert({
              rubric_id: rubric.id,
              tenant_id: profile.tenant_id,
              name: criteriaData.name,
              description: criteriaData.description,
              points: criteriaData.points,
              sort_order: criteriaData.sort_order,
            })
            .select()
            .single();

          if (criteriaError) throw criteriaError;

          // Create levels for this criteria
          if (criteriaData.levels && criteriaData.levels.length > 0) {
            const { error: levelsError } = await supabase
              .from("rubric_levels")
              .insert(
                criteriaData.levels.map((level) => ({
                  criteria_id: criteria.id,
                  tenant_id: profile.tenant_id,
                  name: level.name,
                  description: level.description,
                  points: level.points,
                  sort_order: level.sort_order,
                }))
              );

            if (levelsError) throw levelsError;
          }
        }
      }

      return rubric;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Rubric created successfully");
    },
    onError: (error) => {
      toast.error("Failed to create rubric: " + error.message);
    },
  });
}

/**
 * Update a rubric
 */
export function useUpdateRubric() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      name?: string;
      description?: string;
      max_points?: number;
      is_active?: boolean;
      is_template?: boolean;
    }) => {
      const { data: rubric, error } = await supabase
        .from("grading_rubrics")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return rubric;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      queryClient.invalidateQueries({
        queryKey: ["rubric-details", variables.id],
      });
      toast.success("Rubric updated successfully");
    },
    onError: (error) => {
      toast.error("Failed to update rubric: " + error.message);
    },
  });
}

/**
 * Delete a rubric
 */
export function useDeleteRubric() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("grading_rubrics")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Rubric deleted successfully");
    },
    onError: (error) => {
      toast.error("Failed to delete rubric: " + error.message);
    },
  });
}

// ==================== RUBRIC SCORING ====================

/**
 * Get rubric scores for a submission
 */
export function useSubmissionRubricScores(submissionId: string) {
  return useQuery({
    queryKey: ["submission-rubric-scores", submissionId],
    queryFn: async () => {
      if (!submissionId) return [];

      const { data, error } = await supabase
        .from("submission_rubric_scores")
        .select(
          `
          *,
          criteria:rubric_criteria(*),
          level:rubric_levels(*)
        `
        )
        .eq("submission_id", submissionId);

      if (error) throw error;
      return data as RubricScoreWithDetails[];
    },
    enabled: !!submissionId,
  });
}

/**
 * Save rubric score for a criteria
 */
export function useSaveRubricScore() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      submission_id: string;
      criteria_id: string;
      level_id?: string;
      points_awarded: number;
      feedback?: string;
    }) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");

      // Upsert the score
      const { data: score, error } = await supabase
        .from("submission_rubric_scores")
        .upsert(
          {
            submission_id: data.submission_id,
            criteria_id: data.criteria_id,
            level_id: data.level_id,
            points_awarded: data.points_awarded,
            feedback: data.feedback,
            tenant_id: profile.tenant_id,
          },
          {
            onConflict: "submission_id,criteria_id",
          }
        )
        .select()
        .single();

      if (error) throw error;
      return score;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["submission-rubric-scores", variables.submission_id],
      });
    },
    onError: (error) => {
      toast.error("Failed to save score: " + error.message);
    },
  });
}

/**
 * Calculate total rubric score (calls RPC)
 */
export function useCalculateRubricScore() {
  return useMutation({
    mutationFn: async (submissionId: string) => {
      const { data, error } = await supabase.rpc("calculate_rubric_score", {
        p_submission_id: submissionId,
      });

      if (error) throw error;
      return data as number;
    },
  });
}
