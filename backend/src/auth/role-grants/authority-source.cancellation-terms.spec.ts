/**
 * Feature 36 FR-018b: drafting and publishing terms are operator writes, so
 * either one may be the first operator write under a new signed roster.
 */
import { AuthoritySourceResolver } from './authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from './authority-source.spec-helper';
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const PERSON = 'op-1';

describe('cancellation terms duties under a new roster', () => {
  it.each(['saas.cancellation_terms.draft', 'saas.cancellation_terms.publish'])(
    'admits %s as the first operator write',
    async (capability) => {
      const from = new Date(Date.now() - 60_000);
      const to = new Date(Date.now() + 60_000);
      const tables = operatorGrantTables(() => [PERSON]);
      Object.assign(tables.profiles, {
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      });
      const resolver = new AuthoritySourceResolver(
        tables as object as PrismaService,
        undefined,
        undefined,
        undefined,
        rosterFixture({
          personId: PERSON,
          capabilities: [capability],
          issuedAt: from,
          expiresAt: to,
          entry: {
            effective_from: from.toISOString(),
            expires_at: to.toISOString(),
          },
        }),
        memoryRosterMark(),
      );
      await expect(
        resolver.decide({ capability, personId: PERSON, drafterId: 'op-2' }),
      ).resolves.toMatchObject({ granted: true });
    },
  );
});
