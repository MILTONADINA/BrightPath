/**
 * Filing a fine appeal (BP-LIBRARY-FINE-APPEAL-001): standing is being the
 * borrower of the fine in its school. Re-exported from
 * `library-fine-transitions.helper.ts`.
 */
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import {
  classifyAppealTimeliness,
  computeAppealWindowEnd,
  parseFinePolicyVersion,
} from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  type LibraryActor,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import { resolveLibraryBorrowerActor } from './library-reservation-authz.guard';
import type { FileLibraryFineAppealDto } from './dto/library.dto';
import {
  LibraryFineLedgerPort,
  callLedger,
} from './library-fine-ledger.helper';
import { ownBorrowerFineWhere } from './library-own-fine-scope.helper';
import { readAppeal, viewLibraryFineAppeal } from './library-fine-views.helper';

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
      where: {
        id: fineId,
        tenant_id: actor.tenantId,
        ...(await ownBorrowerFineWhere(prisma, actor)),
      },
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
      await callLedger(
        prisma,
        ctx,
        'HOLD_COLLECTION',
        { ledger_ref: fine.ledger_ref },
        () =>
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
