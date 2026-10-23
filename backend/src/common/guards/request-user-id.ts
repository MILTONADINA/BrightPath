import { UnauthorizedException } from '@nestjs/common';

/**
 * The authenticated principal's id. A missing identity is a 401, never an empty
 * string handed to a query (which would surface as a 500 or, worse, match a row
 * with an empty user id).
 */
export function requireRequestUserId(req: {
  user?: { sub?: string } | null;
}): string {
  const sub = req.user?.sub;
  if (!sub) throw new UnauthorizedException('Authentication required');
  return sub;
}
