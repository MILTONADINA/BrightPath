import { randomUUID } from 'node:crypto';
import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { requestDigest } from '../auth/principal-capabilities.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { financeForbidden } from './finance-refusal';
import {
  type ProcurementActor,
  type ProcurementApproverPort,
  type ProcurementDraft,
  type ProcurementDraftInput,
  type ProcurementPublishInput,
  type ProcurementVersion,
  PROCUREMENT_APPROVER_PORT,
  REFUSING_PROCUREMENT_APPROVERS,
  procurementConflict,
  validateProcurementDraft,
} from './procurement-governance-contract.helper';
import {
  findDraftIntent,
  insertDraft,
  latestVersion,
  lockProcurementSchool,
  pendingDrafts,
} from './procurement-governance-store.helper';
import { publishProcurementDraft } from './procurement-governance-publish.helper';

/**
 * Feature 19 FR-031/FR-032. Unregistered until the module and catalogue owners
 * admit it; the approver port refuses until the school-named grant binds it.
 * Pattern: finance-governance.service.ts (school lock, transactional audit).
 */
@Injectable()
export class ProcurementGovernanceService {
  private readonly approvers: ProcurementApproverPort;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(PROCUREMENT_APPROVER_PORT)
    approvers?: ProcurementApproverPort,
  ) {
    this.approvers = approvers ?? REFUSING_PROCUREMENT_APPROVERS;
  }

  async draft(
    actor: ProcurementActor,
    input: ProcurementDraftInput,
  ): Promise<ProcurementDraft> {
    const checked = validateProcurementDraft(input);
    if (!scopeCoversOrganization(actor.scope, input.organization_id))
      throw financeForbidden('That school is outside your authority');
    const digest = requestDigest(input);
    const { tenantId, userId } = actor;
    const organizationId = input.organization_id;
    return this.prisma.$transaction(async (tx) => {
      await lockProcurementSchool(tx, tenantId, organizationId);
      const replay = await findDraftIntent(
        tx,
        tenantId,
        organizationId,
        userId,
        input.intent_id,
      );
      if (replay) {
        const { request_digest, ...stored } = replay;
        if (request_digest !== digest) procurementConflict();
        return stored;
      }
      let content = checked.content;
      let currency = checked.currency;
      if (input.record_id) {
        const previous = await latestVersion(
          tx,
          tenantId,
          organizationId,
          input.kind,
          input.record_id,
        );
        if (!previous) throw new NotFoundException('Record not found');
        assertAmendable(previous, content, input.event_kind);
        content ??= previous.content;
        currency ??= previous.currency;
      }
      const row = await insertDraft(tx, {
        tenantId,
        organizationId,
        kind: input.kind,
        recordId: input.record_id ?? randomUUID(),
        eventKind: input.event_kind,
        content: content as Prisma.JsonObject,
        currency,
        userId,
        intentId: input.intent_id,
        digest,
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          school_id: organizationId,
          user_id: userId,
          action: 'finance.procurement.drafted',
          status: 'success',
          resource_type: 'finance_procurement_draft',
          resource_id: row.id,
        },
      });
      return row;
    });
  }

  async publish(
    actor: ProcurementActor,
    draftId: string,
    input: ProcurementPublishInput,
  ): Promise<ProcurementVersion> {
    return this.prisma.$transaction((tx) =>
      publishProcurementDraft(tx, this.approvers, actor, draftId, input),
    );
  }

  /** At most 100 drafts awaiting publication, with declared completeness. */
  async listDrafts(
    actor: ProcurementActor,
    query: { limit?: number; after?: string },
  ) {
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
    const { total, rows } = await pendingDrafts(
      this.prisma,
      actor.tenantId,
      actor.scope,
      limit + 1,
      decodeCreatedAtCursor(query.after),
    );
    const page = toCursorPage(rows, limit, total);
    return { ...page, pagination: 'LIVE_KEYSET' as const };
  }
}

/** A withdrawn order is terminal, and an order keeps its number for life. A
 * cancellation not yet in effect may still be brought forward. */
function assertAmendable(
  previous: ProcurementVersion,
  content: Prisma.JsonObject | null,
  eventKind: ProcurementDraftInput['event_kind'],
): void {
  if (previous.kind !== 'PURCHASE_ORDER') return;
  if (
    (previous.event_kind === 'WITHDRAW' &&
      !(eventKind === 'WITHDRAW' && previous.effective_from > new Date())) ||
    (content !== null && content.po_number !== previous.content.po_number)
  )
    procurementConflict();
}
