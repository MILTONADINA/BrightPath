/**
 * Catering API Service
 *
 * Handles meal plans, kitchen inventory, and food orders.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

/**
 * Read-only GETs degrade gracefully: if the catering endpoints are unreachable
 * (e.g. the owner has not yet applied the catering-dashboard migration, or the
 * tenant has no catering data yet) we return an empty result instead of letting
 * the query throw (R5-03). The dashboard already renders empty states for
 * zero/empty data; writes still surface their errors.
 */
async function safeGet<T>(url: string, fallback: T, config?: object): Promise<T> {
  try {
    // Only pass config when present — `get(url, undefined)` is a 2-arg call that
    // breaks exact toHaveBeenCalledWith(url) assertions and is needless.
    const { data } = config
      ? await backendApi.get<T>(url, config)
      : await backendApi.get<T>(url);
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

// ============================================
// Types
// ============================================

export interface MealPlan {
  /** Physical row id; not unique when a global default is viewed per school. */
  id: string;
  source_id?: string;
  source_kind?: 'global_default' | 'school_override';
  /** Stable identity of this effective school view row. */
  effective_id?: string;
  tenant_id: string;
  organization_id?: string | null;
  effective_organization_id?: string | null;
  organization_name?: string | null;
  is_global_default?: boolean;
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  main_course: string;
  sides?: string | null;
  dessert?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * A future edit/delete must send source_kind + source_id + organization scope;
 * this effective identity is a render/read-model key, not a mutation target.
 */
export function mealPlanRenderKey(meal: MealPlan): string {
  return (
    meal.effective_id ??
    `${meal.is_global_default ? 'global_default' : 'school_override'}:` +
      `${meal.id}:${meal.effective_organization_id ?? 'tenant'}`
  );
}

export interface KitchenInventory {
  id: string;
  tenant_id: string;
  name: string;
  category?: string | null;
  quantity: number;
  unit?: string | null;
  min_stock_level?: number | null;
  expiry_date?: string | null;
  last_restocked?: string | null;
  created_at: string;
}

export interface FoodOrder {
  id: string;
  tenant_id: string;
  vendor?: string | null;
  items: string;
  total_amount?: string | null;
  status: 'pending' | 'approved' | 'ordered' | 'received' | 'cancelled';
  ordered_by?: string | null;
  created_at: string;
}

export interface CateringStats {
  dailyMeals: number;
  scheduledMeals: number;
  lowStock: number;
  pendingOrders: number;
}

export interface DietaryRequirement {
  type: string;
  count: number;
}

// ============================================
// Stats Functions
// ============================================

export async function fetchCateringStats(_tenantId?: string): Promise<CateringStats> {
  return safeGet<CateringStats>('/boarding/catering/stats', {
    dailyMeals: 0,
    scheduledMeals: 0,
    lowStock: 0,
    pendingOrders: 0,
  });
}

// ============================================
// Meal Plan Functions
// ============================================

export async function fetchMealPlans(
  _tenantId?: string,
  limit: number = 14
): Promise<MealPlan[]> {
  return safeGet<MealPlan[]>('/boarding/catering/meal-plans', [], {
    params: { limit: String(limit) },
  });
}

export interface CreateMealPlanInput {
  date: string;
  meal_type: MealPlan['meal_type'];
  main_course: string;
  sides?: string;
  dessert?: string;
}

export async function createMealPlan(
  _tenantId: string,
  input: CreateMealPlanInput
): Promise<MealPlan> {
  const { data } = await backendApi.post<MealPlan>('/boarding/catering/meal-plans', input);
  return data;
}

// ============================================
// Kitchen Inventory Functions
// ============================================

export async function fetchKitchenInventory(_tenantId?: string): Promise<KitchenInventory[]> {
  return safeGet<KitchenInventory[]>('/boarding/catering/inventory', []);
}

// ============================================
// Dietary Requirement Functions
// ============================================

export async function fetchDietaryRequirements(
  _tenantId?: string,
): Promise<DietaryRequirement[]> {
  // No safeGet: a failed read must never look like "none declared" (FR-014 DL-5).
  const { data } = await backendApi.get<DietaryRequirement[]>('/boarding/catering/dietary-requirements');
  return data ?? [];
}
