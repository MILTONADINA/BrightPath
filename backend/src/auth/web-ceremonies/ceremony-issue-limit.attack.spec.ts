import {
  IdentityCeremonyConfigError,
  parseIdentityCeremonyConfig,
} from '../../identity/identity-ceremony.config';
import {
  mockPrismaTransaction,
  prismaSqlDouble,
} from '../../common/testing/prisma-sql.spec-helper';
import { CeremonyLinkStore } from './ceremony-link.store';
import {
  WebCeremonyConfigError,
  loadWebCeremonyLimits,
} from './ceremony-limits.config';
import { stubDelegateMethod } from '../../common/testing/stub-delegate-method.spec-helper';

const ENV: Readonly<Record<string, string>> = {
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

// SEC-083: count ceilings are not the generic 30-day duration sanity bound.
describe('SEC-083 web-ceremony configuration attack', () => {
  it.each(['4', '101', '2592000', '2592001', '9999999999'])(
    'refuses issue limit %s at boot rather than clamping it',
    (raw) => {
      const env = { ...ENV, BFF_CEREMONY_ISSUE_LIMIT: raw };
      expect(() => loadWebCeremonyLimits(env)).toThrow(
        new WebCeremonyConfigError('BFF_CEREMONY_ISSUE_LIMIT'),
      );
      expect(() => parseIdentityCeremonyConfig(env)).toThrow(
        new IdentityCeremonyConfigError('ceremonyIssueLimit'),
      );
    },
  );

  it('refuses an excessive issue limit even with another setting absent', () => {
    expect(() =>
      loadWebCeremonyLimits({
        ...ENV,
        BFF_CEREMONY_ISSUE_LIMIT: '4',
        BFF_VERIFICATION_LIMIT: undefined,
      }),
    ).toThrow(new WebCeremonyConfigError('BFF_CEREMONY_ISSUE_LIMIT'));
  });

  it.each([1, 2, 3])(
    'accepts issue limit %i unchanged, including the approved ceiling of 3',
    (issueLimit) => {
      const env = { ...ENV, BFF_CEREMONY_ISSUE_LIMIT: String(issueLimit) };
      expect(loadWebCeremonyLimits(env)?.issueLimit).toBe(issueLimit);
      expect(parseIdentityCeremonyConfig(env).ceremonyIssueLimit).toBe(
        issueLimit,
      );
    },
  );

  it.each([
    ['BFF_RECOVERY_LINK_SECONDS', 1800],
    ['BFF_INVITATION_EXPIRY_SECONDS', 2592000],
    ['BFF_SETUP_LINK_SECONDS', 259200],
    ['BFF_CEREMONY_ISSUE_LIMIT', 3],
    ['BFF_CEREMONY_ISSUE_WINDOW_SECONDS', 2592000],
    ['BFF_CEREMONY_CLAIM_ATTEMPTS', 3],
    ['BFF_VERIFICATION_LIMIT', 5],
    ['BFF_VERIFICATION_WINDOW_SECONDS', 2592000],
  ])('sweep: %s refuses ceiling+1 and absurd values', (name, maximum) => {
    for (const raw of [String(Number(maximum) + 1), '9999999999']) {
      const env = { ...ENV, [name]: raw };
      expect(() => loadWebCeremonyLimits(env)).toThrow(
        new WebCeremonyConfigError(String(name)),
      );
      if (name !== 'BFF_RECOVERY_LINK_SECONDS') {
        expect(() => parseIdentityCeremonyConfig(env)).toThrow(
          `Ceremony configuration ${name} is invalid`,
        );
      }
    }
  });
});

// Exercise the production query with every accepted integer, not a copied
// calculation. Existing store tests also preserve oldest-first retirement and
// convergence of legacy overfull accounts.
describe('SEC-083 bounded live-link read', () => {
  it.each([1, 2, 3])(
    'reads at most 102 ids for accepted issue limit %i in both link purposes',
    async (issueLimit) => {
      const limits = loadWebCeremonyLimits({
        ...ENV,
        BFF_CEREMONY_ISSUE_LIMIT: String(issueLimit),
      });
      expect(limits).not.toBeNull();
      const db = prismaSqlDouble();
      mockPrismaTransaction(db, async (work) => work(db));
      jest.spyOn(db.bff_ceremony_links, 'count').mockResolvedValue(0);
      const findMany = stubDelegateMethod(
        db.bff_ceremony_links,
        'findMany',
      ).mockResolvedValue([]);
      const create = jest
        .spyOn(db.bff_ceremony_links, 'create')
        .mockRejectedValue(new Error('stop after observing the read'));
      const store = new CeremonyLinkStore(db, limits);
      const ceremonies = ['PASSWORD_RECOVERY', 'ACCOUNT_SETUP'] as const;
      for (const ceremony of ceremonies) {
        await expect(
          store.issue('user-1', ceremony, 'https://portal.example.test', 0),
        ).rejects.toMatchObject({ code: 'AUTH.CEREMONY.UNAVAILABLE' });
      }
      expect(create).toHaveBeenCalledTimes(2);
      expect(findMany).toHaveBeenCalledTimes(2);
      for (const [query] of findMany.mock.calls) {
        expect(query?.take).toBe(issueLimit - 1 + 100);
        expect(query?.take).toBeLessThanOrEqual(102);
        expect(query?.orderBy).toEqual({ created_at: 'asc' });
      }
    },
  );
});
