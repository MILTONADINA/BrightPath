import type { Request } from 'express';

/** The provider session of the verified request, for the second-factor re-read. */
export const requestSessionId = (req: Request): string | null =>
  (req as { user?: { sessionId?: string | null } }).user?.sessionId ?? null;
