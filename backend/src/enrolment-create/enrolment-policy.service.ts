import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { CreateEnrolmentPolicyDraftDto } from './dto/create-enrolment-policy-draft.dto';
import { PublishEnrolmentPolicyDto } from './dto/publish-enrolment-policy.dto';
import {
  ENROLMENT_POLICY_WRITE_ROLES,
  loadPolicyVersion,
  nextPolicyVersionNo,
  policyDraftDigest,
  policyIntentReused,
  policyNotDraft,
  policyNotFound,
  policyPublishIntentReused,
  policyView,
} from './enrolment-policy-helper';

const POLICY_RESOURCE = 'EnrolmentPrerequisitePolicy';

/**
 * Drafts and publishes a school's enrolment-prerequisite policy (BP-ENROLMENT-CREATE-001,
 * LB-07-ACADEMIC). Every step runs in one transaction under the school's policy
 * lock and writes its audit row on that transaction. A draft is editable only by
 * creating a new draft; publication supersedes the previous published version
 * and is itself idempotent by publish intent_id.
 */
@Injectable()
export class EnrolmentPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async draft(
    tenantId: string,
    actorId: string,
    dto: CreateEnrolmentPolicyDraftDto,
  ) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      ENROLMENT_POLICY_WRITE_ROLES,
    );
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the policy school',
    );
    const digest = policyDraftDigest(dto);

    return withNaturalKeyLock(
      this.prisma,
      'enrolment-prerequisite-policy',
      [tenantId, dto.organization_id],
      async (tx) => {
        const replay =
          await tx.enrolment_prerequisite_policy_versions.findFirst({
            where: { tenant_id: tenantId, intent_id: dto.intent_id },
          });
        if (replay) {
          if (
            replay.request_digest !== digest ||
            replay.organization_id !== dto.organization_id
          ) {
            throw policyIntentReused();
          }
          return policyView(replay);
        }

        const versionNo = await nextPolicyVersionNo(
          tx,
          tenantId,
          dto.organization_id,
        );
        try {
          const row = await tx.enrolment_prerequisite_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              version_no: versionNo,
              status: 'draft',
              configuration: { prerequisite_kinds: dto.prerequisite_kinds },
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit.logAwait(
            {
              tenantId,
              userId: actorId,
              action: 'CREATE',
              resourceType: POLICY_RESOURCE,
              resourceId: row.id,
              schoolId: dto.organization_id,
              changes: {
                version_no: versionNo,
                status: 'draft',
                prerequisite_kinds: dto.prerequisite_kinds,
              },
            },
            { tx },
          );
          return policyView(row);
        } catch (error) {
          throw mapPolicyWriteError(error);
        }
      },
    );
  }

  async publish(
    tenantId: string,
    actorId: string,
    versionId: string,
    dto: PublishEnrolmentPolicyDto,
  ) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorId,
      ENROLMENT_POLICY_WRITE_ROLES,
    );
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the policy school',
    );

    return withNaturalKeyLock(
      this.prisma,
      'enrolment-prerequisite-policy',
      [tenantId, dto.organization_id],
      async (tx) => {
        const replay =
          await tx.enrolment_prerequisite_policy_versions.findFirst({
            where: { tenant_id: tenantId, publish_intent_id: dto.intent_id },
          });
        if (replay) {
          if (
            replay.id !== versionId ||
            replay.organization_id !== dto.organization_id
          ) {
            throw policyPublishIntentReused();
          }
          return policyView(replay);
        }

        const row = await loadPolicyVersion(
          tx,
          tenantId,
          dto.organization_id,
          versionId,
        );
        if (!row) throw policyNotFound();
        if (row.status !== 'draft') throw policyNotDraft();

        await callPublishFunction(tx, tenantId, dto, versionId, actorId);
        const published = await loadPolicyVersion(
          tx,
          tenantId,
          dto.organization_id,
          versionId,
        );
        if (!published) throw policyNotFound();
        await this.audit.logAwait(
          {
            tenantId,
            userId: actorId,
            action: 'UPDATE',
            resourceType: POLICY_RESOURCE,
            resourceId: versionId,
            schoolId: dto.organization_id,
            changes: { status: 'published', version_no: row.version_no },
          },
          { tx },
        );
        return policyView(published);
      },
    );
  }
}

/** Runs the database publish function, which validates the draft and supersedes the prior version. */
async function callPublishFunction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: PublishEnrolmentPolicyDto,
  versionId: string,
  actorId: string,
): Promise<void> {
  try {
    await tx.$executeRaw(
      Prisma.sql`SELECT public.enrolment_prerequisite_policy_publish(${tenantId}::uuid, ${dto.organization_id}::uuid, ${versionId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid)`,
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('enrolment.policy_')) {
      throw new ConflictException({
        code: 'ENROLMENT_POLICY_NOT_PUBLISHABLE',
        message: 'The draft policy cannot be published as configured',
      });
    }
    throw error;
  }
}

/** A unique violation here is a concurrent draft with the same intent that won the race. */
function mapPolicyWriteError(error: unknown): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return policyIntentReused();
  }
  return error;
}
