import { BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CommPreferenceResponseDto,
  CommPreferenceSetDto,
} from './dto/comm-preference.dto';

/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001). Rules shared by the preference
 * service and the outbox worker's recheck. A preference is an append-only version; the
 * current one is the highest version whose effective time has passed.
 */

export const PREFERENCE_NOT_OWN = 'COMM_PREFERENCE_NOT_OWN';
export const PREFERENCE_INTENT_REUSED = 'COMM_PREFERENCE_INTENT_REUSED';
export const PREFERENCE_VERSION_CONFLICT = 'COMM_PREFERENCE_VERSION_CONFLICT';
export const PREFERENCE_EFFECTIVE_PAST = 'COMM_PREFERENCE_EFFECTIVE_IN_PAST';
/** Clock skew tolerated between the client's "now" and the server's. */
export const PREFERENCE_SKEW_MS = 5 * 60_000;

export function preferenceDigest(dto: CommPreferenceSetDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.person_ref,
        dto.purpose,
        dto.channel,
        dto.state,
        dto.effective_at ?? null,
      ]),
    )
    .digest('hex');
}

/** The effective instant: now by default; an instant in the past is refused. */
export function resolveEffectiveAt(
  requested: string | undefined,
  now: Date,
): Date {
  if (!requested) return now;
  const at = new Date(requested);
  if (at.getTime() < now.getTime() - PREFERENCE_SKEW_MS) {
    throw new BadRequestException(PREFERENCE_EFFECTIVE_PAST);
  }
  return at < now ? now : at;
}

export interface PreferenceRow {
  id: string;
  person_ref: string;
  purpose: string;
  channel: string;
  state: string;
  effective_at: Date;
  version: number;
}

export function toPreferenceResponse(
  row: PreferenceRow,
): CommPreferenceResponseDto {
  return {
    id: row.id,
    person_ref: row.person_ref,
    purpose: row.purpose,
    channel: row.channel,
    state: row.state,
    effective_at: row.effective_at,
    version: row.version,
  };
}

/**
 * The current preference for one person, purpose and channel at `at`: the highest
 * version already effective. Null when the person never set one (no opt-out applies).
 */
export async function findCurrentPreference(
  prisma: Pick<PrismaService, 'comm_preferences'>,
  tenantId: string,
  personRef: string,
  purpose: string,
  channel: string,
  at: Date,
): Promise<{ state: string; version: number } | null> {
  return prisma.comm_preferences.findFirst({
    where: {
      tenant_id: tenantId,
      person_ref: personRef,
      purpose,
      channel,
      effective_at: { lte: at },
    },
    orderBy: { version: 'desc' },
    select: { state: true, version: true },
  });
}
