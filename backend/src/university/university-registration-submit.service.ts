import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { commitRegistrationAgainstSnapshot } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
} from './university-registration-commit.helper';
import {
  UniversityTertiaryRegistrationService,
  type RegistrationCommitResult,
} from './university-registration-commit.service';
import {
  isRegistrationWindowOpen,
  membershipVersion,
} from './university-registration-transition.helper';
import {
  loadRegistrationSources,
  loadSubmitRows,
} from './university-registration-sources.helper';
import {
  liveVersions,
  registrationRefusal,
  snapshotOf,
} from './university-registration-snapshot.helper';

/**
 * UniversityRegistrationSubmitService — FR-003 / FR-005 / BP-BLUEPRINT-0505-001.
 * One Serializable transaction is the one consistent snapshot: the offerings are
 * locked, the learner, window, policy, rule versions, held seats, slots and live
 * versions are read, every predicate is evaluated and the versions the caller
 * validated against are compared with the live ones. Only then is the aggregate
 * committed through the FR-007 commit in the same transaction, so a stale check is
 * never combined with newer capacity or evidence; any change is an explicit conflict.
 * A capacity-only refusal is left to the commit's FR-008 per-course outcome plan.
 */
@Injectable()
export class UniversityRegistrationSubmitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commits: UniversityTertiaryRegistrationService,
  ) {}

  async submit(
    context: UniversityAuthorizationContext,
    dto: SubmitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.submitIn(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'REGISTRATION_CHANGED_CONCURRENTLY',
          message: 'Registration changed concurrently; re-validate and retry',
        });
      }
      throw error;
    }
  }

  private async submitIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: SubmitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    const tenantId = context.tenantId;
    const requested = [...dto.offering_ids].sort();
    const prior = await tx.tertiary_registration_aggregates.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: { id: true },
    });
    if (prior) return this.commits.commitInTransaction(tx, context, dto);

    await tx.$queryRaw`SELECT id FROM public.course_offerings WHERE tenant_id = ${tenantId}::uuid AND id = ANY(${requested}::uuid[]) ORDER BY id FOR UPDATE`;
    const { student, semester, offerings } = await loadSubmitRows(
      tx,
      tenantId,
      dto,
      requested,
    );
    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Learner not found',
      });
    }
    const scoped: CommitOfferingRow[] = offerings;
    const scope = checkOfferingScope(
      scoped,
      requested.length,
      context.organizationScope,
    );
    if (!scope.ok) throw registrationScopeError(scope.refusal);
    const leaf = { tenant_id: tenantId, organization_id: scope.organizationId };
    const sources = await loadRegistrationSources(
      tx,
      leaf,
      dto.student_id,
      { academic_year_id: dto.academic_year_id, semester: dto.semester },
      offerings,
      new Date(),
    );
    if (sources.loadLimits === null) {
      throw new UnprocessableEntityException({
        code: 'REGISTRATION_POLICY_UNCONFIGURED',
        message: 'No registration policy version is configured for this school',
      });
    }
    const membership = await membershipVersion(
      tx,
      tenantId,
      dto.student_id,
      dto.academic_year_id,
      dto.semester,
    );
    const live = liveVersions(sources, membership);
    const validated = {
      ...dto.validated_versions,
      membership: dto.base_version,
    };
    const heldCount = await tx.tertiary_course_reservations.groupBy({
      by: ['offering_id'],
      where: { ...leaf, offering_id: { in: requested }, outcome: 'reserved' },
      _count: { _all: true },
    });
    const heldIds = new Set(sources.held.map((h) => h.offeringId));
    for (const offering of sources.requested) {
      const snapshot = await snapshotOf(
        tx,
        leaf,
        dto.student_id,
        sources,
        offering,
        {
          authorityOk:
            student.organization_id === scope.organizationId &&
            scopeCoversOrganization(
              context.organizationScope,
              student.organization_id,
            ),
          membershipOk: student.current_status === 'active',
          windowOpen: semester
            ? isRegistrationWindowOpen(semester, new Date())
            : false,
          alreadyHeld: heldIds.has(offering.offeringId),
          validated,
        },
      );
      const row = offerings.find((o) => o.id === offering.offeringId);
      const taken = heldCount.find(
        (h) => h.offering_id === offering.offeringId,
      );
      const verdict = commitRegistrationAgainstSnapshot({
        snapshot,
        liveVersions: live,
        seatsRemaining: (row?.max_enrollment ?? 0) - (taken?._count._all ?? 0),
      });
      // FR-008: a full course is decided by the commit's per-course outcome plan
      // (all_or_none refuses with diagnostics for every course; otherwise only
      // that course is recorded not committed). Every other refusal stays whole.
      if (verdict.status === 'refused' && verdict.reason !== 'capacity_full') {
        throw registrationRefusal(
          verdict.reason,
          offering.offeringId,
          snapshot,
        );
      }
    }
    return this.commits.commitInTransaction(tx, context, dto);
  }
}
