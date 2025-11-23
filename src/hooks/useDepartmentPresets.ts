import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface DepartmentPreset {
  id: string;
  institution_level: string;
  name: string;
  code: string;
  type: "academic" | "administrative";
  tags: string[];
  description: string | null;
  sort_order: number;
}

export function useDepartmentPresets() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["department-presets", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      // Get school's institution level
      const { data: school } = await supabase
        .from("schools")
        .select("type, institution_level")
        .eq("id", profile.school_id)
        .single();

      const institutionLevel = (school as any)?.institution_level || (school as any)?.type;
      if (!institutionLevel) return [];

      // Get presets for this level
      const { data, error } = await (supabase as any)
        .from("department_presets")
        .select("id, institution_level, name, code, type, tags, description, sort_order")
        .eq("institution_level", institutionLevel)
        .order("sort_order");

      if (error) throw error;
      return (data || []) as any[];
    },
    enabled: !!profile?.school_id,
  });
}
