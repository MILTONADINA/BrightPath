import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { ACADEMIC_ENROLLMENT_WRITE_ROLES } from '../academic/academic-enrollment-policy.roles';
import {
  assertLearnerAtSchool,
  intentReused,
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from './enrolment-create-helper';
import { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';

/**
 * Authorizes one prerequisite record for a learner (BP-ENROLMENT-CREATE-001,
 * FR-021). The kind must be one the school's published policy names; without a
 * published policy the operation refuses. Idempotent by intent_id; the audit row
 * is written on the same transaction as the record.
 */
@Injectable()
export class EnrolmentPrerequisiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async authorize(
    tenantId: string,
    actorId: string,
    dto: CreateEnrolmentPrerequisiteDto,
  ) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      ACADEMIC_ENROLLMENT_WRITE_ROLES,
    );
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the prerequisite school',
    );
    const digest = prerequisiteDigest(dto);

    return withNaturalKeyLock(
      this.prisma,
      'enrolment-prerequisite-record',
      [tenantId, dto.intent_id],
      async (tx) => {
        const replay = await tx.enrolment_prerequisite_records.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.request_digest !== digest ||
            replay.organization_id !== dto.organization_id
          ) {
            throw intentReused();
          }
          return recordView(replay);
        }

        const policy = await loadPublishedPolicy(
          tx,
          tenantId,
          dto.organization_id,
        );
        if (!policy) throw prerequisiteNotConfigured();
        if (!policy.prerequisiteKinds.includes(dto.prerequisite_kind)) {
          throw prerequisiteKindNotConfigured();
        }
        await assertLearnerAtSchool(
          tx,
          tenantId,
          dto.organization_id,
          dto.learner_id,
        );

        try {
          const row = await tx.enrolment_prerequisite_records.create({
            data: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              learner_id: dto.learner_id,
              prerequisite_kind: dto.prerequisite_kind,
              authorized_by: actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit.logAwait(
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
          return recordView(row);
        } catch (error) {
          throw mapPrerequisiteWriteError(error);
        }
      },
    );
  }
}

function prerequisiteKindNotConfigured() {
  return new ConflictException({
    code: 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED',
    message:
      'The prerequisite kind is not one the school published policy names',
  });
}

function prerequisiteDigest(dto: CreateEnrolmentPrerequisiteDto) {
  return idempotencyFingerprint('enrolment-prerequisite-authorize', {
    organization_id: dto.organization_id,
    learner_id: dto.learner_id,
    prerequisite_kind: dto.prerequisite_kind,
  });
}

function recordView(row: {
  id: string;
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  authorized_at: Date;
  consumed_at: Date | null;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    learner_id: row.learner_id,
    prerequisite_kind: row.prerequisite_kind,
    authorized_at: row.authorized_at.toISOString(),
    consumed: row.consumed_at !== null,
  };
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
