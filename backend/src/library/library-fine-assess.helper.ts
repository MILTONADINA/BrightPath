import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { auditLibraryMutation } from './library-audit.helper';
import {
  libraryBorrowingOrganizationWhere,
  libraryBorrowingSchoolId,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';
import { FINE_ROLES } from './library-fine-policy.helper';
import {
  assertFineHeadroom,
  fineAmountMinor,
  loadFineObligation,
} from './library-fine-obligation.helper';

export interface AssessFineArgs {
  tenantId: string;
  actorUserId: string;
  loanId?: string;
  lossId?: string;
  amount: string;
  currency: string;
  intentId: string;
}

interface FineSource {
  kind: 'loan' | 'loss';
  sourceId: string;
  borrowingId: string;
  studentId: string;
  organizationId: string;
}

/**
 * BP-LIBRARY-FINE-ASSESS-001 (US-23.8, FR-015). The only path that creates a
 * library fine obligation. The source is a loan or a loss fact in the caller's
 * school; the amount is bound to the school's latest published fine policy
 * (currency and per-source headroom); a missing policy, a currency mismatch or
 * an exhausted headroom refuses with 422 and writes nothing. A loss fact never
 * writes a balance by itself. Fines never block a return.
 */
export async function assessLibraryFine(
  prisma: PrismaService,
  args: AssessFineArgs,
) {
  if (Boolean(args.loanId) === Boolean(args.lossId)) {
    throw new BadRequestException(
      'Exactly one of loan_id or loss_id is required',
    );
  }
  const { tenantId, actorUserId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...FINE_ROLES,
  ]);
  const amount = new Prisma.Decimal(args.amount);
  const amountMinor = fineAmountMinor(amount);
  return prisma.$transaction(async (tx) => {
    const source = await resolveFineSource(tx, args, scope);
    const policy = await tx.library_fine_policy_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: source.organizationId },
      orderBy: { version: 'desc' },
    });
    if (!policy) {
      throw new DomainException(
        ErrorCode.LIBRARY_FINE_POLICY_NOT_PUBLISHED,
        'No fine policy is published for this school',
      );
    }
    if (policy.currency !== args.currency) {
      throw new DomainException(
        ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH,
        'Fine currency differs from the policy currency',
      );
    }
    return runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId: source.organizationId,
        operation: 'fine.assess',
        intentId: args.intentId,
      },
      libraryIntentDigest('fine.assess', {
        source_kind: source.kind,
        source_id: source.sourceId,
        amount: amount.toFixed(2),
        currency: args.currency,
      }),
      async () => {
        // Serialise assessments under this policy version so two requests
        // cannot both read the same headroom and both pass.
        await tx.$queryRaw(Prisma.sql`
          SELECT id FROM public.library_fine_policy_versions
          WHERE id = ${policy.id}::uuid FOR UPDATE
        `);
        await assertFineHeadroom(tx, {
          tenantId,
          sourceKind: source.kind,
          sourceId: source.sourceId,
          maxPerSource: policy.max_amount_per_source,
          amountMinor,
        });
        const fine = await tx.library_fines.create({
          data: {
            tenant_id: tenantId,
            borrowing_id: source.borrowingId,
            student_id: source.studentId,
            fine_type: 'POLICY_ASSESSED',
            amount,
            status: 'pending',
            policy_version_id: policy.id,
            assessed_by: actorUserId,
            assessed_on: new Date(
              await resolveTenantLocalDate(prisma, tenantId),
            ),
            source_kind: source.kind,
            source_id: source.sourceId,
            currency: args.currency,
          },
        });
        // FR-009: the exact-money obligation fact, written with the fine.
        await tx.library_fine_obligations.create({
          data: {
            tenant_id: tenantId,
            organization_id: source.organizationId,
            fine_id: fine.id,
            source_kind: source.kind,
            source_id: source.sourceId,
            amount_minor: amountMinor,
            currency: args.currency,
            policy_version_id: policy.id,
          },
        });
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: source.organizationId,
          action: 'CREATE',
          resourceType: 'LibraryFine',
          resourceId: fine.id,
          changes: { operation: 'fine.assess', source_kind: source.kind },
        });
        return {
          ...fine,
          obligation: await loadFineObligation(tx, tenantId, fine.id),
        };
      },
      async (id) => {
        const fine = await tx.library_fines.findFirst({
          where: { id, tenant_id: tenantId },
        });
        if (!fine) return null;
        return {
          ...fine,
          obligation: await loadFineObligation(tx, tenantId, fine.id),
        };
      },
    );
  });
}

/** Resolves the source inside the caller's school; outside it reads as absent. */
async function resolveFineSource(
  tx: Prisma.TransactionClient,
  args: AssessFineArgs,
  scope: ActorOrganizationScope,
): Promise<FineSource> {
  const { tenantId } = args;
  const lossId = args.lossId ?? '';
  if (args.loanId) {
    const loan = await tx.library_borrowings.findFirst({
      where: {
        id: args.loanId,
        tenant_id: tenantId,
        ...libraryBorrowingOrganizationWhere(scope),
      },
      select: {
        id: true,
        borrower_type: true,
        borrower_id: true,
        library_books: { select: { organization_id: true } },
        library_copies: { select: { organization_id: true } },
      },
    });
    if (!loan) throw new NotFoundException('Loan not found');
    return borrowerSource('loan', args.loanId, loan);
  }
  const loss = await tx.library_loss_facts.findFirst({
    where: {
      loss_id: lossId,
      tenant_id: tenantId,
      version: 1,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { borrowing_id: true, organization_id: true },
  });
  if (!loss) throw new NotFoundException('Loss not found');
  if (!loss.borrowing_id) {
    throw new DomainException(
      ErrorCode.LIBRARY_FINE_SOURCE_INELIGIBLE,
      'A loss with no loan has no borrower to assess',
    );
  }
  const loan = await tx.library_borrowings.findFirst({
    where: {
      id: loss.borrowing_id,
      tenant_id: tenantId,
      ...libraryBorrowingOrganizationWhere(scope),
    },
    select: {
      id: true,
      borrower_type: true,
      borrower_id: true,
      library_books: { select: { organization_id: true } },
      library_copies: { select: { organization_id: true } },
    },
  });
  if (!loan) throw new NotFoundException('Loss not found');
  return borrowerSource('loss', lossId, loan);
}

/** Only a student borrower can owe a library fine (fines.student_id). */
function borrowerSource(
  kind: 'loan' | 'loss',
  sourceId: string,
  loan: {
    id: string;
    borrower_type: string;
    borrower_id: string;
    library_books?: { organization_id: string } | null;
    library_copies?: { organization_id: string } | null;
  },
): FineSource {
  if (loan.borrower_type !== 'student') {
    throw new DomainException(
      ErrorCode.LIBRARY_FINE_SOURCE_INELIGIBLE,
      'Only a student borrower can be assessed a library fine',
    );
  }
  return {
    kind,
    sourceId,
    borrowingId: loan.id,
    studentId: loan.borrower_id,
    organizationId: libraryBorrowingSchoolId(loan),
  };
}
