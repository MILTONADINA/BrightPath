import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from './outbox/comm-capability-grants';
import {
  admitCommWrite,
  NO_PARTICIPANT_SCHOOL,
  requireCommParticipant,
  type CommParticipant,
} from './comm-participant.helper';
import {
  BlockUserDto,
  LiftUserBlockDto,
  UserBlockResponseDto,
} from './dto/user-block.dto';
import {
  auditUserBlock,
  blockDigest,
  refuseConcurrentBlock,
} from './user-block-rules.helper';
import { liftUserBlockWithIntent } from './user-block-lift.helper';

interface UserBlockRow {
  id: string;
  blocker_id: string;
  blockee_id: string;
  state: string;
  version: number;
  updated_at: Date;
}

function toResponse(row: UserBlockRow): UserBlockResponseDto {
  return {
    id: row.id,
    blocker_id: row.blocker_id,
    blockee_id: row.blockee_id,
    state: row.state,
    version: row.version,
    updated_at: row.updated_at,
  };
}

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001, BP-COMMS-BLOCK-AC-001). A caller
 * blocks or lifts a block on another user inside its own tenant. Every query is
 * predicated on tenant, and lifts are predicated on the caller being the blocker.
 * Each change writes its audit row in the same transaction.
 */
@Injectable()
export class UserBlockService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async block(
    tenantId: string,
    actorId: string,
    dto: BlockUserDto,
    caller: CommParticipant = NO_PARTICIPANT_SCHOOL,
  ): Promise<UserBlockResponseDto> {
    // FR-024.e: being able to message is asked first; the ownership and
    // relationship checks below still apply.
    await requireCommParticipant(this.grants, tenantId, actorId, caller);
    if (dto.blockee_id === actorId) {
      throw new BadRequestException('USER_BLOCK_SELF_REFUSED');
    }
    const target = await this.prisma.profiles.findFirst({
      where: { id: dto.blockee_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('USER_BLOCK_TARGET_UNAVAILABLE');

    const digest = blockDigest(dto.blockee_id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await admitCommWrite(tx, this.grants, tenantId, actorId, caller);
        const replay = await tx.comm_user_blocks.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          // An intent id is bound to its caller and body; another caller's reuse
          // is refused without revealing the stored block.
          if (
            replay.blocker_id !== actorId ||
            replay.request_digest !== digest
          ) {
            throw new ConflictException('USER_BLOCK_INTENT_REUSED');
          }
          return toResponse(replay);
        }
        const active = await tx.comm_user_blocks.findFirst({
          where: {
            tenant_id: tenantId,
            blocker_id: actorId,
            blockee_id: dto.blockee_id,
            state: 'active',
          },
        });
        if (active) return toResponse(active);

        const row = await tx.comm_user_blocks.create({
          data: {
            tenant_id: tenantId,
            blocker_id: actorId,
            blockee_id: dto.blockee_id,
            state: 'active',
            version: 1,
            intent_id: dto.intent_id,
            request_digest: digest,
            actor_id: actorId,
          },
        });
        await auditUserBlock(tx, {
          tenantId,
          actorId,
          action: 'CREATE',
          resourceId: row.id,
          changes: { state: 'active', version: 1 },
        });
        return toResponse(row);
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      refuseConcurrentBlock(err);
    }
  }

  /** Lift the caller's own block. Compare-and-set on version, idempotent by intent_id. */
  async lift(
    tenantId: string,
    actorId: string,
    id: string,
    dto: LiftUserBlockDto,
    caller: CommParticipant = NO_PARTICIPANT_SCHOOL,
  ): Promise<UserBlockResponseDto> {
    // FR-024.e: being able to message is asked first; the ownership and
    // relationship checks below still apply.
    await requireCommParticipant(this.grants, tenantId, actorId, caller);
    const row = await this.prisma.comm_user_blocks.findFirst({
      where: { id, tenant_id: tenantId, blocker_id: actorId },
    });
    if (!row) throw new NotFoundException('USER_BLOCK_NOT_FOUND');
    // FR-026: one intent per lift; a repeat replays the first result.
    const lifted = await liftUserBlockWithIntent(this.prisma, {
      tenantId,
      actorId,
      id,
      state: row.state,
      dto,
      admit: (tx) => admitCommWrite(tx, this.grants, tenantId, actorId, caller),
    });
    return toResponse(lifted);
  }
}
