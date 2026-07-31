import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiResponse } from '@nestjs/swagger';

/** Documents endpoints called while replaying a user-owned durable operation. */
export function ApiSyncReplayIdentity() {
  return applyDecorators(
    ApiHeader({
      name: 'X-Sync-User-ID',
      required: false,
      description:
        'Original durable-queue owner. When supplied, it must match the authenticated JWT subject.',
    }),
    ApiHeader({
      name: 'X-Tenant-ID',
      required: false,
      description:
        'Original durable-queue tenant. When supplied, it must match the authenticated JWT tenant.',
    }),
    ApiResponse({
      status: 403,
      description:
        'Sync replay owner or tenant does not match the JWT context (SYNC.USER_CONTEXT.MISMATCH or SYNC.TENANT_CONTEXT.MISMATCH)',
    }),
  );
}
