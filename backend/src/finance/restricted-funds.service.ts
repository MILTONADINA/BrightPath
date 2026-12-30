import { Inject, Injectable } from '@nestjs/common';
import { Prisma, type restricted_funds } from '@prisma/client';
import {
  ALUMNI_POLICY_AUDIT,
  type PolicyAuditWriter,
} from '../alumni/governed-policies/governed-policy-audit';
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
} from './dto/restricted-fund.dto';
import { recordFundChange, view } from './restricted-funds.helper';

type Capability = 'finance.fund.allocate' | 'finance.fund.correct';
const READERS: Capability[] = ['finance.fund.allocate', 'finance.fund.correct'];

const scopeOf = (actor: AlumniOecActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** J175: draft, edit, approve (second person), close and read a restricted fund. */
@Injectable()
export class RestrictedFundsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_POLICY_AUDIT) private readonly audit: PolicyAuditWriter,
  ) {}

  async draft(actor: AlumniOecActor, body: RestrictedFundDraftDto) {
    await this.require(actor, 'fund.draft', ['finance.fund.allocate']);
    const where = { ...scopeOf(actor), draft_intent_id: body.intent_id };
    const replay = async () => {
      const prior = await this.prisma.restricted_funds.findFirst({ where });
      if (
        prior &&
        (prior.created_by !== actor.userId ||
          prior.purpose_ref !== body.purpose_ref ||
          prior.currency !== body.currency)
      )
        throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
      return prior && view(prior);
    };
    const prior = await replay();
    if (prior) return prior;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.restricted_funds.create({
          data: {
            ...where,
            purpose_ref: body.purpose_ref,
            currency: body.currency,
            status: 'DRAFT',
            created_by: actor.userId,
          },
        });
        await recordFundChange(this.audit, tx, actor, 'CREATE', row);
        return view(row);
      });
    } catch (error) {
      // J175-d: the other request with this intent stored its row first.
      const stored =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        (await replay());
      if (stored) return stored;
      throw error;
    }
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
    const own = await this.prisma.restricted_funds.findFirst({
      where: { ...scopeOf(actor), id, created_by: actor.userId },
    });
    // J175-b: a duty conflict, audited, not a stale version.
    if (own)
      await refuse(
        { prisma: this.prisma, audit: this.audit },
        actor,
        'fund.approve',
        { code: ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED },
      );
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
      data: page.map(view),
      pagination: 'LIVE_KEYSET' as const,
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
      const scope = { ...scopeOf(actor), id };
      const changed = await tx.restricted_funds.updateMany({
        where: { ...from, ...scope, version: expected },
        data: { ...data, version: { increment: 1 }, updated_at: new Date() },
      });
      const row = await tx.restricted_funds.findFirst({ where: scope });
      if (!row) throw notFound();
      if (changed.count !== 1) throw domainError(ErrorCode.STALE_VERSION);
      await recordFundChange(this.audit, tx, actor, 'UPDATE', row);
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
}
