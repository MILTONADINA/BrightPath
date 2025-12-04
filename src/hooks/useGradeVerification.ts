import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logGradeRelease, logGradeVerification } from "@/lib/audit/auditLogger";

export function useVerifyAsHOD() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Get user profile for tenant_id
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile?.tenant_id) {
        throw new Error("User profile not found");
      }

      const { data, error } = await supabase
        .from("assessments")
        .update({
          status: "verified",
          hod_verified_by: user.id,
          hod_verified_at: new Date().toISOString()
        })
        .eq("id", assessmentId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "submitted")
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Assessment not found or already verified");

      // Log audit event
      await logGradeVerification(assessmentId, "hod", data.name || "Assessment");

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment verified as HOD");
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify: ${error.message}`);
    },
  });
}

export function useVerifyAsExamOfficer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("assessments")
        .update({
          status: "verified",
          exam_verified_by: user.id,
          exam_verified_at: new Date().toISOString()
        })
        .eq("id", assessmentId)
        .eq("status", "verified")
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Assessment not found or not in verified status");

      // Log audit event
      await logGradeVerification(assessmentId, "exam_officer", data.name || "Assessment");

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment verified by Exam Officer");
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify: ${error.message}`);
    },
  });
}

export function useReleaseGrades() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("assessments")
        .update({
          status: "released",
          released_by: user.id,
          released_at: new Date().toISOString()
        })
        .eq("id", assessmentId)
        .eq("status", "verified")
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Assessment not found or not verified");

      // Log audit event for grade release
      await logGradeRelease(
        assessmentId,
        data.name || "Assessment",
        data.class_section_id
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Grades released to students");
    },
    onError: (error: Error) => {
      toast.error(`Failed to release: ${error.message}`);
    },
  });
}

export function useRejectAssessment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ assessmentId, reason }: { assessmentId: string; reason: string }) => {
      const { data, error } = await supabase
        .from("assessments")
        .update({
          status: "draft",
          hod_comments: reason
        })
        .eq("id", assessmentId)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Assessment not found");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment returned to teacher");
    },
    onError: (error: Error) => {
      toast.error(`Failed to reject: ${error.message}`);
    },
  });
}
