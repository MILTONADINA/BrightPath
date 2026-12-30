import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { JoinWaitlistDto } from './dto/tertiary-waitlist.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import {
  requireWaitlistScope,
  waitlistPolicy,
} from './university-waitlist.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export interface WaitlistJoinResult {
  status: 'joined' | 'replayed';
  offering_id: string;
  student_id: string;
  rank: number;
}

/**
 * UniversityWaitlistJoinService — FR-015. Places a learner at an explicit rank on
 * a published offering's waitlist once a waitlist policy is configured. Reserves
 * nothing; the rank is unique per offering and never inferred from join time.
 */
@Injectable()
export class UniversityWaitlistJoinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async join(
    context: UniversityAuthorizationContext,
    dto: JoinWaitlistDto,
  ): Promise<WaitlistJoinResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.joinIn(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'WAITLIST_POSITION_CONFLICT',
          message:
            'The rank or learner is already on this waitlist; re-read it',
        });
      }
      throw error;
    }
  }

  private async joinIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: JoinWaitlistDto,
  ): Promise<WaitlistJoinResult> {
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    const prior = await tx.tertiary_waitlist_positions.findFirst({
      where: { tenant_id: context.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.student_id !== dto.student_id ||
        prior.offering_id !== dto.offering_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different placement',
        });
      }
      return this.resultOf(prior, 'replayed');
    }
    requireWaitlistScope(context, dto.organization_id);
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_WAITLIST_MANAGE',
      dto.organization_id,
      'WAITLIST_MANAGE_AUTHORITY_REFUSED',
    );
    await waitlistPolicy(tx, leaf, dto.offering_id, new Date());
    const student = await tx.students.findFirst({
      where: { ...leaf, id: dto.student_id, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new UnprocessableEntityException({
        code: 'WAITLIST_STUDENT_NOT_FOUND',
        message: 'The learner is not defined in this school',
      });
    }
    const clash = await tx.tertiary_waitlist_positions.findFirst({
      where: {
        ...leaf,
        offering_id: dto.offering_id,
        OR: [{ student_id: dto.student_id }, { rank: dto.rank }],
      },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException({
        code: 'WAITLIST_POSITION_CONFLICT',
        message: 'The rank or learner is already on this waitlist; re-read it',
      });
    }
    const row = await tx.tertiary_waitlist_positions.create({
      data: {
        ...leaf,
        offering_id: dto.offering_id,
        student_id: dto.student_id,
        rank: dto.rank,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: context.tenantId,
        user_id: context.userId,
        action: 'tertiary.waitlist.position_created',
        resource_type: 'tertiary_waitlist_position',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: { offering_id: dto.offering_id, rank: dto.rank },
        status: 'success',
      },
    });
    return this.resultOf(row, 'joined');
  }

  private resultOf(
    row: { offering_id: string; student_id: string; rank: number },
    status: 'joined' | 'replayed',
  ): WaitlistJoinResult {
    return {
      status,
      offering_id: row.offering_id,
      student_id: row.student_id,
      rank: row.rank,
    };
  }
}
