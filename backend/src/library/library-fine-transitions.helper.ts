/**
 * Fine obligations and appeals (BP-LIBRARY-FINE-ASSESS-001 / -APPEAL-001).
 *
 * A fine or replacement cost exists only as an exact-money obligation created
 * through the finance ledger port, under a school-signed policy version, bound
 * to an eligible source (a loan, or a reviewed loss) and the remaining
 * headroom. Nothing here reads or writes a fine as part of a return, and a loss
 * record never touches a balance: assessing is a separate, explicit act by a
 * person holding `library.fine.assess`. Payment is recorded only in the finance
 * ledger, and a waiver is a reasoned appeal decision by a holder of
 * `library.fine.decide-appeal` who is not the assessor (FR-009, FR-014, FR-021).
 *
 * justified: `amountMinor` is an exact INTEGER count of minor currency units
 * (FR-009, SC-005), never a float.
 */
import {
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import {
  classifyAppealTimeliness,
  computeAppealWindowEnd,
  formatMinorUnits,
  parseFinePolicyVersion,
  planAppealDecision,
  planAppealOutcome,
  planFineAssessment,
} from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  libraryConflict,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  LIBRARY_SYSTEM_ACTOR_ID,
  type LibraryActor,
  type LibraryClient,
  type LibraryCtx,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import { logLibraryDenial } from './library-observability.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import { resolveLibraryBorrowerActor } from './library-reservation-authz.guard';
import type {
  AssessLibraryFineDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
} from './dto/library.dto';

// ---------------------------------------------------------------------------
// The finance ledger is a port: the money ledger (features 18 and 19) owns
// obligations, balances, payments and corrections; the library only asks it to
// create one obligation, hold collection while a dispute is open, and append a
// reversal. Every call carries an idempotency key so a retry is the same effect.
// ---------------------------------------------------------------------------
export interface LibraryFineLedgerPort {
  postObligation(input: {
    tenantId: string;
    organizationId: string;
    idempotencyKey: string;
    currency: string;
    amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
    sourceRef: string;
    policyVersion: string;
    borrowerRef: string;
  }): Promise<{ ledgerRef: string }>;
  holdCollection(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<void>;
  releaseHold(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<void>;
  reverseObligation(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<{ correctionRef: string }>;
}

export const LIBRARY_FINE_LEDGER = Symbol('LIBRARY_FINE_LEDGER');

/** Fail closed until the finance ledger is bound: no obligation without a ledger entry. */
@Injectable()
export class UnavailableLibraryFineLedger implements LibraryFineLedgerPort {
  private unavailable<T>(): Promise<T> {
    return Promise.reject(
      new ServiceUnavailableException({
        code: 'LIBRARY.FINE.LEDGER_UNAVAILABLE',
        message:
          'The finance ledger is not available, so no library obligation can be created.',
      }),
    );
  }
  postObligation(): Promise<{ ledgerRef: string }> {
    return this.unavailable();
  }
  holdCollection(): Promise<void> {
    return this.unavailable();
  }
  releaseHold(): Promise<void> {
    return this.unavailable();
  }
  reverseObligation(): Promise<{ correctionRef: string }> {
    return this.unavailable();
  }
}

// ---------------------------------------------------------------------------
// Every ledger call is made INSIDE the transaction that holds the source lock (so
// the headroom check cannot be raced), which is also why it needs three things
// the transaction alone cannot give it (FR-003: an unknown outcome stays visibly
// indeterminate and is never converted into success):
//  1. a durable fact written BEFORE the call, outside the transaction, so a call
//     whose result is lost - the ledger answered and the commit then failed, the
//     call timed out, the process died - stays visible as a pending effect keyed
//     by the intent. A definite refusal (an HTTP error the ledger itself answered)
//     closes it with a `refused` fact; anything else stays pending for
//     reconciliation. No evidence, no call: the request fails closed.
//  2. a bound on the call that is shorter than the transaction timeout (Prisma's
//     interactive default is 5 s), so a slow ledger fails the request cleanly
//     rather than dying with the transaction mid-call.
//  3. the intent id as the ledger's idempotency key, so the caller's retry
//     replays the same effect and converges instead of posting a second one.
// ---------------------------------------------------------------------------
const logger = new Logger('LibraryLedger');

/** Mutable only so a test can shorten the bound; production never changes it. */
export const LIBRARY_LEDGER_LIMITS = { callTimeoutMs: 3_000 };

export type LibraryLedgerEffect =
  'POST_OBLIGATION' | 'HOLD_COLLECTION' | 'RELEASE_HOLD' | 'REVERSE_OBLIGATION';

/** The ledger did not answer inside the bound: the outcome is UNKNOWN, not refused. */
export class LibraryLedgerTimeoutException extends ServiceUnavailableException {
  constructor() {
    super({
      code: 'LIBRARY.FINE.LEDGER_TIMEOUT',
      message:
        'The finance ledger did not answer in time, so the result is not known yet. Try again with the same request.',
    });
  }
}

function journalLedgerEffect(
  prisma: PrismaService,
  ctx: LibraryCtx,
  effect: LibraryLedgerEffect,
  status: 'pending' | 'refused',
): Promise<unknown> {
  return prisma.audit_logs.create({
    data: {
      tenant_id: ctx.actor.tenantId,
      user_id:
        ctx.actor.userId === LIBRARY_SYSTEM_ACTOR_ID ? null : ctx.actor.userId,
      action: `library.ledger.${status}`,
      resource_type: 'library_ledger_effect',
      changes: {
        organization_id: ctx.organizationId,
        intent_id: ctx.intentId,
        effect,
      },
      status,
    },
  });
}

async function callLedger<T>(
  prisma: PrismaService,
  ctx: LibraryCtx,
  effect: LibraryLedgerEffect,
  call: () => Promise<T>,
): Promise<T> {
  try {
    await journalLedgerEffect(prisma, ctx, effect, 'pending');
  } catch {
    throw new ServiceUnavailableException({
      code: 'LIBRARY.FINE.LEDGER_UNAVAILABLE',
      message:
        'The finance ledger call could not be recorded, so nothing was sent. Try again.',
    });
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      call(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new LibraryLedgerTimeoutException()),
          LIBRARY_LEDGER_LIMITS.callTimeoutMs,
        );
      }),
    ]);
  } catch (error) {
    if (
      error instanceof HttpException &&
      !(error instanceof LibraryLedgerTimeoutException)
    ) {
      // The ledger answered with a refusal: the call certainly had no effect.
      await journalLedgerEffect(prisma, ctx, effect, 'refused').catch(
        () => undefined,
      );
    } else {
      logger.error(
        JSON.stringify({
          event: 'library.ledger.indeterminate',
          effect,
          tenant: ctx.actor.tenantId,
          school: ctx.organizationId,
        }),
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

type ObligationRow = {
  id: string;
  organization_id: string;
  source_kind: string;
  source_id: string;
  borrower_type: string;
  borrower_id: string;
  amount_minor: number; // justified: exact integer minor currency units (FR-009), never a float
  currency: string;
  policy_version: string;
  ledger_ref: string;
  state: string;
  assessed_at: Date;
};

export function viewLibraryFineObligation(row: ObligationRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    source_kind: row.source_kind,
    source_id: row.source_id,
    borrower_type: row.borrower_type,
    borrower_id: row.borrower_id,
    amount: formatMinorUnits(row.amount_minor, row.currency),
    amount_minor: row.amount_minor,
    currency: row.currency,
    policy_version: row.policy_version,
    ledger_ref: row.ledger_ref,
    state: row.state,
    assessed_at: row.assessed_at.toISOString(),
  };
}

export function viewLibraryFineAppeal(row: {
  id: string;
  fine_id: string;
  state: string;
  late: boolean;
  disputed_amount_minor: number; // justified: exact integer minor currency units (FR-009), never a float
  currency: string;
  filed_at: Date;
  decision: string | null;
  decision_reasoning: string | null;
  decided_at: Date | null;
}) {
  return {
    id: row.id,
    fine_id: row.fine_id,
    state: row.state,
    late: row.late,
    disputed_amount: formatMinorUnits(row.disputed_amount_minor, row.currency),
    currency: row.currency,
    filed_at: row.filed_at.toISOString(),
    decision: row.decision,
    decision_reasoning: row.decision_reasoning,
    decided_at: row.decided_at ? row.decided_at.toISOString() : null,
  };
}

function readObligation(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_fine_obligations.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Fine not found');
    return viewLibraryFineObligation(row);
  });
}

function readAppeal(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_fine_appeals.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Appeal not found');
    return viewLibraryFineAppeal(row);
  });
}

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

function assessedSoFar(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  dto: Pick<AssessLibraryFineDto, 'source_kind' | 'source_id'>,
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
    return total._sum.amount_minor ?? 0;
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
    const plan = (soFar: number, borrowerSameSchool: boolean) =>
      planFineAssessment({
        policy: policyRow,
        schoolCurrency: tenant?.currency ?? '',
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
      const again = plan(
        await assessedSoFar(tx, actor.tenantId, organizationId, dto),
        true,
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

export function fileLibraryFineAppeal(
  prisma: PrismaService,
  ledger: LibraryFineLedgerPort,
  actor: LibraryActor,
  fineId: string,
  dto: FileLibraryFineAppealDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const fine = await prisma.library_fine_obligations.findFirst({
      where: { id: fineId, tenant_id: actor.tenantId },
    });
    if (!fine) {
      throw libraryNotFound('library.appeal.file', actor, 'Fine not found');
    }
    // Standing is being the borrower of THIS fine, in its school; no capability
    // and no role label grants it, and anyone else sees a uniform not-found.
    const who = await resolveLibraryBorrowerActor(
      prisma,
      actor,
      fine.organization_id,
    ).catch((error: unknown) => {
      // No role in the fine's school means not its borrower: the caller learns
      // nothing about whether a fine with this id exists in another school.
      if (error instanceof ForbiddenException) {
        throw libraryNotFound(
          'library.appeal.file',
          actor,
          'Fine not found',
          'STANDING_MISS',
        );
      }
      throw error;
    });
    if (
      !who.own ||
      who.own.type !== fine.borrower_type ||
      who.own.id !== fine.borrower_id
    ) {
      throw libraryNotFound(
        'library.appeal.file',
        actor,
        'Fine not found',
        'STANDING_MISS',
      );
    }
    const organizationId = fine.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.appeal.file',
        input: { fineId, reasoning: dto.reasoning },
      },
      (client, id) => readAppeal(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the appeal it filed even after the window has closed.
    const first = await intent.replay();
    if (first !== null) return first;
    const policy = parseFinePolicyVersion(
      await prisma.library_fine_policy_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          policy_version: fine.policy_version,
        },
      }),
    );
    if (!policy.ok) {
      throw libraryUnprocessable(
        'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
        'This fine has no approved policy version to take the appeal window from.',
      );
    }
    const timezone = await resolveTenantTimezone(prisma, actor.tenantId);
    const timeliness = classifyAppealTimeliness(
      new Date(),
      computeAppealWindowEnd(
        fine.assessed_at,
        timezone,
        policy.policy.appealWindowDays,
      ),
      policy.policy.lateAppealRule,
    );
    if (timeliness === 'LATE_REFUSED' || timeliness === 'LATE_RULE_MISSING') {
      throw libraryUnprocessable(
        'LIBRARY.APPEAL.WINDOW_CLOSED',
        'The time allowed to ask for a review of this fine has passed.',
      );
    }
    return intent.run(async (tx) => {
      // Preserve the disputed value: the obligation moves ASSESSED -> DISPUTED
      // and the appeal copies the amount and currency verbatim.
      const moved = await tx.library_fine_obligations.updateMany({
        where: {
          id: fineId,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          state: 'ASSESSED',
        },
        data: {
          state: 'DISPUTED',
          version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (moved.count === 0) {
        return libraryLost(
          'LIBRARY.APPEAL.NOT_APPEALABLE',
          'This fine is already under review or has already been reversed.',
        );
      }
      const appeal = await tx.library_fine_appeals.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          fine_id: fineId,
          filed_by: actor.userId,
          reasoning: dto.reasoning,
          late: timeliness !== 'TIMELY',
          disputed_amount_minor: fine.amount_minor,
          currency: fine.currency,
          filed_intent_id: dto.intent_id,
        },
      });
      await callLedger(prisma, ctx, 'HOLD_COLLECTION', () =>
        ledger.holdCollection({
          tenantId: actor.tenantId,
          ledgerRef: fine.ledger_ref,
          idempotencyKey: dto.intent_id,
        }),
      );
      await appendLibraryAudit(
        tx,
        ctx,
        'library.appeal.filed',
        'library_fine_appeal',
        appeal.id,
        { late: timeliness !== 'TIMELY' },
      );
      return libraryOk(viewLibraryFineAppeal(appeal), appeal.id);
    });
  });
}

export function decideLibraryFineAppeal(
  prisma: PrismaService,
  ledger: LibraryFineLedgerPort,
  actor: LibraryActor,
  fineId: string,
  dto: DecideLibraryFineAppealDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    // Holding the capability is the school-scoped role row; a desk role label
    // (librarian, administrator) has no row in this set and is refused here.
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.fine.decide-appeal',
    );
    const fine = await prisma.library_fine_obligations.findFirst({
      where: {
        id: fineId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_fine_obligationsWhereInput>(
          scope,
        ),
      },
    });
    if (!fine) {
      throw libraryNotFound('library.appeal.decide', actor, 'Fine not found');
    }
    const organizationId = fine.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.appeal.decide',
        input: { fineId, decision: dto.decision, reasoning: dto.reasoning },
      },
      (client, id) => readAppeal(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the decision already made, not "no open appeal".
    const first = await intent.replay();
    if (first !== null) return first;
    const authority = planAppealDecision({
      actorId: actor.userId,
      assessorId: fine.assessed_by,
      holdsDecideCapability: true,
    });
    if (!authority.ok) {
      logLibraryDenial(
        'library.appeal.decide',
        'SEPARATION_OF_DUTIES',
        actor.tenantId,
        organizationId,
      );
      throw new ForbiddenException({
        code: `LIBRARY.APPEAL.${authority.reason}`,
        message: 'The person who assessed a fine cannot decide its appeal.',
      });
    }
    const appeal = await prisma.library_fine_appeals.findFirst({
      where: {
        fine_id: fineId,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        state: 'OPEN',
      },
    });
    if (!appeal) {
      throw libraryConflict(
        'LIBRARY.APPEAL.NONE_OPEN',
        'This fine has no open appeal to decide.',
      );
    }
    return intent.run(async (tx) => {
      const outcome = planAppealOutcome(dto.decision, {
        amountMinor: fine.amount_minor,
        currency: fine.currency,
        ledgerRef: fine.ledger_ref,
      });
      const decided = await tx.library_fine_appeals.updateMany({
        where: {
          id: appeal.id,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          state: 'OPEN',
        },
        data: {
          state: 'DECIDED',
          decision: dto.decision === 'REVERSE' ? 'REVERSED' : 'UPHELD',
          decision_reasoning: dto.reasoning,
          decided_by: actor.userId,
          decided_at: new Date(),
          decision_intent_id: dto.intent_id,
          updated_at: new Date(),
        },
      });
      if (decided.count === 0) {
        return libraryLost(
          'LIBRARY.APPEAL.ALREADY_DECIDED',
          'This appeal has already been decided.',
        );
      }
      const key = {
        tenantId: actor.tenantId,
        ledgerRef: fine.ledger_ref,
        idempotencyKey: dto.intent_id,
      };
      if (outcome.appends.length > 0) {
        // A reversal APPENDS a financial fact; the disputed value stays on the appeal.
        const { correctionRef } = await callLedger(
          prisma,
          ctx,
          'REVERSE_OBLIGATION',
          () => ledger.reverseObligation(key),
        );
        await tx.library_fine_appeals.updateMany({
          where: {
            id: appeal.id,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
          data: { correction_ledger_ref: correctionRef },
        });
      } else {
        await callLedger(prisma, ctx, 'RELEASE_HOLD', () =>
          ledger.releaseHold(key),
        );
      }
      await tx.library_fine_obligations.updateMany({
        where: {
          id: fineId,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
        },
        data: {
          state: outcome.appends.length > 0 ? 'REVERSED' : 'ASSESSED',
          version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      await appendLibraryAudit(
        tx,
        ctx,
        'library.appeal.decided',
        'library_fine_appeal',
        appeal.id,
        { decision: dto.decision },
      );
      if (outcome.appends.length > 0) {
        await appendLibraryAudit(
          tx,
          ctx,
          'library.appeal.reversed',
          'library_fine',
          fineId,
        );
      }
      return libraryOk(
        await readAppeal(tx, actor.tenantId, organizationId, appeal.id),
        appeal.id,
        // A reversal is the counted financial fact (`library.fine.reversed`).
        outcome.appends.length > 0 ? 'reversed' : undefined,
      );
    });
  });
}
