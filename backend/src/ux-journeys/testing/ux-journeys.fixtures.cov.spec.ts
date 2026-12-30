import { grantsFor, handoffPrisma } from './ux-journeys.fixtures';

describe('ux journey fixtures', () => {
  it('runs a transaction against the in-memory tables and answers a grant', async () => {
    const fake = handoffPrisma();
    await expect(
      fake.prisma.$transaction(async (tx) =>
        tx.support_handoffs.findMany({ where: {}, take: 1 }),
      ),
    ).resolves.toEqual([]);
    const grants = grantsFor('org-test-1');
    await expect(
      grants.grantedOrganizationId('t', 'u', 'support.handoff.create' as never),
    ).resolves.toBe('org-test-1');
  });
});
