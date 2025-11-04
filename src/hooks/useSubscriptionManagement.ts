// @ts-nocheck - Types will regenerate after migration
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

// Subscription Plans
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .order("sort_order", { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateSubscriptionPlan() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (plan: any) => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .insert(plan)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
      toast.success("Subscription plan created successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to create plan: ${error.message}`);
    },
  });
}

export function useUpdateSubscriptionPlan() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...updates }: any) => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
      toast.success("Plan updated successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to update plan: ${error.message}`);
    },
  });
}

export function useDeleteSubscriptionPlan() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (planId: string) => {
      const { error } = await supabase
        .from("subscription_plans")
        .delete()
        .eq("id", planId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
      toast.success("Plan deleted successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to delete plan: ${error.message}`);
    },
  });
}

// Organization Institutions
export function useOrganizationInstitutions(organizationId?: string) {
  return useQuery({
    queryKey: ["organization-institutions", organizationId],
    queryFn: async () => {
      let query = supabase
        .from("organization_institutions")
        .select(`
          *,
          tenant:tenants(id, name, country_code),
          assigned_by_user:profiles!organization_institutions_assigned_by_fkey(full_name)
        `);
      
      if (organizationId) {
        query = query.eq("organization_id", organizationId);
      }
      
      const { data, error } = await query.order("assigned_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useAssignInstitutionToOrg() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ organizationId, tenantId, notes }: any) => {
      const { data, error } = await supabase
        .from("organization_institutions")
        .insert({
          organization_id: organizationId,
          tenant_id: tenantId,
          notes,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
      toast.success("Institution assigned successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to assign institution: ${error.message}`);
    },
  });
}

export function useRemoveInstitutionFromOrg() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const { error } = await supabase
        .from("organization_institutions")
        .delete()
        .eq("id", assignmentId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
      toast.success("Institution removed successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to remove institution: ${error.message}`);
    },
  });
}

export function useUpdateInstitutionStatus() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ assignmentId, status }: { assignmentId: string; status: string }) => {
      const { data, error } = await supabase
        .from("organization_institutions")
        .update({ status })
        .eq("id", assignmentId)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
      toast.success("Institution status updated");
    },
    onError: (error: any) => {
      toast.error(`Failed to update status: ${error.message}`);
    },
  });
}

// Subscription Add-ons
export function useSubscriptionAddons() {
  return useQuery({
    queryKey: ["subscription-addons"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_addons")
        .select("*")
        .eq("is_active", true);
      
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateAddon() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (addon: any) => {
      const { data, error } = await supabase
        .from("subscription_addons")
        .insert(addon)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-addons"] });
      toast.success("Add-on created successfully");
    },
    onError: (error: any) => {
      toast.error(`Failed to create add-on: ${error.message}`);
    },
  });
}

// Available tenants for assignment
export function useAvailableTenants(organizationId?: string) {
  return useQuery({
    queryKey: ["available-tenants", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select(`
          *,
          organization_institutions!left(id, organization_id)
        `)
        .order("name");
      
      if (error) throw error;
      
      // Filter out tenants already assigned to this organization
      return data.filter((tenant: any) => 
        !tenant.organization_institutions?.some(
          (inst: any) => inst.organization_id === organizationId
        )
      );
    },
    enabled: !!organizationId,
  });
}
