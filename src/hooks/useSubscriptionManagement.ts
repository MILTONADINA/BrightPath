import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";


type SubscriptionPlanInsert = Database['public']['Tables']['subscription_plans']['Insert'];
type SubscriptionPlanUpdate = Database['public']['Tables']['subscription_plans']['Update'];

import { useAuth } from "@/contexts/AuthContext";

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
    mutationFn: async (plan: SubscriptionPlanInsert) => {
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to create plan';
      toast.error(`Failed to create plan: ${message}`);
    },
  });
}

export function useUpdateSubscriptionPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<SubscriptionPlanUpdate>) => {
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to update plan';
      toast.error(`Failed to update plan: ${message}`);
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to delete plan';
      toast.error(`Failed to delete plan: ${message}`);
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
    mutationFn: async ({ organizationId, tenantId, notes }: { organizationId: string; tenantId: string; notes?: string }) => {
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to assign institution';
      toast.error(`Failed to assign institution: ${message}`);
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to remove institution';
      toast.error(`Failed to remove institution: ${message}`);
    },
  });
}

// export function useUpdateInstitutionStatus() {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: async ({ assignmentId, status }: { assignmentId: string; status: string }) => {
//       const { data, error } = await supabase
//         .from("organization_institutions")
//         // @ts-expect-error - status column does not exist in schema
//         .update({ status } as any)
//         .eq("id", assignmentId)
//         .select()
//         .single();

//       if (error) throw error;
//       return data;
//     },
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
//       toast.success("Institution status updated");
//     },
//     onError: (error: unknown) => {
//       const message = error instanceof Error ? error.message : 'Failed to update status';
//       toast.error(`Failed to update status: ${message}`);
//     },
//   });
// }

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
    mutationFn: async (addon: Database["public"]["Tables"]["subscription_addons"]["Insert"]) => {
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
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to create add-on';
      toast.error(`Failed to create add-on: ${message}`);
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
      return data.filter((tenant: { organization_institutions?: Array<{ organization_id?: string }> | null }) =>
        !tenant.organization_institutions?.some(
          (inst: { organization_id?: string }) => inst.organization_id === organizationId
        )
      );
    },
    enabled: !!organizationId,
  });
}
// Get current user's organization
export function useUserOrganization() {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ["user-organization", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      
      const { data, error } = await supabase
        .from("org_users")
        .select("organization_id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (error) throw error;
      return data?.organization_id || null;
    },
    enabled: !!user?.id,
  });
}
