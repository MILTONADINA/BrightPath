import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { auditLibraryMutation } from './library-audit.helper';
import {
  libraryBorrowingSchoolId,
  libraryFineOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';
import { FINE_ROLES } from './library-fine-policy.helper';
import { appendFineReversalCorrection } from './library-fine-correction.helper';

const DAY_MS = 86_400_000;

/**
 * BP-LIBRARY-FINE-APPEAL-001 (US-23.8, FR-014). Filing a dispute moves a
 * pending fine to `disputed`: its amount is kept and, because only a `pending`
 * fine can be paid, it is not collectable while the appeal is open. The window
 * is computed from the fine's bound policy version (assessed day + window days,
 * school-local calendar day). A late appeal follows that version's late rule.
 * A fine assessed without a policy version (legacy) has no window and refuses.
 */
export async function fileLibraryFineAppeal(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorUserId: string;
    fineId: string;
    reason: string;
    intentId: string;
  },
) {
  const { tenantId, actorUserId, fineId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...FINE_ROLES,
  ]);
  const found = await prisma.library_fines.findFirst({
    where: {
      id: fineId,
      tenant_id: tenantId,
      ...libraryFineOrganizationWhere(scope),
    },
    select: {
      library_borrowings: {
        select: {
          library_books: { select: { organization_id: true } },
          library_copies: { select: { organization_id: true } },
        },
      },
    },
  });
  if (!found) throw new NotFoundException('Fine not found');
  const schoolId = libraryBorrowingSchoolId(found.library_borrowings);
  const filedOn = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return prisma.$transaction((tx) =>
    runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId: schoolId,
        operation: 'fine.appeal.file',
        intentId: args.intentId,
      },
      libraryIntentDigest('fine.appeal.file', {
        fine_id: fineId,
        reason: args.reason,
      }),
      async () => {
        const fine = await tx.library_fines.findFirst({
          where: {
            id: fineId,
            tenant_id: tenantId,
            ...libraryFineOrganizationWhere(scope),
          },
        });
        if (!fine) throw new NotFoundException('Fine not found');
        if (fine.status !== 'pending') {
          throw new DomainException(
            ErrorCode.LIBRARY_FINE_NOT_PENDING,
            'Fine is not pending',
          );
        }
        if (!fine.policy_version_id || !fine.assessed_on) {
          throw new DomainException(
            ErrorCode.LIBRARY_FINE_POLICY_UNBOUND,
            'Fine has no approved policy version to appeal under',
          );
        }
        const policy = await tx.library_fine_policy_versions.findFirst({
          where: { id: fine.policy_version_id, tenant_id: tenantId },
        });
        if (!policy) throw new NotFoundException('Fine policy not found');
        const windowEnd = new Date(
          fine.assessed_on.getTime() + policy.appeal_window_days * DAY_MS,
        );
        const timely = filedOn.getTime() <= windowEnd.getTime();
        if (!timely && policy.late_appeal_rule === 'refuse') {
          throw new DomainException(
            ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED,
            'Appeal window has closed under the fine policy',
          );
        }
        const existing = await tx.library_fine_appeals.findFirst({
          where: { fine_id: fineId, tenant_id: tenantId },
          select: { id: true },
        });
        if (existing) {
          throw new DomainException(
            ErrorCode.LIBRARY_APPEAL_ALREADY_FILED,
            'An appeal is already filed for this fine',
          );
        }
        const appeal = await tx.library_fine_appeals.create({
          data: {
            tenant_id: tenantId,
            organization_id: schoolId,
            fine_id: fineId,
            filed_by: actorUserId,
            filed_on: filedOn,
            timely,
            reason: args.reason,
            disputed_amount: fine.amount,
          },
        });
        const moved = await tx.library_fines.updateMany({
          where: { id: fineId, tenant_id: tenantId, status: 'pending' },
          data: { status: 'disputed', updated_at: new Date() },
        });
        if (moved.count !== 1) {
          throw new ConflictException('Fine changed; reload and retry');
        }
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId,
          action: 'CREATE',
          resourceType: 'LibraryFineAppeal',
          resourceId: appeal.id,
          changes: { operation: 'fine.appeal.file', timely: String(timely) },
        });
        return appeal;
      },
      (id) =>
        tx.library_fine_appeals.findFirst({
          where: { id, tenant_id: tenantId },
        }),
    ),
  );
}

/**
 * BP-LIBRARY-FINE-APPEAL-001. A reasoned decision by a holder of the appeal
 * capability who is neither the assessor nor the appellant. `upheld` returns
 * the fine to `pending` (collectable again); `reversed` marks it `reversed`
 * (released from headroom and not collectable) and appends a compensating
 * obligation correction. The decision is written once.
 */
export async function decideLibraryFineAppeal(
  prisma: PrismaService,
  args: {
    tenantId: string;
    actorUserId: string;
    appealId: string;
    outcome: 'upheld' | 'reversed';
    reason: string;
    intentId: string;
  },
) {
  const { tenantId, actorUserId, appealId, outcome } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...FINE_ROLES,
  ]);
  const appeal = await prisma.library_fine_appeals.findFirst({
    where: {
      id: appealId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!appeal) throw new NotFoundException('Appeal not found');
  const decidedOn = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return prisma.$transaction((tx) =>
    runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId: appeal.organization_id,
        operation: 'fine.appeal.decide',
        intentId: args.intentId,
      },
      libraryIntentDigest('fine.appeal.decide', {
        appeal_id: appealId,
        outcome,
        reason: args.reason,
      }),
      async () => {
        const fine = await tx.library_fines.findFirst({
          where: { id: appeal.fine_id, tenant_id: tenantId },
        });
        if (!fine) throw new NotFoundException('Fine not found');
        if (
          fine.assessed_by === actorUserId ||
          appeal.filed_by === actorUserId
        ) {
          throw new ForbiddenException(
            'Reviewer must not be the assessor or the appellant',
          );
        }
        const decided = await tx.library_fine_appeals.updateMany({
          where: { id: appealId, tenant_id: tenantId, status: 'open' },
          data: {
            status: outcome,
            decided_by: actorUserId,
            decided_on: decidedOn,
            decision_reason: args.reason,
          },
        });
        if (decided.count !== 1) {
          throw new DomainException(
            ErrorCode.LIBRARY_APPEAL_NOT_OPEN,
            'Appeal is not open',
          );
        }
        const moved = await tx.library_fines.updateMany({
          where: { id: fine.id, tenant_id: tenantId, status: 'disputed' },
          data: {
            status: outcome === 'upheld' ? 'pending' : 'reversed',
            updated_at: new Date(),
          },
        });
        if (moved.count !== 1) {
          throw new ConflictException('Fine changed; reload and retry');
        }
        if (outcome === 'reversed') {
          await appendFineReversalCorrection(tx, {
            tenantId,
            organizationId: appeal.organization_id,
            fineId: fine.id,
            appealId,
            reason: args.reason,
            actorUserId,
          });
        }
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: appeal.organization_id,
          action: 'UPDATE',
          resourceType: 'LibraryFineAppeal',
          resourceId: appealId,
          changes: { operation: 'fine.appeal.decide', outcome },
        });
        const decision = await tx.library_fine_appeals.findFirst({
          where: { id: appealId, tenant_id: tenantId },
        });
        if (!decision) throw new NotFoundException('Appeal not found');
        return decision;
      },
      (id) =>
        tx.library_fine_appeals.findFirst({
          where: { id, tenant_id: tenantId },
        }),
    ),
  );
}
