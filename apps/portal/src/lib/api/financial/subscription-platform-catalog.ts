import { backendApi } from '../backend-api-client';
import { assertWithinMaterializationLimit } from '../pagination';
import type { PlanInstance, TenantSummary } from './subscriptions';

interface CatalogPage<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
}

async function exhaustCatalog<T>(path: string): Promise<T[]> {
  const result: T[] = [];
  for (let page = 1; ; page += 1) {
    const { data } = await backendApi.get<CatalogPage<T>>(path, {
      params: { page, limit: 100 },
    });
    if (!Array.isArray(data.data) || data.meta.page !== page) {
      throw new Error('Platform catalog pagination contract is invalid');
    }
    assertWithinMaterializationLimit(result.length + data.data.length, {
      maxRows: 10_000,
      resource: 'Platform subscription catalog',
    });
    result.push(...data.data);
    if (!data.meta.hasMore) {
      if (result.length !== data.meta.total) {
        throw new Error('Platform catalog ended before its authoritative total');
      }
      return result;
    }
    if (data.data.length === 0) {
      throw new Error('Platform catalog made no pagination progress');
    }
  }
}

export function fetchAllPlanInstances(): Promise<PlanInstance[]> {
  return exhaustCatalog<PlanInstance>('/finance/platform/plan-instances');
}

export function fetchAllTenants(): Promise<TenantSummary[]> {
  return exhaustCatalog<TenantSummary>('/finance/tenants');
}
