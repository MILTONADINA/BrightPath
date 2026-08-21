import {
  CreatedAtCursor,
  createdAtCursorArgs,
} from '../common/keyset-pagination.helper';

const GDPR_READ_PAGE_SIZE = 1000;

export interface GdprIdPageArgs {
  take: number;
  orderBy: { id: 'asc' };
  cursor?: { id: string };
  skip?: number;
}

/**
 * GDPR export and erasure are completeness operations, not list endpoints.
 * INV-TRUTH-004: a fixed `take` cannot be reported as the subject's complete
 * data, so follow deterministic primary-key pages until the database is
 * exhausted. Callers retain their tenant/subject WHERE on every page.
 */
export async function readCompleteGdprRows<T extends { id: string }>(
  findPage: (args: GdprIdPageArgs) => Promise<T[]>,
): Promise<T[]> {
  const complete: T[] = [];
  let cursor: CreatedAtCursor | null = null;

  while (true) {
    const page = await findPage({
      take: GDPR_READ_PAGE_SIZE,
      orderBy: { id: 'asc' },
      ...createdAtCursorArgs(cursor),
    });
    complete.push(...page);
    if (page.length < GDPR_READ_PAGE_SIZE) return complete;
    cursor = { id: page[page.length - 1].id };
  }
}
