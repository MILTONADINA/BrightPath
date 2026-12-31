import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  IssueHandoverAuthorityDto,
  ListHandoverAuthoritiesQueryDto,
  RevokeHandoverAuthorityDto,
} from './dto/transport-handover-authorities.dto';
import {
  Db,
  TRANSPORT_SCHEMA,
  TransportContext,
  intentConflict,
} from './transport-core.helper';
import { auditTransport } from './transport-access.helper';
import {
  assertAuthorityWindow,
  authorityOverlap,
  authorityRaced,
  authorityView,
  revokeSuspended,
  sameAuthority,
} from './transport-handover-authorities.helper';
import { PICKUP_REVIEW_SENTENCE } from '../guardians/guardian-review-required';

const page = <T>(data: T[], next_cursor: string | null) => ({
  pagination: 'LIVE_KEYSET' as const,
  data,
  next_cursor,
});

/**
 * Feature 38 FR-015: the producer of `transport_handover_authorities`. The
 * caller's schools come from the grant door, never from the request; Prisma
 * bypasses RLS, so tenant and school are predicated on every statement.
 */
@Injectable()
export class TransportHandoverAuthoritiesService {
  constructor(private readonly prisma: PrismaService) {}

  issue(
    ctx: TransportContext,
    schools: string[],
    dto: IssueHandoverAuthorityDto,
  ) {
    return this.serializable(async (tx) => {
      const prior = await tx.transport_handover_authorities.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (
          !schools.includes(prior.organization_id) ||
          !sameAuthority(prior, dto)
        )
          throw intentConflict();
        return authorityView(prior);
      }
      const student = await tx.students.findFirst({
        where: {
          id: dto.student_id,
          tenant_id: ctx.tenantId,
          organization_id: { in: schools },
          deleted_at: null,
        },
        select: { organization_id: true },
      });
      if (!student?.organization_id)
        throw new NotFoundException('Student not found');
      const from = new Date(dto.valid_from);
      const to = new Date(dto.valid_to);
      assertAuthorityWindow(from, to, new Date());
      const scope = {
        tenant_id: ctx.tenantId,
        organization_id: student.organization_id,
        student_id: dto.student_id,
        recipient_ref: dto.recipient_ref,
      };
      const overlapping = await tx.transport_handover_authorities.findFirst({
        where: {
          ...scope,
          revoked_at: null,
          valid_from: { lt: to },
          OR: [{ valid_to: null }, { valid_to: { gt: from } }],
        },
        select: { id: true },
      });
      if (overlapping) throw authorityOverlap();
      const row = await tx.transport_handover_authorities.create({
        data: {
          ...scope,
          valid_from: from,
          valid_to: to,
          created_by: ctx.userId,
          intent_id: dto.intent_id,
        },
      });
      await auditTransport(
        tx,
        ctx,
        'transport.handover_authority.issue',
        { type: 'transport_handover_authority', id: row.id },
        { verification_ref: dto.verification_ref, reason: dto.reason },
      );
      return row.revoked_at
        ? { ...authorityView(row), suspended_reason: PICKUP_REVIEW_SENTENCE }
        : authorityView(row);
    });
  }

  revoke(
    ctx: TransportContext,
    schools: string[],
    id: string,
    dto: RevokeHandoverAuthorityDto,
  ) {
    return this.serializable(async (tx) => {
      const where = {
        id,
        tenant_id: ctx.tenantId,
        organization_id: { in: schools },
      };
      const row = await tx.transport_handover_authorities.findFirst({ where });
      if (!row) throw new NotFoundException('Handover authority not found');
      if (row.revoked_at) {
        await revokeSuspended(tx, ctx, id, dto.reason);
        return authorityView(row);
      }
      const revoked_at = new Date();
      // The only change the append-only trigger admits.
      const changed = await tx.transport_handover_authorities.updateMany({
        where: { ...where, revoked_at: null },
        data: { revoked_at },
      });
      if (changed.count !== 1) throw authorityRaced();
      await auditTransport(
        tx,
        ctx,
        'transport.handover_authority.revoke',
        { type: 'transport_handover_authority', id },
        { reason: dto.reason },
      );
      return authorityView({ ...row, revoked_at });
    });
  }

  list(
    ctx: TransportContext,
    schools: string[],
    query: ListHandoverAuthoritiesQueryDto,
  ) {
    return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      const limit = query.limit ?? 50;
      const scope = {
        tenant_id: ctx.tenantId,
        organization_id: { in: schools },
        student_id: query.student_id,
      };
      let after: Prisma.transport_handover_authoritiesWhereInput = {};
      if (query.cursor) {
        const at = await this.prisma.transport_handover_authorities.findFirst({
          where: { ...scope, id: query.cursor },
          select: { id: true, created_at: true },
        });
        if (!at) return page([], null);
        after = {
          OR: [
            { created_at: { lt: at.created_at } },
            { created_at: at.created_at, id: { lt: at.id } },
          ],
        };
      }
      const rows = await this.prisma.transport_handover_authorities.findMany({
        where: { ...scope, ...after },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      });
      const data = rows.slice(0, limit).map(authorityView);
      return page(data, rows.length > limit ? data[data.length - 1].id : null);
    });
  }

  /** Overlap and revocation are decided and written as one serializable act. */
  private serializable<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
      try {
        return await this.prisma.$transaction(work, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code === 'P2002' || code === 'P2034') throw authorityRaced();
        throw error;
      }
    });
  }
}
