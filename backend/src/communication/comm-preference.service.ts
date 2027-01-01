import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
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
import type {
  CommPreferenceListResponseDto,
  CommPreferenceResponseDto,
  CommPreferenceSetDto,
} from './dto/comm-preference.dto';
import {
  PREFERENCE_INTENT_REUSED,
  PREFERENCE_NOT_OWN,
  PREFERENCE_VERSION_CONFLICT,
  preferenceDigest,
  resolveEffectiveAt,
  toPreferenceResponse,
} from './comm-preference-rules.helper';

/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001). A person sets one channel and
 * purpose preference, withdraws consent or re-subscribes. Each change is a new
 * append-only version written with its audit row in one transaction; nothing is erased.
 * Authority is identity: only the guardian's own linked user may write or read the
 * person's preferences; any other caller gets the same refusal. FR-024: a write also
 * also needs the caller able to message at the acting school (FR-024.e).
 */
@Injectable()
export class CommPreferenceService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  private async assertOwnPerson(
    tenantId: string,
    actorId: string,
    personRef: string,
  ): Promise<void> {
    const guardian = await this.prisma.guardians.findFirst({
      where: { id: personRef, tenant_id: tenantId },
      select: { user_id: true },
    });
    if (!guardian || guardian.user_id !== actorId) {
      throw new ForbiddenException(PREFERENCE_NOT_OWN);
    }
  }

  async set(
    tenantId: string,
    actorId: string,
    dto: CommPreferenceSetDto,
    caller: CommParticipant = NO_PARTICIPANT_SCHOOL,
  ): Promise<CommPreferenceResponseDto> {
    // FR-024.e: being able to message is asked first; the ownership and
    // relationship checks below still apply.
    await requireCommParticipant(this.grants, tenantId, actorId, caller);
    await this.assertOwnPerson(tenantId, actorId, dto.person_ref);
    const now = new Date();
    const effectiveAt = resolveEffectiveAt(dto.effective_at, now);
    const digest = preferenceDigest(dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await admitCommWrite(tx, this.grants, tenantId, actorId, caller);
        const replay = await tx.comm_preferences.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (replay.request_digest !== digest) {
            throw new ConflictException(PREFERENCE_INTENT_REUSED);
          }
          return toPreferenceResponse(replay);
        }
        const latest = await tx.comm_preferences.findFirst({
          where: {
            tenant_id: tenantId,
            person_ref: dto.person_ref,
            purpose: dto.purpose,
            channel: dto.channel,
          },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = await tx.comm_preferences.create({
          data: {
            tenant_id: tenantId,
            person_ref: dto.person_ref,
            purpose: dto.purpose,
            channel: dto.channel,
            state: dto.state,
            basis: 'consent',
            effective_at: effectiveAt,
            version: (latest?.version ?? 0) + 1,
            intent_id: dto.intent_id,
            request_digest: digest,
            actor_id: actorId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'CREATE',
            resource_type: 'comm_preference',
            resource_id: row.id,
            changes: {
              purpose: row.purpose,
              channel: row.channel,
              state: row.state,
              version: row.version,
              effective_at: effectiveAt.toISOString(),
            },
            status: 'success',
          },
        });
        return toPreferenceResponse(row);
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException(PREFERENCE_VERSION_CONFLICT);
      }
      throw err;
    }
  }

  /** The person's current preference per purpose and channel (latest version each). */
  async current(
    tenantId: string,
    actorId: string,
    personRef: string,
  ): Promise<CommPreferenceListResponseDto> {
    await this.assertOwnPerson(tenantId, actorId, personRef);
    const rows = await this.prisma.comm_preferences.findMany({
      where: { tenant_id: tenantId, person_ref: personRef },
      orderBy: { version: 'desc' },
      take: 100,
    });
    const latest = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const key = `${row.purpose}:${row.channel}`;
      if (!latest.has(key)) latest.set(key, row);
    }
    return { items: [...latest.values()].map(toPreferenceResponse) };
  }
}
