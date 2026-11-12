import { Logger } from '@nestjs/common';
import { DomainException, ErrorCode } from '../../common/errors';

/**
 * The only place the device module names ErrorCode members. The ICT.* members
 * are registered in common/errors/error-codes.ts by group g1 (see the g2
 * wiring.md for the exact member names and HTTP statuses this file expects).
 */
const logger = new Logger('IctDevices');

/** Uniform not-found: unknown id, sibling school and foreign tenant look the same. */
export function ictDeviceNotFound(): DomainException {
  return new DomainException(
    ErrorCode.ICT_RESOURCE_NOT_FOUND,
    'The requested ICT resource was not found',
  );
}

/** 403 for a capability missing on an enabled route; carries no resource detail. */
export function ictCapabilityDenied(): DomainException {
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted',
  );
}

/** Compare-and-set lost: the caller sees the latest committed custody. */
export function ictVersionConflict(current: {
  version: number;
  current_custodian_id: string | null;
}): DomainException {
  return new DomainException(
    ErrorCode.ICT_VERSION_CONFLICT,
    'The device changed since it was read; reload and reapply the change',
    {
      current_version: current.version,
      current_custodian_id: current.current_custodian_id,
    },
  );
}

/** The same intent id was reused for a different semantic request. */
export function ictIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.ICT_INTENT_CONFLICT,
    'This intent id was already used for a different request',
  );
}

/** unique (tenant_id, asset_tag). */
export function ictAssetTagConflict(): DomainException {
  return new DomainException(
    ErrorCode.ICT_ASSET_TAG_CONFLICT,
    'A device with this asset tag is already registered',
  );
}

export function ictIdempotencyKeyRequired(): DomainException {
  return new DomainException(
    ErrorCode.VALIDATION_FIELD_REQUIRED,
    'The Idempotency-Key header is required',
  );
}

/**
 * Redacted denial log (FR-001, Observability): operation id and reason class
 * only; never a tenant, school, device, custodian or actor identifier.
 */
export function logIctDenial(operationId: string, reasonClass: string): void {
  logger.warn(
    JSON.stringify({
      event: 'ict.access.denied',
      operation: operationId,
      reason: reasonClass,
    }),
  );
}
