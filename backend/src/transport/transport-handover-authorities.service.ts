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
  TRANSPORT_SCHEMA,
  TransportContext,
  intentConflict,
} from './transport-core.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import {
  lockedAuthority,
  type HandoverActor,
  authoritySchool,
  auditSchoolId,
} from './transport-handover-lock.helper';
import { auditTransport } from './transport-access.helper';
import {
  assertAuthorityWindow,
  assertNoOverlap,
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

  issue(ctx: HandoverActor, schools: string[], dto: IssueHandoverAuthorityDto) {
    return lockedAuthority(
      this.prisma,
      ctx,
      async () => {
        const student = await this.prisma.students.findFirst({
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
        return student.organization_id;
      },
      async (tx, organization_id, now) => {
        const prepared = await beforeWrite(async () => {
          const school = { tenant_id: ctx.tenantId, organization_id };
          const student = await tx.students.findFirst({
            where: { ...school, id: dto.student_id, deleted_at: null },
            select: { id: true },
          });
          if (!student) throw new NotFoundException('Student not found');
          const prior = await tx.transport_handover_authorities.findFirst({
            where: { ...school, intent_id: dto.intent_id },
          });
          if (prior) {
            if (!sameAuthority(prior, dto)) throw intentConflict();
            return { prior };
          }
          const from = new Date(dto.valid_from);
          const to = new Date(dto.valid_to);
          assertAuthorityWindow(from, to, now);
          const scope = {
            ...school,
            student_id: dto.student_id,
            recipient_ref: dto.recipient_ref,
          };
          await assertNoOverlap(tx, scope, from, to);
          const schoolId = await auditSchoolId(
            tx,
            ctx.tenantId,
            organization_id,
          );
          return { scope, from, to, schoolId };
        });
        if (prepared.prior) return authorityView(prepared.prior);
        const { scope, from, to } = prepared;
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
          prepared.schoolId,
        );
        return row.revoked_at
          ? { ...authorityView(row), suspended_reason: PICKUP_REVIEW_SENTENCE }
          : authorityView(row);
      },
    );
  }

  revoke(
    ctx: HandoverActor,
    schools: string[],
    id: string,
    dto: RevokeHandoverAuthorityDto,
  ) {
    return lockedAuthority(
      this.prisma,
      ctx,
      () => authoritySchool(this.prisma, ctx.tenantId, schools, id),
      async (tx, organization_id, revoked_at) => {
        const where = { id, tenant_id: ctx.tenantId, organization_id };
        const row = await beforeWrite(async () => {
          const current = await tx.transport_handover_authorities.findFirst({
            where,
          });
          if (!current)
            throw new NotFoundException('Handover authority not found');
          return current;
        });
        if (row.revoked_at) {
          await revokeSuspended(tx, ctx, id, dto.reason);
          return authorityView(row);
        }
        const schoolId = await beforeWrite(() =>
          auditSchoolId(tx, ctx.tenantId, organization_id),
        );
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
          schoolId,
        );
        return authorityView({ ...row, revoked_at });
      },
    );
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
}
