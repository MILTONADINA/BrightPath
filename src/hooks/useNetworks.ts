import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Network {
  id: string;
  name: string;
  created_at: string;
  network_users: { count: number }[];
}

export function useNetworks() {
  return useQuery({
    queryKey: ["networks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("networks")
        .select(`
          *,
          network_users(count)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as Network[];
    },
  });
}
