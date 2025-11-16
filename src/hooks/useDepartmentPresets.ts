import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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
        .select("institution_level")
        .eq("id", profile.school_id)
        .single();

      if (!(school as { institution_level?: string | null })?.institution_level) return [];

      // Get presets for this level
      const institutionLevel = (school as { institution_level: string }).institution_level;
      const { data, error } = await supabase
        .from("department_presets")
        .select("id, institution_level, name, code, type, tags, description, sort_order")
        .eq("institution_level", institutionLevel)
        .order("sort_order");

      if (error) throw error;
      return (data || []) as DepartmentPreset[];
    },
    enabled: !!profile?.school_id,
  });
}
