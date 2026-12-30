import { randomBytes } from 'crypto';
import type { Prisma, file_objects } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import {
  FILE_PURPOSE_POLICIES,
  FILE_TENANT_BYTE_QUOTA,
  FILE_TENANT_OPEN_RESERVATION_LIMIT,
  FilePurposePolicy,
} from './file-lifecycle-policy';
import { FileObjectStates } from './file-object-state';
import { hasKnownFileSignature } from './file-signature.helper';

/**
 * Reject any value that names a location (URL, bucket or path) before upload
 * authority exists. The DTO already constrains every field; this is the
 * service-side re-check (BP-BLUEPRINT-0062-R01-AC-001, 0397-AC-001).
 */
export function assertServerAssignedLocation(
  dto: DurableProcessReserveFileDto,
): void {
  const locationBearing = [
    dto.purpose,
    dto.scope_ref,
    dto.intent_id,
    dto.checksum,
  ];
  const named = locationBearing.some(
    (value) => typeof value !== 'string' || /[/\\:?#@]/.test(value),
  );
  if (named) {
    throw new DomainException(
      ErrorCode.FILE_PATH_REJECTED,
      'Storage locations are assigned by the server only.',
    );
  }
}

/** Purpose, size and type binding (FR-011). */
export function resolvePurposePolicy(
  dto: Pick<
    DurableProcessReserveFileDto,
    'purpose' | 'expected_bytes' | 'content_type'
  >,
): FilePurposePolicy {
  const policy = Object.prototype.hasOwnProperty.call(
    FILE_PURPOSE_POLICIES,
    dto.purpose,
  )
    ? FILE_PURPOSE_POLICIES[dto.purpose]
    : undefined;
  if (!policy) {
    throw new DomainException(
      ErrorCode.FILE_PURPOSE_NOT_ALLOWED,
      'This purpose does not accept files.',
    );
  }
  if (dto.expected_bytes > policy.maxBytes) {
    throw new DomainException(
      ErrorCode.FILE_SIZE_EXCEEDED,
      'The file exceeds the size allowed for this purpose.',
      { maxBytes: policy.maxBytes },
    );
  }
  if (
    !policy.contentTypes.includes(dto.content_type) ||
    !hasKnownFileSignature(dto.content_type)
  ) {
    throw new DomainException(
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
      'This content type is not allowed for this purpose.',
    );
  }
  return policy;
}

/** Server-assigned, tenant- and school-namespaced quarantine key. */
export function serverPathFor(
  tenantId: string,
  organizationId: string,
  purpose: string,
  objectId: string,
): string {
  return `${tenantId}/${organizationId}/${purpose}/${objectId}`;
}

/** Opaque, non-authorizing reference a client may persist (FR-007). */
export function newReservationRef(): string {
  return randomBytes(32).toString('base64url');
}

/** A replayed intent must carry the identical reservation contract. */
export function assertSameReservationContract(
  object: Pick<
    file_objects,
    'organization_id' | 'purpose' | 'bytes' | 'checksum' | 'content_type'
  >,
  dto: DurableProcessReserveFileDto,
): void {
  const same =
    object.organization_id === dto.scope_ref &&
    object.purpose === dto.purpose &&
    object.bytes === BigInt(dto.expected_bytes) &&
    object.checksum === dto.checksum &&
    object.content_type === dto.content_type;
  if (!same) {
    throw new DomainException(
      ErrorCode.FILE_INTENT_CONFLICT,
      'This intent_id was already used for a different reservation.',
    );
  }
}

function refuseQuota(): never {
  throw new DomainException(
    ErrorCode.FILE_QUOTA_EXCEEDED,
    'The file reservation quota for this tenant is exhausted.',
  );
}

/**
 * Tenant quotas, evaluated under the tenant reservation lock so concurrent
 * reservations cannot overshoot. An unset byte quota refuses (deny by default).
 */
export async function assertTenantReservationQuota(
  tx: Prisma.TransactionClient,
  tenantId: string,
  expectedBytes: number,
  now: Date,
): Promise<void> {
  const quota = FILE_TENANT_BYTE_QUOTA;
  if (quota === null) return refuseQuota();

  const open = await tx.file_reservations.count({
    where: {
      tenant_id: tenantId,
      expires_at: { gt: now },
      file_objects: { state: FileObjectStates.RESERVED, tenant_id: tenantId },
    },
  });
  if (open >= FILE_TENANT_OPEN_RESERVATION_LIMIT) return refuseQuota();

  const held = await tx.file_objects.aggregate({
    where: {
      tenant_id: tenantId,
      state: {
        in: [
          FileObjectStates.RESERVED,
          FileObjectStates.QUARANTINED,
          FileObjectStates.USABLE,
        ],
      },
    },
    _sum: { bytes: true },
  });
  const used = held._sum.bytes ?? BigInt(0);
  if (used + BigInt(expectedBytes) > quota) return refuseQuota();
}
