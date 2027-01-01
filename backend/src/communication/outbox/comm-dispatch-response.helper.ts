import { createHash } from 'node:crypto';

import type { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import { type CommCapabilityGrantSource } from './comm-capability-grants';

import { type DispatchAudience } from './comm-dispatch-audience.helper';
import type {
  CommDispatchDto,
  CommDispatchResponseDto,
} from '../dto/comm-dispatch.dto';

/** Refusal labels of the conversation dispatch (FR-023). */
export const DISPATCH_INTENT_REUSED = 'COMM_DISPATCH_INTENT_REUSED';
export const DISPATCH_BODY_EMPTY = 'COMM_DISPATCH_BODY_EMPTY';
export const DISPATCH_BODY_TOO_LONG = 'COMM_DISPATCH_BODY_TOO_LONG';
export const DISPATCH_MIXED_SCHOOLS = 'COMM_DISPATCH_MIXED_SCHOOLS';

export const DISPATCH_CONTENT_CHANGED = 'COMM_DISPATCH_CONTENT_CHANGED';

export interface DispatchAcceptArgs {
  tenantId: string;
  actorId: string;
  /** The provider session whose second factor is read again after the locks. */
  sessionId: string | null;
  authority: CommDispatchLiveAuthority;
  dto: CommDispatchDto;
  grants: CommCapabilityGrantSource;
  now: Date;
}

/** Digest of the semantic request: a replayed intent must match it exactly. */
export function dispatchDigest(
  organizationId: string,
  dto: CommDispatchDto,
  body: string,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        organization_id: organizationId,
        body,
        message_ref: dto.message_ref,
        audience_ref: dto.audience_ref,
        channels: [...new Set(dto.channels)].sort(),
      }),
    )
    .digest('hex');
}

export function respond(
  messageId: string,
  dto: CommDispatchDto,
  replayed: boolean,
  audience: DispatchAudience,
  operationRefs: string[],
): CommDispatchResponseDto {
  return {
    message_id: messageId,
    intent_id: dto.intent_id,
    replayed,
    audience,
    operation_refs: operationRefs,
  };
}
