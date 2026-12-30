import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  OperationDecisionDraftDto,
  OperationDecisionListQueryDto,
} from './dto/operation-decision.dto';

type Payload = Omit<
  OperationDecisionDraftDto,
  'intent_id' | 'organization_id'
>;

const RESOURCE = 'finance.provider_operation_decision';
const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

/**
 * Feature 75 operation decisions: one holder drafts, another publishes, a
 * publisher revokes once. A change is a revocation plus a new decision.
 */
@Injectable()
export class OperationDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async draft(actor: SchoolGrantActor, dto: OperationDecisionDraftDto) {
    const { intent_id, organization_id, ...payload } = dto;
    if (!actor.scope.organizationIds.includes(organization_id)) {
      throw new NotFoundException('Record not found');
    }
    if (new Date(payload.valid_to) <= new Date(payload.valid_from)) {
      throw new BadRequestException('valid_to must be after valid_from');
    }
    if (payload.operation !== 'TOKENIZE' && !payload.currency) {
      throw new BadRequestException('currency is required');
    }
    const prior =
      await this.prisma.provider_operation_decision_drafts.findFirst({
        where: { tenant_id: actor.tenantId, intent_id },
      });
    if (prior) {
      if (
        prior.drafted_by !== actor.userId ||
        prior.organization_id !== organization_id ||
        canonical(prior.payload) !== canonical(payload)
      ) {
        throw conflict('INTENT_CONFLICT', 'intent_id already used');
      }
      return prior;
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.provider_operation_decision_drafts.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id,
          intent_id,
          drafted_by: actor.userId,
          payload: { ...payload } as Prisma.InputJsonObject,
        },
      });
      await this.record(tx, actor, 'CREATE', row.id, organization_id);
      return row;
    });
  }

  async publish(actor: SchoolGrantActor, draftId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const draft = await tx.provider_operation_decision_drafts.findFirst({
          where: { id: draftId, ...scoped(actor) },
        });
        if (!draft) throw new NotFoundException('Record not found');
        if (draft.published_at) {
          throw conflict('OPERATION.DECISION.PUBLISHED', 'Already published');
        }
        if (draft.drafted_by === actor.userId) {
          throw conflict(
            'OPERATION.DECISION.APPROVAL_CONFLICT',
            'A second person must publish the draft',
          );
        }
        const payload = draft.payload as unknown as Payload;
        const decision = await tx.provider_operation_decisions.create({
          data: {
            ...payload,
            family: 'MONEY',
            valid_from: new Date(payload.valid_from),
            valid_to: new Date(payload.valid_to),
            tenant_id: actor.tenantId,
            organization_id: draft.organization_id,
            created_by: actor.userId,
          },
        });
        const marked = await tx.provider_operation_decision_drafts.updateMany({
          where: {
            id: draftId,
            tenant_id: actor.tenantId,
            published_at: null,
          },
          data: {
            published_at: new Date(),
            published_by: actor.userId,
            decision_id: decision.id,
          },
        });
        if (marked.count !== 1) {
          throw conflict('OPERATION.DECISION.PUBLISHED', 'Already published');
        }
        await this.record(
          tx,
          actor,
          'CREATE',
          decision.id,
          decision.organization_id,
        );
        return decision;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async revoke(actor: SchoolGrantActor, id: string) {
    const where = { id, family: 'MONEY', ...scoped(actor) };
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.provider_operation_decisions.updateMany({
        where: { ...where, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      const row = await tx.provider_operation_decisions.findFirst({ where });
      if (!row) throw new NotFoundException('Record not found');
      if (changed.count === 0) {
        throw conflict('OPERATION.DECISION.REVOKED', 'Already revoked');
      }
      await this.record(tx, actor, 'UPDATE', id, row.organization_id);
      return row;
    });
  }

  async list(actor: SchoolGrantActor, query: OperationDecisionListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.provider_operation_decisions.findMany({
      where: {
        family: 'MONEY',
        ...scoped(actor),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows, limit);
  }

  async drafts(actor: SchoolGrantActor, query: OperationDecisionListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.provider_operation_decision_drafts.findMany(
      {
        where: {
          ...scoped(actor),
          ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        },
        orderBy: { id: 'asc' },
        take: limit + 1,
      },
    );
    return page(rows, limit);
  }

  private record(
    tx: Prisma.TransactionClient,
    actor: SchoolGrantActor,
    action: 'CREATE' | 'UPDATE',
    resourceId: string,
    schoolId: string,
  ) {
    return this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action,
        resourceType: RESOURCE,
        resourceId,
        schoolId,
      },
      { tx },
    );
  }
}

function scoped(actor: SchoolGrantActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: { in: actor.scope.organizationIds },
  };
}

function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

/** Key-order independent comparison of two flat draft payloads. */
function canonical(value: unknown): string {
  const record = value as Record<string, unknown>;
  return JSON.stringify(
    Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => [key, record[key]]),
  );
}
