import {
  checkFundWrite,
  lockFundCatalogue,
} from './restricted-fund-write.helper';
import { Injectable } from '@nestjs/common';
import { Prisma, type restricted_funds } from '@prisma/client';
import { AlumniOecAudit } from '../alumni/alumni-onboarding-events-contribution.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type AlumniOecActor,
  domainError,
  notFound,
  refuse,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import type {
  RestrictedFundDraftDto,
  RestrictedFundListQueryDto,
  RestrictedFundUpdateDto,
  RestrictedFundView,
} from './dto/restricted-fund.dto';

type Capability = 'finance.fund.allocate' | 'finance.fund.correct';
const READERS: Capability[] = ['finance.fund.allocate', 'finance.fund.correct'];

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

const view = (row: restricted_funds): RestrictedFundView => ({
  id: row.id,
  name: row.name ?? row.purpose_ref,
  purpose_ref: row.purpose_ref,
  currency: row.currency,
  status: row.status,
  version: row.version,
  created_by: row.created_by,
  approved_by: row.approved_by,
  approved_at: row.approved_at?.toISOString() ?? null,
  closed_at: row.closed_at?.toISOString() ?? null,
});

/** J175: draft, edit, approve (second person), close and read a restricted fund. */
@Injectable()
export class RestrictedFundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AlumniOecAudit,
  ) {}
  async draft(actor: AlumniOecActor, body: RestrictedFundDraftDto) {
    await this.require(actor, 'fund.draft', ['finance.fund.allocate']);
    const where = { ...scopeOf(actor), draft_intent_id: body.intent_id };
    return this.prisma.$transaction(async (tx) => {
      await lockFundCatalogue(tx, actor);
      await checkFundWrite(tx, actor, 'finance.fund.allocate');
      const prior = await tx.restricted_funds.findFirst({ where });
      if (prior) {
        if (
          prior.name !== body.name ||
          prior.created_by !== actor.userId ||
          prior.purpose_ref !== body.purpose_ref ||
          prior.currency !== body.currency
        )
          throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
        return view(prior);
      }
      const row = await tx.restricted_funds.create({
        data: {
          ...where,
          name: body.name,
          purpose_ref: body.purpose_ref,
          currency: body.currency,
          status: 'DRAFT',
          created_by: actor.userId,
        },
      });
      await this.record(tx, actor, 'CREATE', row);
      return view(row);
    });
  }
  async update(
    actor: AlumniOecActor,
    id: string,
    body: RestrictedFundUpdateDto,
  ) {
    await this.require(actor, 'fund.draft', ['finance.fund.allocate']);
    return this.transition(
      actor,
      id,
      body.expected_version,
      { status: 'DRAFT', created_by: actor.userId },
      { purpose_ref: body.purpose_ref, currency: body.currency },
    );
  }
  async approve(actor: AlumniOecActor, id: string, expected: number) {
    await this.require(actor, 'fund.approve', ['finance.fund.correct']);
    return this.transition(
      actor,
      id,
      expected,
      // Nobody approves their own draft.
      { status: 'DRAFT', created_by: { not: actor.userId } },
      { status: 'ACTIVE', approved_by: actor.userId, approved_at: new Date() },
    );
  }
  async close(actor: AlumniOecActor, id: string, expected: number) {
    await this.require(actor, 'fund.close', ['finance.fund.correct']);
    return this.transition(
      actor,
      id,
      expected,
      { status: { in: ['DRAFT', 'ACTIVE'] } },
      { status: 'CLOSED', closed_by: actor.userId, closed_at: new Date() },
    );
  }
  async read(actor: AlumniOecActor, id: string) {
    await this.require(actor, 'fund.read', READERS);
    const row = await this.prisma.restricted_funds.findFirst({
      where: { ...scopeOf(actor), id },
    });
    if (!row) throw notFound();
    return view(row);
  }
  async list(actor: AlumniOecActor, query: RestrictedFundListQueryDto) {
    await this.require(actor, 'fund.read', READERS);
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.restricted_funds.findMany({
      where: {
        ...scopeOf(actor),
        ...(query.after && { id: { gt: query.after } }),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map(view),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  /** Compare-and-set in one transaction with its audit row. */
  private transition(
    actor: AlumniOecActor,
    id: string,
    expected: number,
    from: Prisma.restricted_fundsWhereInput,
    data: Prisma.restricted_fundsUpdateManyMutationInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockFundCatalogue(tx, actor);
      await checkFundWrite(
        tx,
        actor,
        data.status ? 'finance.fund.correct' : 'finance.fund.allocate',
      );
      const scope = { ...scopeOf(actor), id };
      const changed = await tx.restricted_funds.updateMany({
        where: { ...from, ...scope, version: expected },
        data: { ...data, version: { increment: 1 }, updated_at: new Date() },
      });
      const row = await tx.restricted_funds.findFirst({ where: scope });
      if (!row) throw notFound();
      if (changed.count !== 1) throw domainError(ErrorCode.STALE_VERSION);
      await this.record(tx, actor, 'UPDATE', row);
      return view(row);
    });
  }
  private async require(
    actor: AlumniOecActor,
    operation: string,
    anyOf: Capability[],
  ) {
    if (!anyOf.some((capability) => actor.capabilities.has(capability)))
      await refuse(
        { prisma: this.prisma, audit: this.audit },
        actor,
        operation,
        {
          code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
        },
      );
  }
  private record(
    tx: Prisma.TransactionClient,
    actor: AlumniOecActor,
    action: 'CREATE' | 'UPDATE',
    row: restricted_funds,
  ) {
    return this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        schoolId: actor.organizationId,
        action,
        resourceType: 'finance.restricted_fund',
        resourceId: row.id,
        changes: { status: row.status, version: row.version },
      },
      { tx },
    );
  }
}
