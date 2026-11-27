import { createHash } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { RecognitionAudienceScope } from './recognition-audience.service';

/**
 * FR-011 audience paging cursor. The cursor is opaque base64url JSON naming the
 * last award returned. It is bound to the caller's tenant, school and learner:
 * a digest of those three values is embedded, and a cursor minted under any
 * other scope is refused with a coded 400 before any query runs. The store
 * still predicates tenant and school on every read, so the binding is a
 * defence against replaying a cursor across scopes, not the only check.
 */
interface AudienceCursorPayload {
  v: 1;
  b: string;
  a: string;
}

const INVALID_CURSOR = { code: 'RECOGNITION.CURSOR.INVALID' };

function scopeBinding(
  scope: RecognitionAudienceScope,
  studentId: string,
): string {
  return createHash('sha256')
    .update(JSON.stringify([scope.tenantId, scope.organizationId, studentId]))
    .digest('base64url');
}

export function encodeAudienceCursor(
  scope: RecognitionAudienceScope,
  studentId: string,
  awardId: string,
): string {
  const payload: AudienceCursorPayload = {
    v: 1,
    b: scopeBinding(scope, studentId),
    a: awardId,
  };
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

/** Returns the award id to resume after, or null when no cursor was supplied. */
export function decodeAudienceCursor(
  after: string | undefined,
  scope: RecognitionAudienceScope,
  studentId: string,
): string | null {
  if (!after) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(after, 'base64url').toString('utf8'));
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
  // A JSON null or scalar is not a cursor: read it as an empty payload (400).
  const parsed: Partial<AudienceCursorPayload> =
    typeof decoded === 'object' && decoded !== null ? decoded : {};
  if (
    parsed.v !== 1 ||
    typeof parsed.a !== 'string' ||
    parsed.a.length === 0 ||
    parsed.b !== scopeBinding(scope, studentId)
  ) {
    throw new BadRequestException(INVALID_CURSOR);
  }
  return parsed.a;
}
