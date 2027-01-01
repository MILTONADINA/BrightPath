import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';
import type { ActingContext } from './institution-rules-draft-act.helper';

export type DraftRequest = InstitutionRulesRequest & {
  user?: { sessionId?: string | null };
};

/** An effectful act: granted school, key header and this session's id. */
export function actingContextOf(
  req: DraftRequest,
  organizationId: string,
): ActingContext {
  requireIdempotencyKey(req);
  return {
    ...rulesContextOf(req, organizationId),
    sessionId: req.user?.sessionId ?? null,
  };
}
