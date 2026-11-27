import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryRevokeCertificateDto } from './dto/tertiary-graduation.dto';
import { auditTertiary } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/**
 * Certificate revocation (FR-016): an append-only REVOKED event with the
 * actor and reason; the certificate bytes are never edited or deleted, so
 * lawful historical verification keeps attributing the original issue.
 */
@Injectable()
export class TertiaryCertificateRevocationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async revoke(
    actor: TertiaryActor,
    certificateId: string,
    dto: TertiaryRevokeCertificateDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.prisma.$transaction(async (tx) => {
      const certificate = await tx.tertiary_certificates.findFirst({
        where: { id: certificateId, ...scopeWhere(ctx) },
        select: { id: true },
      });
      if (!certificate) throw tertiaryNotFound('Certificate');
      const revoked = await tx.tertiary_certificate_events.findFirst({
        where: {
          certificate_id: certificateId,
          event: 'REVOKED',
          ...scopeWhere(ctx),
        },
        select: { id: true },
      });
      if (revoked) return { id: certificateId, revoked: true, replayed: true };
      await tx.tertiary_certificate_events.create({
        data: {
          ...scopeWhere(ctx),
          certificate_id: certificateId,
          event: 'REVOKED',
          reason: dto.reason,
          actor_id: ctx.actorId,
          intent_id: dto.intent_id,
        },
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_certificate_revoked',
        certificateId,
      );
      return { id: certificateId, revoked: true, replayed: false };
    });
  }
}
