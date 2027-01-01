import { ConflictException, Injectable } from '@nestjs/common';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  guardRoundSchools,
  resolveRoundSchool,
} from './security-round-school.helper';
import { hasFreshFactor } from './security-step-up.helper';
import type { CreateSecurityRoundDto } from './dto/security-ops.dto';

/** At most this many schools are offered to pick from. */
const SCHOOL_PAGE = 100;

/**
 * A guard records a round for a school where they hold the grant. The client id
 * is the intent: the same id with other content or another school is refused.
 */
@Injectable()
export class SecurityGuardRoundsService {
  constructor(private readonly prisma: PrismaService) {}

  async schools(tenantId: string, userId: string) {
    const held = await guardRoundSchools(this.prisma, tenantId, userId);
    if (held.length === 0)
      throw new DomainException(
        ErrorCode.SECURITY_CAPABILITY_REQUIRED,
        'A security operations capability grant is required for this operation',
        { capability: 'security.round.record' },
      );
    const data = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId, id: { in: held } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: SCHOOL_PAGE,
    });
    return { data };
  }

  record(
    tenantId: string,
    userId: string,
    schoolId: string,
    dto: CreateSecurityRoundDto,
    sessionId: string | undefined,
  ) {
    return withNaturalKeyLock(
      this.prisma,
      'security-guard-round',
      [tenantId, dto.id],
      async (tx) => {
        // The live grant is read under the lock, in the writing transaction.
        const school = await resolveRoundSchool(
          tx,
          tenantId,
          userId,
          schoolId,
          await hasFreshFactor(tx, userId, sessionId),
        );
        const content = {
          checkpoint: dto.checkpoint,
          status: dto.status ?? 'clear',
          notes: dto.notes ?? null,
        };
        const prior = await tx.security_rounds.findFirst({
          where: { tenant_id: tenantId, id: dto.id },
        });
        if (prior) {
          if (
            prior.officer_id !== userId ||
            prior.organization_id !== school ||
            prior.checkpoint !== content.checkpoint ||
            prior.status !== content.status ||
            prior.notes !== content.notes
          )
            throw new ConflictException({
              code: 'SECURITY_ROUND_INTENT_REUSED',
            });
          return { id: prior.id, replayed: true };
        }
        await tx.security_rounds.create({
          data: {
            id: dto.id,
            tenant_id: tenantId,
            organization_id: school,
            officer_id: userId,
            ...content,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            school_id: school,
            user_id: userId,
            action: 'security.round.record',
            resource_type: 'SecurityRound',
            resource_id: dto.id,
            status: 'success',
          },
        });
        return { id: dto.id, replayed: false };
      },
    );
  }
}
