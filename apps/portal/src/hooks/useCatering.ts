/**
 * Catering Module Hooks
 *
 * Provides operations for meal plans and kitchen inventory.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as cateringApi from "@/lib/api/catering";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { backendApi } from "@/lib/api/backendApi";

export type { MealPlan, KitchenInventory, FoodOrder, CateringStats, CreateMealPlanInput, DietaryRequirement } from "@/lib/api/catering";

export function useCateringStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["catering-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      const { data } = await backendApi.get<cateringApi.CateringStats>('/boarding/catering/stats');
      return data;
    },
    enabled: !!profile?.tenant_id,
    throwOnError: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useMealPlans(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["meal-plans", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      const { data } = await backendApi.get<cateringApi.MealPlan[]>('/boarding/catering/meal-plans', {
        params: { limit: String(limit ?? 14) },
      });
      return data;
    },
    enabled: !!profile?.tenant_id,
    throwOnError: true,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useCreateMealPlan() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: cateringApi.CreateMealPlanInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "meal_plan");
      const result = await cateringApi.createMealPlan(profile.tenant_id, input);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "meal_plan.created",
        entityType: "meal_plan",
        entityId: result?.id,
        details: { date: input.date, meal_type: input.meal_type },
      });
      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["meal-plans"] }),
        queryClient.invalidateQueries({ queryKey: ["catering-stats"] }),
      ]);
      toast.success("Menu created successfully");
    },
    onError: (error: Error) => toast.error(`Failed to create menu: ${error.message}`),
  });
}

export function useKitchenInventory() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["kitchen-inventory", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      const { data } = await backendApi.get<cateringApi.KitchenInventory[]>('/boarding/catering/inventory');
      return data;
    },
    enabled: !!profile?.tenant_id,
    throwOnError: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useDietaryRequirements() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["dietary-requirements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      const { data } = await backendApi.get<cateringApi.DietaryRequirement[]>('/boarding/catering/dietary-requirements');
      return data;
    },
    enabled: !!profile?.tenant_id,
    throwOnError: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
