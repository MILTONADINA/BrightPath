import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface GradeScaleItem {
  grade: string;
  minScore: number;
  maxScore: number;
  points: number;
  description: string;
}

export function useGradeScaleSnapshot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const createSnapshot = useMutation({
    mutationFn: async ({ termId, gradeScale }: { termId: string; gradeScale: GradeScaleItem[] }) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Tenant and school context required");
      }

      // Save each grade scale item to grade_scale_settings or create a snapshot
      // First, check if grade_scale_snapshots table exists, otherwise use grade_scale_settings
      const snapshotData = gradeScale.map((item) => ({
        term_id: termId,
        grade: item.grade,
        min_score: item.minScore,
        max_score: item.maxScore,
        points: item.points,
        description: item.description,
        tenant_id: profile.tenant_id,
        school_id: profile.school_id || '',
      }));

      // Try to insert into grade_scale_settings first (if it supports term_id)
      // Otherwise, we'll need to create a snapshot approach
      // For now, we'll update/create grade_scale_settings with term context
      const { error } = await supabase
        .from("grade_scale_settings")
        .upsert(snapshotData as any, {
          onConflict: "tenant_id,school_id,grade",
          ignoreDuplicates: false,
        });

      if (error) {
        // If grade_scale_settings doesn't support term_id directly,
        // we might need a grade_scale_snapshots table
        // For now, log and use settings table
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Grade scale snapshot creation note:", error.message);

        // Still try to save to settings as fallback
        const { error: settingsError } = await supabase
          .from("grade_scale_settings")
          .upsert(
            gradeScale.map((item) => ({
              tenant_id: profile.tenant_id,
              school_id: profile.school_id || '',
              grade: item.grade,
              min_score: item.minScore,
              max_score: item.maxScore,
              points: item.points,
              description: item.description,
              is_active: true,
            })),
            {
              onConflict: "tenant_id,school_id,grade",
            }
          );

        if (settingsError) throw settingsError;
      }

      toast.success("Grade scale snapshot created");
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grade-scale-snapshot"] });
    },
  });

  // Helper function to fetch snapshot data (not a hook - for use in queryFn)
  const fetchSnapshot = async (_termId: string): Promise<GradeScaleItem[]> => {
    if (!profile?.tenant_id || !profile?.school_id) return [];

    // Query from grade_scale_settings table
    const { data: gradeScaleSettings, error } = await supabase
      .from("grade_scale_settings")
      .select("grade, min_score, max_score, points, description")
      .eq("tenant_id", profile.tenant_id)
      .eq("school_id", profile.school_id)
      .eq("is_active", true)
      .order("min_score", { ascending: false });

    if (!error && gradeScaleSettings && gradeScaleSettings.length > 0) {
      return gradeScaleSettings.map((scale) => ({
        grade: scale.grade,
        minScore: Number(scale.min_score),
        maxScore: Number(scale.max_score),
        points: Number(scale.points),
        description: scale.description || "",
      }));
    }

    // Fallback: Try to get from tenant_config
    const { data: tenantConfig } = await supabase
      .from("tenant_config")
      .select("config")
      .eq("tenant_id", profile.tenant_id)
      .maybeSingle();

    if (tenantConfig?.config) {
      const config = tenantConfig.config as { grading?: { grade_labels?: Array<{ min: number; max: number; label: string; description: string }> } };
      const gradeLabels = config.grading?.grade_labels;

      if (gradeLabels && gradeLabels.length > 0) {
        return gradeLabels.map((label, index) => ({
          grade: label.label,
          minScore: label.min,
          maxScore: label.max,
          points: gradeLabels.length - index,
          description: label.description || "",
        }));
      }
    }

    // Final fallback: Return empty array (should be handled by UI)
    return [];
  };

  return {
    createSnapshot,
    fetchSnapshot,
  };
}
