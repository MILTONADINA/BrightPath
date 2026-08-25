import { SetMetadata } from '@nestjs/common';

export const CROSS_TENANT_RESOURCE_TARGET_KEY = 'cross-tenant-resource-target';

/**
 * Marks request fields that identify the resource's tenant on a deliberately
 * cross-tenant PLATFORM_ADMIN route. Headers are intentionally unsupported:
 * X-Tenant-ID always claims caller context and remains spoof-detection input.
 */
export interface CrossTenantResourceTargetMetadata {
  query?: readonly string[];
  body?: readonly string[];
}

export const CrossTenantResourceTarget = (
  metadata: CrossTenantResourceTargetMetadata,
) => SetMetadata(CROSS_TENANT_RESOURCE_TARGET_KEY, metadata);
