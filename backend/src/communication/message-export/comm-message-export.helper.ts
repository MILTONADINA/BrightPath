import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProvenNoEffectConflict } from '../../common/errors/proven-no-effect-conflict.exception';

export const digestOf = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const exportNotFound = () =>
  new NotFoundException('COMM_EXPORT_NOT_AVAILABLE');

export const exportConflict = (code: string, message: string) =>
  new ProvenNoEffectConflict(code, message);

/** A read-side refusal: nothing was written. */
export const exportUnavailable = () =>
  new ConflictException('COMM_EXPORT_NOT_READY');

export function exportView(
  row: Prisma.comm_message_exportsGetPayload<object>,
  actorId: string,
) {
  const bound = row.state === 'READY' || row.state === 'PARTIAL';
  const expired =
    bound && row.expires_at !== null && row.expires_at <= new Date();
  return {
    id: row.id,
    audience_ref: row.audience_ref,
    reason: row.reason,
    state: expired ? 'EXPIRED' : row.state,
    version: row.version,
    mine: row.requester_id === actorId,
    created_at: row.created_at,
    message_count: bound ? row.message_ids.length : null,
    expires_at: row.expires_at,
  };
}
