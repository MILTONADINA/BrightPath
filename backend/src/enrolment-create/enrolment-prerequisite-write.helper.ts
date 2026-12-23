import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { type EnrolmentTx, intentReused } from './enrolment-create-helper';
import type { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';

export function prerequisiteDigest(dto: CreateEnrolmentPrerequisiteDto) {
  return idempotencyFingerprint('enrolment-prerequisite-authorize', {
    organization_id: dto.organization_id,
    learner_id: dto.learner_id,
    prerequisite_kind: dto.prerequisite_kind,
  });
}

/**
 * The ONE write of an enrolment prerequisite record (feature 31 FR-021). The
 * single route and the enrolment batch (feature 96 FR-017) both use it, so the
 * record and its audit row are the same from either. The caller owns the
 * transaction and has already decided that the record is authorized.
 */
export async function writePrerequisiteRecord(
  tx: EnrolmentTx,
  audit: Pick<AuditService, 'logAwait'>,
  tenantId: string,
  actorId: string,
  dto: CreateEnrolmentPrerequisiteDto,
) {
  try {
    const row = await tx.enrolment_prerequisite_records.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        learner_id: dto.learner_id,
        prerequisite_kind: dto.prerequisite_kind,
        authorized_by: actorId,
        intent_id: dto.intent_id,
        request_digest: prerequisiteDigest(dto),
      },
    });
    await audit.logAwait(
      {
        tenantId,
        userId: actorId,
        action: 'CREATE',
        resourceType: 'EnrolmentPrerequisiteRecord',
        resourceId: row.id,
        schoolId: dto.organization_id,
        changes: { prerequisite_kind: dto.prerequisite_kind },
      },
      { tx },
    );
    return row;
  } catch (error) {
    throw mapPrerequisiteWriteError(error);
  }
}

/** A unique violation here is a concurrent authorization with the same intent. */
function mapPrerequisiteWriteError(error: unknown): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return intentReused();
  }
  return error;
}
