import { OFFERING_SELECT, inquiryView } from './programme-inquiry.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import {
  recordWithdrawal,
  withdrawnBefore,
} from './tertiary-withdrawal.helper';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryInquiryQueryDto,
  TertiaryWithdrawOfferingDto,
} from './dto/tertiary-programme.dto';
import { inquiryVisible } from './tertiary-admission-rules.helper';
import { auditTertiary, keysetPage, tertiaryClock } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/**
 * Published programme offerings and the audience-scoped inquiry over them
 * (FR-005, US-84.4). The inquiry is a read: it creates no application,
 * membership or identity grant, and it never reuses a school admission route.
 */
@Injectable()
export class TertiaryProgrammeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Withdraw an offering; reinstatement and new offers then see it unavailable. */
  async withdraw(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryWithdrawOfferingDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.prisma.$transaction(async (tx) => {
      await requireTertiaryDuty(tx, ctx, 'tertiary.programme.publish');
      const replayed = await withdrawnBefore(tx, ctx, id, dto.intent_id);
      const offering = await tx.tertiary_programme_offerings.findFirst({
        where: { id, ...scopeWhere(ctx) },
        select: OFFERING_SELECT,
      });
      if (!offering) throw beforeEffect(tertiaryNotFound('Programme offering'));
      if (!replayed) await recordWithdrawal(tx, ctx, id, dto.intent_id);
      if (offering.status === 'withdrawn') {
        return {
          ...inquiryView(offering),
          audience: offering.audience,
          status: 'withdrawn',
        };
      }
      await tx.tertiary_programme_offerings.update({
        where: { id, ...scopeWhere(ctx) },
        data: { status: 'withdrawn' },
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_programme_offering_withdrawn',
        id,
        {
          at: tertiaryClock.now().toISOString(),
        },
      );
      return {
        ...inquiryView(offering),
        audience: offering.audience,
        status: 'withdrawn',
      };
    });
  }

  /**
   * Inquiry read. Only offerings published to the caller's audience and open
   * right now are returned; an unpublished, expired or wrong-audience offering
   * is simply absent. A page may be short after filtering: follow next_cursor.
   */
  async inquire(actor: TertiaryActor, query: TertiaryInquiryQueryDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const now = tertiaryClock.now();
    const page = await keysetPage(
      (p) =>
        this.prisma.tertiary_programme_offerings.findMany({
          where: {
            ...scopeWhere(ctx),
            status: 'published',
            audience: query.audience,
          },
          select: OFFERING_SELECT,
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    return {
      data: page.data
        .filter((row) => inquiryVisible(row, query.audience, now))
        .map(inquiryView),
      next_cursor: page.next_cursor,
    };
  }
}
