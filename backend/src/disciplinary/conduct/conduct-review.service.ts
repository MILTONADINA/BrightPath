import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { beforeWrite } from '../../common/errors/before-write.helper';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { authorityDenied } from './conduct-authority-ceremony.helper';
import {
  appendPurposeGrant,
  withdrawPurposeGrant,
} from './conduct-purpose-grant-write.helper';
import { prepare } from './conduct-review-prepare.helper';
import type { ConductReviewDto } from './conduct-review.dto';

@Injectable()
export class ConductReviewService {
  constructor(
    private readonly db: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  async submit(req: Request, dto: ConductReviewDto) {
    try {
      return await this.db.$transaction(async (tx) => {
        const plan = await beforeWrite(() => prepare(tx, req, dto, this.named));
        if (plan.receipt) return plan.receipt;
        const { actor, data, target, digest, now } = plan;
        let purpose = target?.id ?? null;
        if (
          dto.family === 'purpose' &&
          dto.act === 'approve' &&
          dto.partition &&
          dto.expires_at
        ) {
          const grant = await appendPurposeGrant(
            tx,
            actor,
            { ...dto, expires_at: dto.expires_at, partition: dto.partition },
            dto.principal_id,
            dto.partition,
            null,
            0,
            digest,
            now,
            data.behavior_incident_id,
          );
          purpose = grant.id;
        }
        if (target && dto.act === 'end')
          await withdrawPurposeGrant(tx, actor, dto, target, digest, now);
        return tx.conduct_record_reviews.create({
          data: { ...data, purpose_grant_id: purpose },
          select: { id: true, version: true },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw Object.assign(
          new ConflictException({ code: 'CONDUCT.AUTHORITY.VERSION_CONFLICT' }),
          { provenNoEffect: true },
        );
      throw error;
    }
  }
}

export const reviewReplay: ReplayView = async (db, _tenant, cached, req) => {
  const dto = req.body as ConductReviewDto;
  const result = await db.$transaction((tx) =>
    prepare(tx, req, dto, new NamedApproverService(db, req)),
  );
  const body = cached as { id?: string; data?: { id?: string } } | null;
  if (!result.receipt || result.receipt.id !== (body?.id ?? body?.data?.id))
    authorityDenied();
  return cached;
};
