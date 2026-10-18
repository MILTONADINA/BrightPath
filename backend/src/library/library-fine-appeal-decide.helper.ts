/**
 * Deciding a fine appeal (BP-LIBRARY-FINE-APPEAL-001): a holder of
 * `library.fine.decide-appeal` who is not the assessor. Re-exported from
 * `library-fine-transitions.helper.ts`.
 */
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  planAppealDecision,
  planAppealOutcome,
} from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  libraryConflict,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  type LibraryActor,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import { logLibraryDenial } from './library-observability.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import type { DecideLibraryFineAppealDto } from './dto/library.dto';
import {
  LibraryFineLedgerPort,
  callLedger,
} from './library-fine-ledger.helper';
import { readAppeal } from './library-fine-views.helper';

/** Lock the OPEN appeal row (tenant and school predicated); false when none. */
async function lockOpenAppeal(
  tx: LibraryTx,
  tenantId: string,
  organizationId: string,
  appealId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.library_fine_appeals
      WHERE id = ${appealId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND state = 'OPEN'
      FOR UPDATE`);
  return rows.length > 0;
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
      // Take the appeal's row lock BEFORE the ledger effect, so the ledger call
      // and the single DECIDED write below are one linearised step: a reversal
      // is never recorded as decided without the correction it points at.
      if (
        !(await lockOpenAppeal(tx, actor.tenantId, organizationId, appeal.id))
      ) {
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
      let correctionRef: string | null = null;
      if (outcome.appends.length > 0) {
        // A reversal APPENDS a financial fact; the disputed value stays on the appeal.
        correctionRef = (
          await callLedger(
            prisma,
            ctx,
            'REVERSE_OBLIGATION',
            { ledger_ref: fine.ledger_ref },
            () => ledger.reverseObligation(key),
          )
        ).correctionRef;
      } else {
        await callLedger(
          prisma,
          ctx,
          'RELEASE_HOLD',
          { ledger_ref: fine.ledger_ref },
          () => ledger.releaseHold(key),
        );
      }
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
          correction_ledger_ref: correctionRef,
          updated_at: new Date(),
        },
      });
      if (decided.count === 0) {
        return libraryLost(
          'LIBRARY.APPEAL.ALREADY_DECIDED',
          'This appeal has already been decided.',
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
