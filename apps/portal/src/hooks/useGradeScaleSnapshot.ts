import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as gradesApi from "@/lib/api/grades";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { GradeScaleItem } from "@/lib/api/grades";

export function useGradeScaleSnapshot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const createSnapshot = useMutation({
    mutationFn: async ({ termId, gradeScale }: { termId: string; gradeScale: gradesApi.GradeScaleItem[] }) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) {
        throw new Error("Tenant and school context required");
      }

      // Authorization check
      await requirePermission(profile.id, "create", "grade_scales");

      // Tenant is derived server-side from the JWT — never sent from the client.
      const result = await gradesApi.createGradeScaleSnapshot(termId, gradeScale);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "grade_scale_snapshot.created",
        entityType: "grade_scale_snapshot",
        entityId: termId,
        details: { termId, scaleSize: gradeScale.length },
      });

      toast.success("Grade scale snapshot created");
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["grade-scale-snapshot"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create snapshot: ${error.message}`);
    },
  });

  // Helper function to fetch the tenant grade scale (not a hook - for use in
  // queryFn). Tenant is derived server-side from the JWT.
  const fetchSnapshot = async (_termId: string): Promise<gradesApi.GradeScaleItem[]> => {
    if (!profile?.tenant_id) return [];
    return gradesApi.fetchGradeScaleSnapshot();
  };

  return {
    createSnapshot,
    fetchSnapshot,
  };
}
