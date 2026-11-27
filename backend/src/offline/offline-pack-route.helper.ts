import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { OfflineRecoveryOperationGate } from './offline-recovery.helper';
import {
  OfflineRecoveryExportThrottle,
  OfflineRecoveryReadThrottle,
} from './offline-recovery-throttle.helper';
import { LmsOfflineLegacyOperationId } from './offline-lms-gate.helper';

export const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Required on every effectful LMS offline route',
};
export const DISABLED = 'Operation disabled, or resource not found in scope';
export const TOO_MANY = 'Per-principal or per-device limit reached';

/** OfflineController's class-level Swagger documentation. */
export function OfflineControllerDocs(): ClassDecorator {
  return applyDecorators(
    ApiTags('LMS Offline'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
  );
}

/**
 * One offline-pack route's admission metadata: the feature-28 profile
 * operation gate and recovery throttle, plus the feature-69 LMS offline
 * operation id read by LmsOfflineProfileGuard. Extracted from
 * OfflineController to keep it under the 150-line controller cap.
 */
export function OfflinePackRoute(
  recoveryOperation: Parameters<typeof OfflineRecoveryOperationGate>[0],
  throttle: 'read' | 'export',
  lmsOperation: Parameters<typeof LmsOfflineLegacyOperationId>[0],
): MethodDecorator {
  return applyDecorators(
    OfflineRecoveryOperationGate(recoveryOperation),
    throttle === 'read'
      ? OfflineRecoveryReadThrottle()
      : OfflineRecoveryExportThrottle(),
    LmsOfflineLegacyOperationId(lmsOperation),
  );
}
