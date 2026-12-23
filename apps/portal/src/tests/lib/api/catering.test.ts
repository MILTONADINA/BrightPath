/**
 * Tests for lib/api/catering.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchCateringStats,
  fetchMealPlans,
  createMealPlan,
  fetchKitchenInventory,
  fetchDietaryRequirements,
  mealPlanRenderKey,
} from '@/lib/api/catering';
import type { MealPlan } from '@/lib/api/catering';

describe('api/catering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- Stats ----

  it('fetchCateringStats calls GET /boarding/catering/stats', async () => {
    mockGet.mockResolvedValue({
      data: { dailyMeals: 300, scheduledMeals: 14, lowStock: 3, pendingOrders: 2 },
    });
    const result = await fetchCateringStats('t1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/catering/stats');
    expect(result.dailyMeals).toBe(300);
    expect(result.lowStock).toBe(3);
  });

  // ---- Meal Plans ----

  it('fetchMealPlans calls GET /boarding/catering/meal-plans with default limit', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'mp1',
          date: '2026-01-10',
          meal_type: 'lunch',
          main_course: 'Rice and Beans',
        },
      ],
    });
    const result = await fetchMealPlans();
    expect(mockGet).toHaveBeenCalledWith('/boarding/catering/meal-plans', {
      params: { limit: '14' },
    });
    expect(result).toHaveLength(1);
    expect(result[0].main_course).toBe('Rice and Beans');
  });

  it('fetchMealPlans passes custom limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchMealPlans('t1', 7);
    expect(mockGet).toHaveBeenCalledWith('/boarding/catering/meal-plans', {
      params: { limit: '7' },
    });
  });

  it('fetchMealPlans returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchMealPlans();
    expect(result).toEqual([]);
  });

  it('gives per-school views of one global source distinct render identities', () => {
    const source = {
      id: 'shared-source',
      source_id: 'shared-source',
      source_kind: 'global_default',
      tenant_id: 'tenant-1',
      organization_id: null,
      is_global_default: true,
      date: '2026-09-02',
      meal_type: 'lunch',
      main_course: 'Tenant menu',
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z',
    } satisfies Partial<MealPlan>;
    const schoolA = {
      ...source,
      effective_organization_id: 'school-a',
      effective_id: 'global_default:shared-source:school-a',
    } as MealPlan;
    const schoolB = {
      ...source,
      effective_organization_id: 'school-b',
      effective_id: 'global_default:shared-source:school-b',
    } as MealPlan;

    expect(schoolA.id).toBe(schoolB.id);
    expect(mealPlanRenderKey(schoolA)).not.toBe(mealPlanRenderKey(schoolB));
  });

  it('createMealPlan calls POST /boarding/catering/meal-plans', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'mp2', date: '2026-01-11', meal_type: 'breakfast', main_course: 'Porridge' },
    });
    const result = await createMealPlan('t1', {
      date: '2026-01-11',
      meal_type: 'breakfast',
      main_course: 'Porridge',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/boarding/catering/meal-plans',
      expect.objectContaining({ date: '2026-01-11', meal_type: 'breakfast' })
    );
    expect(result.id).toBe('mp2');
  });

  it('createMealPlan includes optional fields when provided', async () => {
    mockPost.mockResolvedValue({ data: { id: 'mp3', main_course: 'Ugali' } });
    await createMealPlan('t1', {
      date: '2026-01-12',
      meal_type: 'dinner',
      main_course: 'Ugali',
      sides: 'Sukuma Wiki',
      dessert: 'Fruit',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/boarding/catering/meal-plans',
      expect.objectContaining({ sides: 'Sukuma Wiki', dessert: 'Fruit' })
    );
  });

  // ---- Kitchen Inventory ----

  it('fetchKitchenInventory calls GET /boarding/catering/inventory', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'ki1', name: 'Rice', quantity: 50, unit: 'kg' },
        { id: 'ki2', name: 'Maize Flour', quantity: 20, unit: 'kg' },
      ],
    });
    const result = await fetchKitchenInventory('t1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/catering/inventory');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Rice');
  });

  it('fetchKitchenInventory returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchKitchenInventory();
    expect(result).toEqual([]);
  });

  // ---- Dietary Requirements ----

  it('fetchDietaryRequirements calls GET /boarding/catering/dietary-requirements', async () => {
    mockGet.mockResolvedValue({
      data: [
        { type: 'Vegetarian', count: 7 },
        { type: 'Halal', count: 3 },
      ],
    });
    const result = await fetchDietaryRequirements('t1');
    expect(mockGet).toHaveBeenCalledWith('/boarding/catering/dietary-requirements');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ type: 'Vegetarian', count: 7 });
  });

  // FR-014 DL-5: a failed read is never an empty diet view.
  it('fetchDietaryRequirements rejects when the read fails', async () => {
    mockGet.mockRejectedValue(new Error('read failed'));
    await expect(fetchDietaryRequirements()).rejects.toThrow('read failed');
  });

  it('fetchDietaryRequirements returns empty array when data is falsy', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchDietaryRequirements();
    expect(result).toEqual([]);
  });
});
