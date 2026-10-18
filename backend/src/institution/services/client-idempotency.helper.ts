/**
 * Collapse retries by a client-generated primary key without a read/create gap.
 * The primary-key constraint chooses one winner; only that exact tenant row is
 * returned to a losing retry, so a cross-tenant UUID collision is never leaked.
 */
export async function createOrReturnByClientId<Row>(
  create: () => Promise<Row>,
  findWinner: () => Promise<Row | null>,
): Promise<Row> {
  try {
    return await create();
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    const winner = await findWinner();
    if (!winner) throw error;
    return winner;
  }
}
