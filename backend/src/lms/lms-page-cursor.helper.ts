import { BadRequestException } from '@nestjs/common';

export const LMS_PAGE_DEFAULT = 25;
export const LMS_PAGE_MAX = 100;

/** Keyset page size: default 25, at most 100. */
export function lmsPageLimit(limit?: number): number {
  return Math.min(
    Math.max(1, Math.trunc(limit ?? LMS_PAGE_DEFAULT)),
    LMS_PAGE_MAX,
  );
}

/** An opaque cursor bound to one tenant so it cannot be replayed across tenants. */
export function encodeLmsCursor(
  tenantId: string,
  key: string | number,
): string {
  return Buffer.from(JSON.stringify({ v: 1, t: tenantId, k: key })).toString(
    'base64url',
  );
}

export function decodeLmsCursor(
  tenantId: string,
  cursor: string | undefined,
): string | number | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { v?: unknown; t?: unknown; k?: unknown };
    if (
      parsed.v !== 1 ||
      parsed.t !== tenantId ||
      (typeof parsed.k !== 'string' && typeof parsed.k !== 'number')
    ) {
      throw new Error('cursor');
    }
    return parsed.k;
  } catch {
    throw new BadRequestException('Invalid pagination cursor');
  }
}
