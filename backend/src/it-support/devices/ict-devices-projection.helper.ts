import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { scalarText } from '../../common/scalar-text.helper';

/**
 * Response allowlists (SC-005, OWASP API3). Only these columns are ever
 * selected, so a credential, serial, MAC/IP address, OS image, note or any
 * other private device content cannot reach a response even if a later
 * migration adds such a column.
 */
export const ICT_DEVICE_SELECT = {
  id: true,
  organization_id: true,
  asset_tag: true,
  type: true,
  status: true,
  current_custodian_id: true,
  location: true,
  version: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.ict_devicesSelect;

export const ICT_CUSTODY_EVENT_SELECT = {
  id: true,
  device_id: true,
  sequence_no: true,
  from_custodian_id: true,
  to_custodian_id: true,
  effective_at: true,
  reason: true,
  actor_id: true,
} satisfies Prisma.ict_device_custody_eventsSelect;

export type IctDeviceRow = Prisma.ict_devicesGetPayload<{
  select: typeof ICT_DEVICE_SELECT;
}>;
export type IctCustodyEventRow = Prisma.ict_device_custody_eventsGetPayload<{
  select: typeof ICT_CUSTODY_EVENT_SELECT;
}>;

export function toIctDeviceView(row: IctDeviceRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    asset_tag: row.asset_tag,
    type: row.type,
    status: row.status,
    current_custodian_id: row.current_custodian_id ?? null,
    location: row.location ?? null,
    version: row.version,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export function toIctCustodyEventView(row: IctCustodyEventRow) {
  return {
    id: row.id,
    device_id: row.device_id,
    sequence_no: row.sequence_no,
    from_custodian_id: row.from_custodian_id ?? null,
    to_custodian_id: row.to_custodian_id ?? null,
    effective_at: row.effective_at.toISOString(),
    reason: row.reason,
    actor_id: row.actor_id ?? null,
  };
}

/** Canonical (key-sorted) JSON, so a replay compares meaning, not key order. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = canonical(v);
    }
    return out;
  }
  return value;
}

/** Semantic digest bound to operation + actor + request meaning (FR-003). */
export function ictSemanticDigest(
  operationId: string,
  actorId: string,
  semantic: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical({ operationId, actorId, semantic })))
    .digest('hex');
}

/** Keyset cursor over custody sequence numbers (ordered, append-only history). */
export function encodeSequenceCursor(sequenceNo: number): string {
  return Buffer.from(JSON.stringify({ v: 1, seq: sequenceNo })).toString(
    'base64url',
  );
}

export function decodeSequenceCursor(after?: string): number {
  if (!after) return 0;
  if (after.length > 256)
    throw new BadRequestException('Invalid pagination cursor');
  try {
    const parsed = JSON.parse(
      Buffer.from(after, 'base64url').toString('utf8'),
    ) as {
      v?: unknown;
      seq?: unknown;
    };
    if (
      parsed.v === 1 &&
      Number.isSafeInteger(parsed.seq) &&
      (parsed.seq as number) >= 1
    ) {
      return parsed.seq as number;
    }
  } catch {
    // fall through to the uniform cursor error
  }
  throw new BadRequestException('Invalid pagination cursor');
}

export function isUniqueViolationOn(error: unknown, column: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code !== 'P2002') return false;
  const target = (error.meta as { target?: unknown } | undefined)?.target;
  const text = Array.isArray(target) ? target.join(',') : scalarText(target);
  return text.includes(column);
}
