import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  school_id: string;
  head_id: string | null;
  created_at: string;
  updated_at: string;
}

export function useDepartments() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("departments")
        .select(
          "id, name, code, description, school_id, head_id, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return (data || []) as Department[];
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}
