import { createHash } from 'crypto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CreateEvidenceHoldDto,
  EVIDENCE_HOLD_KINDS,
  EVIDENCE_HOLD_PURPOSES,
  EvidenceHoldResponseDto,
} from './dto/evidence-hold.dto';

export const EVIDENCE_HOLD_EXPIRY_INVALID = 'EVIDENCE_HOLD_EXPIRY_INVALID';

/**
 * Explicit expiry: a legal hold has no hold_until; a time-limited hold must name a
 * future instant. Returns the refusal code, or null when the expiry is stated.
 */
export function evidenceHoldExpiryError(
  dto: CreateEvidenceHoldDto,
  now: Date,
): string | null {
  if (dto.hold_kind === 'legal_hold') {
    return dto.hold_until ? EVIDENCE_HOLD_EXPIRY_INVALID : null;
  }
  if (!dto.hold_until) return EVIDENCE_HOLD_EXPIRY_INVALID;
  return new Date(dto.hold_until) > now ? null : EVIDENCE_HOLD_EXPIRY_INVALID;
}

/** Binds an intent id to its exact request, so a replay with other content is refused. */
export function evidenceHoldDigest(dto: CreateEvidenceHoldDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.conversation_id,
        dto.message_id,
        dto.purpose,
        dto.hold_kind,
        dto.hold_until ?? null,
      ]),
    )
    .digest('hex');
}

export function evidenceContentDigest(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

export interface EvidenceHoldRow {
  id: string;
  message_id: string;
  purpose: string;
  hold_kind: string;
  hold_until: Date | null;
  created_at: Date;
}

export function toEvidenceHoldResponse(
  row: EvidenceHoldRow,
): EvidenceHoldResponseDto {
  return {
    id: row.id,
    message_id: row.message_id,
    purpose: row.purpose,
    hold_kind: row.hold_kind,
    hold_until: row.hold_until,
    created_at: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001): separately authorized
// evidence read and explicit expiry treatment.
// ---------------------------------------------------------------------------

/** The capability that alone admits a read of held evidence (deny-by-default). */
export const EVIDENCE_READ_CAPABILITY = 'communication.evidence.read' as const;

/** Upper bound of holds one expiry run records (each in its own transaction). */
export const EVIDENCE_EXPIRY_BATCH_LIMIT = 100;

export class EvidenceSnapshotResponseDto {
  @ApiProperty({ format: 'uuid' })
  hold_id!: string;

  @ApiProperty({ enum: EVIDENCE_HOLD_PURPOSES })
  purpose!: string;

  @ApiProperty({ enum: EVIDENCE_HOLD_KINDS })
  hold_kind!: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  hold_until!: Date | null;

  @ApiProperty({ format: 'uuid' })
  conversation_id!: string;

  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty({ format: 'uuid' })
  sender_id!: string;

  @ApiProperty({
    description: 'The message content as held when the hold was placed',
  })
  content!: string;

  @ApiProperty({ description: 'SHA-256 hex digest of the held content' })
  content_digest!: string;

  @ApiProperty({ format: 'date-time' })
  captured_at!: Date;
}

export class EvidenceExpiryRunResultDto {
  @ApiProperty({
    description: 'Holds past hold_until recorded as expired by this run',
  })
  expired!: number;

  @ApiProperty({ description: 'Due holds another run had already recorded' })
  already_expired!: number;
}

/**
 * A hold is expired when it is time-limited and its hold_until has passed, or an
 * expiry record exists for it. A legal hold has no hold_until and never expires by
 * time: its release is a separate, not yet specified act (open question).
 */
export function isEvidenceHoldExpired(
  hold: { hold_kind: string; hold_until: Date | null },
  expiryRecorded: boolean,
  now: Date,
): boolean {
  if (expiryRecorded) return true;
  return (
    hold.hold_kind === 'time_limited' &&
    hold.hold_until !== null &&
    hold.hold_until <= now
  );
}

type EvidenceReadClient = Pick<
  Prisma.TransactionClient,
  | 'comm_evidence_holds'
  | 'comm_evidence_snapshots'
  | 'comm_evidence_hold_expiries'
  | 'audit_logs'
>;

/**
 * Reads the held snapshot of one hold in the caller's tenant and writes the READ
 * audit row in the same transaction. The caller has already passed the
 * communication.evidence.read capability. An expired hold is refused (its
 * safeguarding or dispute purpose has ended); the snapshot itself is never deleted.
 */
export async function readHeldEvidenceTx(
  tx: EvidenceReadClient,
  args: { tenantId: string; actorId: string; holdId: string; now: Date },
): Promise<EvidenceSnapshotResponseDto> {
  const { tenantId, actorId, holdId, now } = args;
  const hold = await tx.comm_evidence_holds.findFirst({
    where: { id: holdId, tenant_id: tenantId },
    select: { id: true, purpose: true, hold_kind: true, hold_until: true },
  });
  if (!hold) {
    throw new DomainException(
      ErrorCode.COMM_EVIDENCE_HOLD_NOT_FOUND,
      'Evidence hold not found',
    );
  }
  const expiry = await tx.comm_evidence_hold_expiries.findFirst({
    where: { hold_id: hold.id, tenant_id: tenantId },
    select: { id: true },
  });
  if (isEvidenceHoldExpired(hold, expiry !== null, now)) {
    throw new DomainException(
      ErrorCode.COMM_EVIDENCE_HOLD_EXPIRED,
      'This evidence hold has expired',
    );
  }
  const snapshot = await tx.comm_evidence_snapshots.findFirst({
    where: { hold_id: hold.id, tenant_id: tenantId },
  });
  if (!snapshot) {
    throw new DomainException(
      ErrorCode.COMM_EVIDENCE_HOLD_NOT_FOUND,
      'Evidence hold not found',
    );
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'READ',
      resource_type: 'communication_evidence_snapshot',
      resource_id: hold.id,
      // Never the content: the audit names the hold and purpose only.
      changes: { hold_id: hold.id, purpose: hold.purpose },
      status: 'success',
    },
  });
  return {
    hold_id: hold.id,
    purpose: hold.purpose,
    hold_kind: hold.hold_kind,
    hold_until: hold.hold_until,
    conversation_id: snapshot.conversation_id,
    message_id: snapshot.message_id,
    sender_id: snapshot.sender_id,
    content: snapshot.content,
    content_digest: snapshot.content_digest,
    captured_at: snapshot.captured_at,
  };
}

interface DueHoldRow {
  id: string;
  tenant_id: string;
  hold_until: Date;
}

/**
 * Explicit expiry treatment (cron). Finds time-limited holds whose hold_until has
 * passed and that carry no expiry record, oldest first and bounded, and appends one
 * comm_evidence_hold_expiries row plus its audit row per hold in one transaction.
 * Holds and snapshots are append-only: nothing is updated or deleted, so the held
 * evidence survives expiry. This is a cross-tenant control-plane sweep; every write
 * carries the tenant of the hold row it records. A concurrent run that recorded the
 * same hold first (unique hold_id) is counted, not retried.
 */
export async function expireDueEvidenceHolds(
  prisma: Pick<PrismaService, '$queryRaw' | '$transaction'>,
  now: Date,
  limit = EVIDENCE_EXPIRY_BATCH_LIMIT,
): Promise<EvidenceExpiryRunResultDto> {
  const due = await prisma.$queryRaw<DueHoldRow[]>(
    Prisma.sql`SELECT h.id, h.tenant_id, h.hold_until
      FROM public.comm_evidence_holds h
      WHERE h.hold_kind = 'time_limited'
        AND h.hold_until IS NOT NULL
        AND h.hold_until <= ${now}
        AND NOT EXISTS (
          SELECT 1 FROM public.comm_evidence_hold_expiries e
          WHERE e.hold_id = h.id AND e.tenant_id = h.tenant_id
        )
      ORDER BY h.hold_until ASC, h.id ASC
      LIMIT ${limit}`,
  );
  const result: EvidenceExpiryRunResultDto = { expired: 0, already_expired: 0 };
  for (const hold of due) {
    try {
      await prisma.$transaction(async (tx) => {
        const row = await tx.comm_evidence_hold_expiries.create({
          data: {
            tenant_id: hold.tenant_id,
            hold_id: hold.id,
            hold_until: hold.hold_until,
            expired_at: now,
            recorded_by: 'expiry_cron',
          },
          select: { id: true },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: hold.tenant_id,
            user_id: null,
            action: 'EXPIRE',
            resource_type: 'communication_evidence_hold',
            resource_id: hold.id,
            changes: {
              expiry_id: row.id,
              hold_until: hold.hold_until.toISOString(),
              snapshot_retained: true,
            },
            status: 'success',
          },
        });
      });
      result.expired += 1;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        result.already_expired += 1;
        continue;
      }
      throw err;
    }
  }
  return result;
}
