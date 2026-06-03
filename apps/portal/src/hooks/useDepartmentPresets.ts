import { useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { DepartmentPreset } from "@/lib/api/staff";

export function useDepartmentPresets() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["department-presets", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      // Get school's institution level
      const institutionLevel = await staffApi.getSchoolInstitutionLevel(profile.school_id);

      if (!institutionLevel) return [];

      // Get presets for this level
      return staffApi.fetchDepartmentPresets(institutionLevel);
    },
    enabled: !!profile?.school_id,
  });
}
