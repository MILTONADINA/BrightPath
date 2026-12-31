/**
 * The product's own roster rule over a real database: a roster signed with a
 * throwaway key names the given operators; their live grant is read from the
 * database. Faked: the installed roster file and the recorded roster mark.
 */
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const HOUR = 3_600_000;

/** `people` is read at the first question, so seed the operators before it. */
export function rosteredGrants(
  prisma: () => PrismaService,
  people: () => readonly string[],
): RoleGrantTenancyLifecycleGrants {
  let installed: ReturnType<typeof rosterFixture> | undefined;
  const install = () => {
    const from = new Date(Date.now() - HOUR).toISOString();
    const to = new Date(Date.now() + HOUR).toISOString();
    return (installed ??= rosterFixture({
      issuedAt: new Date(from),
      expiresAt: new Date(to),
      rawEntries: people().map((person_id) => ({
        person_id,
        capabilities: [
          'saas.catalog.manage',
          'saas.catalog.approve',
          'saas.trial.start',
        ],
        effective_from: from,
        expires_at: to,
        revoked: false,
      })),
    }));
  };
  // The roster order as an earlier rostered write of the deployment left it:
  // a read never records it (feature 30 FR-056).
  const mark = memoryRosterMark();
  const db = new Proxy({} as PrismaService, {
    get: (_target, key) => Reflect.get(prisma(), key) as unknown,
  });
  return new RoleGrantTenancyLifecycleGrants(
    new RoleGrantResolver(db),
    new AuthoritySourceResolver(
      db,
      undefined,
      undefined,
      undefined,
      { current: () => Promise.resolve(install().current()) },
      {
        read: async (tx) => {
          const verified = verifyOperatorRoster(
            install().current(),
            new Date(),
          );
          if (verified) await mark.raise(verified, tx);
          return mark.read(tx);
        },
        raise: (verified, tx) => mark.raise(verified, tx),
      },
    ),
  );
}
