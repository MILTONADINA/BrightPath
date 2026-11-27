import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type {
  SubscriptionPlanData as SubscriptionPlan,
  OrganizationInstitution,
  SubscriptionAddon,
} from "@/lib/api/financial";

// Subscription Plans
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      return financialApi.fetchSubscriptionPlans();
    },
  });
}

export function useCreateSubscriptionPlan() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    // UpsertSubscriptionPlanInput, not a plan row: `monthly_price`/
    // `yearly_price` are @IsExactMoney decimal STRINGS on the wire.
    mutationFn: async (plan: financialApi.UpsertSubscriptionPlanInput) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "subscription_plans");

      const result = await financialApi.createSubscriptionPlan(plan);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "subscription_plan.created",
        entityType: "subscription_plan",
        details: { name: plan.name, monthly_price: plan.monthly_price },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Subscription plan created successfully");
      void queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to create plan';
      toast.error(`Failed to create plan: ${message}`);
    },
  });
}

export function useUpdateSubscriptionPlan() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & financialApi.UpsertSubscriptionPlanInput) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "subscription_plans", id);

      const result = await financialApi.updateSubscriptionPlan(id, updates);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "subscription_plan.updated",
        entityType: "subscription_plan",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Plan updated successfully");
      void queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to update plan';
      toast.error(`Failed to update plan: ${message}`);
    },
  });
}

export function useDeleteSubscriptionPlan() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (planId: string) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "subscription_plans", planId);

      const result = await financialApi.deleteSubscriptionPlan(planId);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "subscription_plan.deleted",
        entityType: "subscription_plan",
        entityId: planId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Plan deleted successfully");
      void queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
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
      if (!organizationId) return [];
      return financialApi.fetchOrganizationInstitutions(organizationId);
    },
    enabled: !!organizationId,
  });
}

export function useAssignInstitutionToOrg() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ organizationId, tenantId, notes }: { organizationId: string; tenantId: string; notes?: string }) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "organization_institutions");

      const result = await financialApi.assignInstitutionToOrg(organizationId, tenantId);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "organization.institution_assigned",
        entityType: "organization_institution",
        entityId: tenantId,
        details: { organizationId, tenantId, notes },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Institution assigned successfully");
      void queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to assign institution';
      toast.error(`Failed to assign institution: ${message}`);
    },
  });
}

export function useRemoveInstitutionFromOrg() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    // DELETE /finance/organizations/:orgId/institutions/:tenantId is keyed by
    // the organization and the member tenant, not by an assignment row id.
    mutationFn: async ({ organizationId, tenantId }: { organizationId: string; tenantId: string }) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "organization_institutions", tenantId);

      const result = await financialApi.removeInstitutionFromOrg(organizationId, tenantId);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "organization.institution_removed",
        entityType: "organization_institution",
        entityId: tenantId,
        details: { removed: true, organizationId },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Institution removed successfully");
      void queryClient.invalidateQueries({ queryKey: ["organization-institutions"] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Failed to remove institution';
      toast.error(`Failed to remove institution: ${message}`);
    },
  });
}

// Subscription Add-ons
export function useSubscriptionAddons() {
  return useQuery({
    queryKey: ["subscription-addons"],
    queryFn: async () => {
      return financialApi.fetchSubscriptionAddons();
    },
  });
}

export function useCreateAddon() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (addon: financialApi.CreateSubscriptionAddonInput) => {
      if (!profile?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "subscription_addons");

      const result = await financialApi.createSubscriptionAddon(addon);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "subscription_addon.created",
        entityType: "subscription_addon",
        entityId: result?.id,
        details: { name: addon.name },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Add-on created successfully");
      void queryClient.invalidateQueries({ queryKey: ["subscription-addons"] });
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
      if (!organizationId) return [];
      return financialApi.fetchAvailableTenantsForOrg(organizationId);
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
      return financialApi.fetchUserOrganization(user.id);
    },
    enabled: !!user?.id,
  });
}
