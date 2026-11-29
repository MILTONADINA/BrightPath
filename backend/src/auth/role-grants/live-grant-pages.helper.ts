/**
 * Capped grant reads whose cap counts LIVE rows (INV-TRUTH-004).
 *
 * A grant read is capped and ordered by id. Revocation facts (and profile
 * liveness) live in other tables, and `access_grants` carries no Prisma
 * relation to them, so they are applied to each page after it is read. If the
 * cap were applied before that filter, revoked rows would occupy it and hide
 * live grants that sort after them. This reads keyset pages (`id > last`)
 * until the live rows reach the cap, the table is exhausted, or the page
 * budget is spent. `complete` is true only when the table was exhausted below
 * the cap, so a caller never decides a set ("no live operator", "holds no
 * administrator grant") from a partial read.
 */
export const LIVE_GRANT_PAGE_BUDGET = 5;

export interface LivePageRead<T> {
  rows: T[];
  complete: boolean;
}

export async function readLiveGrantPages<T extends { id: string }>(input: {
  cap: number;
  readPage: (afterId: string | null) => Promise<T[]>;
  keepLive: (page: T[]) => Promise<T[]>;
}): Promise<LivePageRead<T>> {
  const rows: T[] = [];
  let afterId: string | null = null;
  for (let page = 0; page < LIVE_GRANT_PAGE_BUDGET; page += 1) {
    const batch = await input.readPage(afterId);
    rows.push(...(await input.keepLive(batch)));
    if (rows.length >= input.cap) {
      return { rows: rows.slice(0, input.cap), complete: false };
    }
    if (batch.length < input.cap) return { rows, complete: true };
    afterId = batch[batch.length - 1].id;
  }
  return { rows, complete: false };
}

/** `{ id: { gt } }` after the first page; spread into a grant `where`. */
export function afterId(id: string | null): { id?: { gt: string } } {
  return id ? { id: { gt: id } } : {};
}
