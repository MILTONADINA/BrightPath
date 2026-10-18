/**
 * Fine assessment (BP-LIBRARY-FINE-ASSESS-001): an exact-money obligation created
 * through the finance ledger port, bound to an eligible source and the remaining
 * headroom. Re-exported from `library-fine-transitions.helper.ts`.
 *
 * justified: `amountMinor` is an exact INTEGER count of minor currency units
 * (FR-009, SC-005), never a float.
 */
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { planFineAssessment } from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  type LibraryActor,
  type LibraryClient,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import type { AssessLibraryFineDto } from './dto/library.dto';
import {
  LibraryFineLedgerPort,
  callLedger,
  unresolvedLedgerMinor,
} from './library-fine-ledger.helper';
import { lockLiveLibraryBorrower } from './library.helpers';
import {
  readObligation,
  viewLibraryFineObligation,
} from './library-fine-views.helper';

const ASSESSMENT_MESSAGES = {
  AMOUNT_INVALID: 'A fine is an exact whole number of minor currency units.',
  NO_APPROVED_POLICY_VERSION:
    'No approved fine policy version exists for this school.',
  CURRENCY_MISMATCH:
    'The fine currency must match the school currency and the policy.',
  SOURCE_NOT_ELIGIBLE:
    'A loss must be reviewed before a fine can be assessed on it.',
  SCOPE_MISMATCH:
    'The borrower does not belong to the same school as this record.',
  NO_HEADROOM:
    'This amount exceeds the headroom the policy leaves for this record.',
} as const;

interface FineSource {
  organizationId: string;
  reviewed: boolean;
  borrower: { type: 'student' | 'staff'; id: string };
}

/** The eligible source and its borrower, all read inside the caller's school. */
function resolveFineSource(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: AssessLibraryFineDto,
  scope: Awaited<ReturnType<typeof resolveLibraryCapabilityScope>>,
): Promise<FineSource> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const scopeWhere =
      libraryRecordScopeWhere<Prisma.library_loansWhereInput>(scope);
    if (dto.source_kind === 'LOAN') {
      const loan = await prisma.library_loans.findFirst({
        where: { id: dto.source_id, tenant_id: actor.tenantId, ...scopeWhere },
      });
      if (!loan) {
        throw libraryNotFound('library.fine.assess', actor, 'Loan not found');
      }
      return {
        organizationId: loan.organization_id,
        reviewed: true,
        borrower: {
          type: loan.borrower_type as 'student' | 'staff',
          id: loan.borrower_id,
        },
      };
    }
    const loss = await prisma.library_losses.findFirst({
      where: {
        id: dto.source_id,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_lossesWhereInput>(scope),
      },
    });
    if (!loss) {
      throw libraryNotFound(
        'library.fine.assess',
        actor,
        'Loss record not found',
      );
    }
    const latest = await prisma.library_loss_versions.findFirst({
      where: {
        loss_id: loss.id,
        version: loss.latest_version,
        tenant_id: actor.tenantId,
        organization_id: loss.organization_id,
      },
      select: { reviewed_by: true },
    });
    const loan = loss.loan_id
      ? await prisma.library_loans.findFirst({
          where: {
            id: loss.loan_id,
            tenant_id: actor.tenantId,
            organization_id: loss.organization_id,
          },
        })
      : null;
    if (!loan) {
      throw libraryUnprocessable(
        'LIBRARY.FINE.LOSS_HAS_NO_BORROWER',
        'This loss was not recorded against a loan, so there is no borrower to charge.',
      );
    }
    return {
      organizationId: loss.organization_id,
      reviewed: latest?.reviewed_by != null,
      borrower: {
        type: loan.borrower_type as 'student' | 'staff',
        id: loan.borrower_id,
      },
    };
  });
}

async function borrowerInSchool(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  borrower: FineSource['borrower'],
): Promise<boolean> {
  const where = {
    id: borrower.id,
    tenant_id: tenantId,
    organization_id: organizationId,
    deleted_at: null,
  };
  const row =
    borrower.type === 'staff'
      ? await client.staff.findFirst({ where, select: { id: true } })
      : await client.students.findFirst({ where, select: { id: true } });
  return row !== null;
}

/**
 * Lock the borrower row and confirm it is still a live member of the school.
 * A withdrawal updates the same row, so FOR UPDATE linearises the two: either
 * the withdrawal commits first and this reports false, or the obligation is
 * posted while the borrower is still enrolled.
 */
async function lockBorrowerInSchool(
  tx: LibraryTx,
  tenantId: string,
  organizationId: string,
  borrower: FineSource['borrower'],
): Promise<boolean> {
  try {
    await lockLiveLibraryBorrower(
      tx,
      borrower.id,
      tenantId,
      borrower.type,
      organizationId,
    );
    return true;
  } catch (error) {
    if (error instanceof NotFoundException) return false;
    throw error;
  }
}

/**
 * Obligations on the source plus the amounts other intents sent to the ledger
 * and have not resolved: a lost acknowledgement keeps its amount reserved.
 */
function assessedSoFar(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  dto: Pick<AssessLibraryFineDto, 'source_kind' | 'source_id' | 'intent_id'>,
): Promise<number> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const total = await client.library_fine_obligations.aggregate({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        source_kind: dto.source_kind,
        source_id: dto.source_id,
        state: { in: ['ASSESSED', 'DISPUTED'] },
      },
      _sum: { amount_minor: true },
    });
    return (
      (total._sum.amount_minor ?? 0) +
      (await unresolvedLedgerMinor(client, {
        tenantId,
        organizationId,
        sourceKind: dto.source_kind,
        sourceId: dto.source_id,
        exceptIntentId: dto.intent_id,
      }))
    );
  });
}

/** Serialise assessors of one source so the headroom check cannot be raced. */
function lockFineSource(
  tx: LibraryTx,
  tenantId: string,
  organizationId: string,
  dto: Pick<AssessLibraryFineDto, 'source_kind' | 'source_id'>,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    if (dto.source_kind === 'LOAN') {
      await tx.$queryRaw(Prisma.sql`
      SELECT id FROM public.library_loans
      WHERE id = ${dto.source_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
      FOR UPDATE`);
    } else {
      await tx.$queryRaw(Prisma.sql`
      SELECT id FROM public.library_losses
      WHERE id = ${dto.source_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
      FOR UPDATE`);
    }
  });
}

export function assessLibraryFine(
  prisma: PrismaService,
  ledger: LibraryFineLedgerPort,
  actor: LibraryActor,
  dto: AssessLibraryFineDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.fine.assess',
    );
    const source = await resolveFineSource(prisma, actor, dto, scope);
    const organizationId = source.organizationId;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.fine.assess',
        input: {
          source_kind: dto.source_kind,
          source_id: dto.source_id,
          amount_minor: dto.amount_minor,
          currency: dto.currency,
          policy_version: dto.policy_version,
          reason: dto.reason,
        },
      },
      (client, id) =>
        readObligation(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the obligation it created, whatever headroom is left now.
    const first = await intent.replay();
    if (first !== null) return first;
    const [policyRow, tenant] = await Promise.all([
      prisma.library_fine_policy_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          policy_version: dto.policy_version,
        },
      }),
      prisma.tenants.findUnique({
        where: { id: actor.tenantId },
        select: { currency: true },
      }),
    ]);
    // No configured school currency means no currency can match: refuse rather
    // than compare against an empty string.
    if (!tenant?.currency) {
      throw libraryNotFound('library.fine.assess', actor, 'Fine not found');
    }
    const schoolCurrency = tenant.currency;
    const plan = (soFar: number, borrowerSameSchool: boolean) =>
      planFineAssessment({
        policy: policyRow,
        schoolCurrency,
        requestCurrency: dto.currency,
        amountMinor: dto.amount_minor,
        source: {
          kind: dto.source_kind,
          reviewed: source.reviewed,
          borrowerSameSchool,
        },
        assessedSoFarMinor: soFar,
      });
    const sameSchool = await borrowerInSchool(
      prisma,
      actor.tenantId,
      organizationId,
      source.borrower,
    );
    const decision = plan(
      sameSchool
        ? await assessedSoFar(prisma, actor.tenantId, organizationId, dto)
        : 0,
      sameSchool,
    );
    if (!decision.ok) {
      throw libraryUnprocessable(
        `LIBRARY.FINE.${decision.reason}`,
        ASSESSMENT_MESSAGES[decision.reason],
      );
    }
    return intent.run(async (tx) => {
      await lockFineSource(tx, actor.tenantId, organizationId, dto);
      // Headroom is re-checked under the source lock: two assessors cannot
      // both pass a check that only one of them fits.
      // The borrower is locked and re-read here too: the school check above ran
      // outside this transaction and a withdrawal may have committed since.
      const again = plan(
        await assessedSoFar(tx, actor.tenantId, organizationId, dto),
        await lockBorrowerInSchool(
          tx,
          actor.tenantId,
          organizationId,
          source.borrower,
        ),
      );
      if (!again.ok) {
        return libraryLost(
          `LIBRARY.FINE.${again.reason}`,
          ASSESSMENT_MESSAGES[again.reason],
        );
      }
      const { ledgerRef } = await callLedger(
        prisma,
        ctx,
        'POST_OBLIGATION',
        {
          source_kind: dto.source_kind,
          source_id: dto.source_id,
          amount_minor: again.bind.amountMinor,
          currency: again.bind.currency,
          policy_version: again.bind.policyVersion,
          borrower_ref: `${source.borrower.type}:${source.borrower.id}`,
        },
        () =>
          ledger.postObligation({
            tenantId: actor.tenantId,
            organizationId,
            idempotencyKey: dto.intent_id,
            currency: again.bind.currency,
            amountMinor: again.bind.amountMinor,
            sourceRef: `${dto.source_kind}:${dto.source_id}`,
            policyVersion: again.bind.policyVersion,
            borrowerRef: `${source.borrower.type}:${source.borrower.id}`,
          }),
      );
      const row = await tx.library_fine_obligations.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          source_kind: dto.source_kind,
          source_id: dto.source_id,
          loan_id: dto.source_kind === 'LOAN' ? dto.source_id : null,
          borrower_type: source.borrower.type,
          borrower_id: source.borrower.id,
          amount_minor: again.bind.amountMinor,
          currency: again.bind.currency,
          policy_version: again.bind.policyVersion,
          ledger_ref: ledgerRef,
          assessed_by: actor.userId,
          reason: dto.reason,
          intent_id: dto.intent_id,
        },
      });
      await appendLibraryAudit(
        tx,
        ctx,
        'library.fine.assessed',
        'library_fine',
        row.id,
        {
          source_kind: dto.source_kind,
        },
      );
      return libraryOk(viewLibraryFineObligation(row), row.id);
    });
  });
}
