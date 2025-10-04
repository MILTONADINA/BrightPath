import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type Tenant = {
  id: string;
  name: string;
  organization_id: string;
  country_code: string;
  currency: string;
  tier: "free" | "gold" | "silver" | "platinum" | "diamond" | "custom";
  active: boolean;
  subdomain: string | null;
  institution_level: "primary" | "secondary" | "tvet" | "university";
  region: string;
  custom_domain: string | null;
  created_at: string;
  updated_at: string;
};

export function useTenants() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select(`
          id,
          name,
          organization_id,
          country_code,
          currency,
          tier,
          active,
          subdomain,
          institution_level,
          region,
          custom_domain,
          created_at,
          updated_at
        `)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data as Tenant[];
    },
  });

  const createTenant = useMutation({
    mutationFn: async (newTenant: Omit<Tenant, "id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("tenants")
        .insert([newTenant])
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Failed to create tenant");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant created successfully",
      });
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const updateTenant = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Tenant> }) => {
      const { data, error } = await supabase
        .from("tenants")
        .update(updates)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Tenant not found");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant updated successfully",
      });
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const deleteTenant = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tenants").delete().eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      toast({
        title: "Success",
        description: "Tenant deleted successfully",
      });
    },
    onError: (error) => {
      const { getErrorMessage } = require('@/lib/error-types');
      toast({
        title: "Error",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  return {
    tenants,
    isLoading,
    createTenant,
    updateTenant,
    deleteTenant,
  };
}
