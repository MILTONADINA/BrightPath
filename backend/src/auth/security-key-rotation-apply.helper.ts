import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  planRotation,
  type KeyPurpose,
  type KeyVersionView,
} from '../common/graph-security-keys-supply-chain-policy-helper';
import {
  ROTATION_REQUEST_TTL_MS,
  toRotationDto,
  type OperatorPrincipal,
} from './security-keys-supply-chain.helper';
import type { SecurityKeysRotationDto } from './dto/security-keys-supply-chain.dto';

/**
 * Apply an approved rotation inside one transaction: lock the request row,
 * re-check two-person and age rules, demote the ACTIVE version to
 * DECRYPT_ONLY, insert the new ACTIVE version and audit `key.rotated`. A
 * repeat approval of an APPLIED request replays its result (idempotent).
 */
export async function applyRotationInTx(
  tx: Prisma.TransactionClient,
  approver: OperatorPrincipal,
  requestId: string,
  now: Date,
): Promise<SecurityKeysRotationDto> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM public.key_rotation_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
  if (locked.length === 0) throw new NotFoundException();
  const request = await tx.key_rotation_requests.findUniqueOrThrow({
    where: { id: requestId },
  });
  if (request.status === 'APPLIED') {
    if (request.approved_by === approver.userId) return toRotationDto(request);
    throw new DomainException(
      ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
      'Rotation already applied',
    );
  }
  if (request.requested_by === approver.userId)
    throw new DomainException(
      ErrorCode.SECURITY_ROTATION_SELF_APPROVAL,
      'Approver must differ from requester',
    );
  if (
    request.status !== 'PENDING_APPROVAL' ||
    now.getTime() - request.requested_at.getTime() > ROTATION_REQUEST_TTL_MS
  ) {
    if (request.status === 'PENDING_APPROVAL')
      await tx.key_rotation_requests.update({
        where: { id: requestId },
        data: { status: 'EXPIRED' },
      });
    throw new DomainException(
      ErrorCode.SECURITY_ROTATION_EXPIRED,
      'Rotation request expired',
    );
  }
  const purpose = request.purpose as KeyPurpose;
  const current = await tx.encryption_key_versions.findMany({
    where: { purpose },
    take: 100,
  });
  const views: KeyVersionView[] = current.map((v) => ({
    purpose,
    key_id: v.key_id,
    state: v.state as KeyVersionView['state'],
    created_at: v.created_at,
    rotated_at: v.rotated_at,
    retire_after: v.retire_after,
  }));
  const plan = planRotation(views, purpose, request.requested_key_id, now);
  if (!plan.ok)
    throw new DomainException(
      ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
      plan.reason,
    );
  if (!plan.replay) {
    await tx.encryption_key_versions.updateMany({
      where: { purpose, state: 'ACTIVE' },
      data: { state: 'DECRYPT_ONLY', rotated_at: now },
    });
    await tx.encryption_key_versions.create({
      data: {
        purpose,
        key_id: request.requested_key_id,
        state: 'ACTIVE',
        fingerprint_prefix: request.fingerprint_prefix,
        created_at: now,
      },
    });
  }
  const applied = await tx.key_rotation_requests.update({
    where: { id: requestId },
    data: { status: 'APPLIED', approved_by: approver.userId, approved_at: now },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: approver.tenantId,
      user_id: approver.userId,
      action: 'key.rotated',
      resource_type: 'encryption_key_version',
      resource_id: applied.id,
      status: 'success',
      changes: { purpose, key_id: request.requested_key_id },
    },
  });
  return toRotationDto(applied);
}
