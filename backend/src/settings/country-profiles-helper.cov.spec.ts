import { ErrorCode } from '../common/errors';
import {
  loadSelectedRuleSet,
  resolveCountryProfilePrincipal,
  sameContent,
  selectCountryProfile,
  updateLabelSet,
  upsertCatalogueVersion,
} from './country-profiles.helper';
import * as locale from './country-profiles-locale.helper';
import * as validator from '../common/country-profiles/profile-proposal.validator';

jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: (
    prisma: { tx: unknown },
    _k: string,
    _p: unknown[],
    fn: (tx: unknown) => unknown,
  ) => fn(prisma.tx),
}));
jest.mock('./country-profiles-locale.helper', () => ({
  ...jest.requireActual('./country-profiles-locale.helper'),
  parseLocaleRuleSet: jest.fn(),
  validateLabelSet: jest.fn(() => []),
}));
jest.mock('../common/country-profiles/profile-proposal.validator', () => ({
  ...jest.requireActual(
    '../common/country-profiles/profile-proposal.validator',
  ),
  validateCountryProfileVersion: jest.fn(() => ({ valid: true, reasons: [] })),
}));

const T = 't';
const O = '11111111-1111-4111-8111-111111111111';
const O2 = '22222222-2222-4222-8222-222222222222';
const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { response?: { code: string } }).response?.code;
  }
  return undefined;
};

describe('resolveCountryProfilePrincipal scope', () => {
  const mk = (rows: unknown[]) => ({
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: O }) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
  });

  it('refuses a malformed requested school', async () => {
    expect(
      await code(
        resolveCountryProfilePrincipal(
          mk([{ role: 'a', organization_id: O }]) as never,
          T,
          'u',
          'not-a-uuid',
        ),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_SCOPE_REQUIRED);
  });

  it('defaults to the single school-scoped role row', async () => {
    const prisma = mk([{ role: 'a', organization_id: O }]);
    const p = await resolveCountryProfilePrincipal(
      prisma as never,
      T,
      'u',
      undefined,
    );
    expect(p.organizationId).toBe(O);
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: O,
      tenant_id: T,
    });
  });

  it('asks for a school when the caller is tenant-wide or holds several', async () => {
    expect(
      await code(
        resolveCountryProfilePrincipal(
          mk([{ role: 'a', organization_id: null }]) as never,
          T,
          'u',
          '',
        ),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_SCOPE_REQUIRED);
    expect(
      await code(
        resolveCountryProfilePrincipal(
          mk([
            { role: 'a', organization_id: O },
            { role: 'a', organization_id: O2 },
          ]) as never,
          T,
          'u',
          undefined,
        ),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_SCOPE_REQUIRED);
  });
});

describe('loadSelectedRuleSet', () => {
  it('fails closed when the stored rules no longer parse', async () => {
    (locale.parseLocaleRuleSet as jest.Mock).mockReturnValue({
      ruleSet: null,
      reasons: ['BAD'],
    });
    const prisma = {
      tenant_country_profile_selections: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ country_code: 'KE', version: 1 }),
      },
      country_profile_versions: {
        findUnique: jest.fn().mockResolvedValue({
          country_code: 'KE',
          version: 1,
          status: 'EVIDENCED',
          rules: {},
        }),
      },
    };
    expect(
      await code(
        loadSelectedRuleSet(prisma as never, {
          tenantId: T,
          organizationId: O,
          actorId: 'u',
          roleRows: [],
        }),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_RULESET_INVALID);
  });
});

describe('selectCountryProfile replay', () => {
  it('refuses a replayed intent bound to a different selection', async () => {
    const tx = {
      tenant_country_profile_selections: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ country_code: 'KE', version: 1 }),
      },
    };
    const principal = {
      tenantId: T,
      organizationId: O,
      actorId: 'u',
      roleRows: [],
    };
    expect(
      await code(
        selectCountryProfile({ tx } as never, principal, {
          intent_id: 'i',
          country_code: 'UG',
          version: 1,
        } as never),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT);
    expect(
      tx.tenant_country_profile_selections.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, organization_id: O, intent_id: 'i' });
  });
});

describe('updateLabelSet stale base', () => {
  it('refuses an update whose base version is not current', async () => {
    const tx = {
      tenant_label_sets: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ version: 3 }),
      },
    };
    const principal = {
      tenantId: T,
      organizationId: O,
      actorId: 'u',
      roleRows: [],
    };
    const dto = {
      intent_id: 'i',
      label_set: 'gender',
      values: [],
      purpose_ref: 'p',
      base_version: 1,
    };
    expect(
      await code(
        updateLabelSet({ tx } as never, principal, [] as never, dto as never),
      ),
    ).toBe(ErrorCode.LOCALE_LABEL_SET_STALE_BASE);
  });
});

describe('upsertCatalogueVersion lifecycle', () => {
  const dto = (over: Record<string, unknown> = {}) =>
    ({
      version: 1,
      status: 'PROPOSAL',
      intent_id: 'i',
      institution_types: [],
      locales: [],
      scripts: [],
      direction: 'ltr',
      timezone_policy: {},
      calendar_policy: {},
      rules: {},
      currencies: [],
      evidence_refs: {},
      ...over,
    }) as never;
  const row = (over: Record<string, unknown> = {}) => ({
    country_code: 'KE',
    version: 1,
    status: 'PROPOSAL',
    locales: [],
    currencies: [],
    evidenced_at: null,
    institution_types: [],
    scripts: [],
    direction: 'ltr',
    timezone_policy: {},
    calendar_policy: {},
    rules: {},
    device_envelope_ref: null,
    evidence_refs: {},
    ...over,
  });
  const mk = () => ({
    tx: {
      country_profile_catalogue_events: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      country_profile_versions: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
    },
  });
  beforeEach(() => {
    (locale.parseLocaleRuleSet as jest.Mock).mockReturnValue({
      ruleSet: {},
      reasons: [],
    });
    (validator.validateCountryProfileVersion as jest.Mock).mockReturnValue({
      valid: true,
      reasons: [],
    });
  });

  it('replays the same change and refuses a different or vanished one', async () => {
    const p = mk();
    p.tx.country_profile_catalogue_events.findUnique.mockResolvedValue({
      country_code: 'KE',
      version: 1,
      to_status: 'PROPOSAL',
      actor_user_id: 'a',
    });
    p.tx.country_profile_versions.findUnique.mockResolvedValue(row());
    expect(
      (
        (await upsertCatalogueVersion(p as never, 'a', 'KE', dto())) as {
          version: number;
        }
      ).version,
    ).toBe(1);
    p.tx.country_profile_versions.findUnique.mockResolvedValue(null);
    expect(
      await code(
        Promise.resolve(upsertCatalogueVersion(p as never, 'a', 'KE', dto())),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT);
    p.tx.country_profile_catalogue_events.findUnique.mockResolvedValue({
      country_code: 'KE',
      version: 1,
      to_status: 'EVIDENCED',
      actor_user_id: 'a',
    });
    p.tx.country_profile_versions.findUnique.mockResolvedValue(row());
    expect(
      await code(
        Promise.resolve(upsertCatalogueVersion(p as never, 'a', 'KE', dto())),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT);
    // The same intent from another person, or with other content, is refused.
    p.tx.country_profile_catalogue_events.findUnique.mockResolvedValue({
      country_code: 'KE',
      version: 1,
      to_status: 'PROPOSAL',
      actor_user_id: 'someone-else',
    });
    expect(
      await code(
        Promise.resolve(upsertCatalogueVersion(p as never, 'a', 'KE', dto())),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_INTENT_CONFLICT);
  });

  it('requires an evidence reference object for non-proposal statuses', async () => {
    const p = mk();
    for (const refs of [null, [], 'x', { a: [] }]) {
      expect(
        await code(
          Promise.resolve().then(() =>
            upsertCatalogueVersion(
              p as never,
              'a',
              'KE',
              dto({ status: 'EVIDENCED', evidence_refs: refs }),
            ),
          ),
        ),
      ).toBe(ErrorCode.COUNTRY_PROFILE_INVALID);
    }
    expect(p.tx.country_profile_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a new version that starts retired', async () => {
    const p = mk();
    (validator.validateCountryProfileVersion as jest.Mock).mockReturnValue({
      valid: true,
      reasons: [],
    });
    expect(
      await code(
        Promise.resolve(
          upsertCatalogueVersion(
            p as never,
            'a',
            'KE',
            dto({ status: 'RETIRED', evidence_refs: { a: ['x'] } }),
          ),
        ),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_INVALID);
    expect(p.tx.country_profile_versions.create).not.toHaveBeenCalled();
  });

  it('revises a PROPOSAL, retires an unchanged EVIDENCED version, and freezes the rest', async () => {
    const evidence = { a: ['x'] };
    const p = mk();
    p.tx.country_profile_versions.findUnique.mockResolvedValue(
      row({ status: 'PROPOSAL', evidence_refs: evidence }),
    );
    p.tx.country_profile_versions.update.mockResolvedValue(
      row({ status: 'EVIDENCED' }),
    );
    await upsertCatalogueVersion(
      p as never,
      'a',
      'KE',
      dto({ status: 'EVIDENCED', evidence_refs: evidence }),
    );
    expect(
      p.tx.country_profile_versions.update.mock.calls[0][0].data,
    ).toMatchObject({ status: 'EVIDENCED' });
    expect(
      p.tx.country_profile_catalogue_events.create.mock.calls[0][0].data,
    ).toMatchObject({
      event: 'country_profile.version.published',
      from_status: 'PROPOSAL',
      actor_user_id: 'a',
    });

    const same = row({ status: 'EVIDENCED', evidence_refs: evidence });
    const q = mk();
    q.tx.country_profile_versions.findUnique.mockResolvedValue(same);
    q.tx.country_profile_versions.update.mockResolvedValue(
      row({ status: 'RETIRED' }),
    );
    const retire = dto({ status: 'RETIRED', evidence_refs: evidence });
    expect(sameContent(same as never, 'KE', retire)).toBe(true);
    await upsertCatalogueVersion(q as never, 'a', 'KE', retire);
    expect(
      q.tx.country_profile_versions.update.mock.calls[0][0].data,
    ).toMatchObject({ status: 'RETIRED' });
    expect(
      q.tx.country_profile_catalogue_events.create.mock.calls[0][0].data.event,
    ).toBe('country_profile.version.retired');

    const r = mk();
    r.tx.country_profile_versions.findUnique.mockResolvedValue(same);
    expect(
      await code(
        Promise.resolve(
          upsertCatalogueVersion(
            r as never,
            'a',
            'KE',
            dto({
              status: 'RETIRED',
              evidence_refs: evidence,
              locales: ['sw'],
            }),
          ),
        ),
      ),
    ).toBe(ErrorCode.COUNTRY_PROFILE_IMMUTABLE);
    expect(r.tx.country_profile_versions.update).not.toHaveBeenCalled();
  });

  it('publishes only a stored proposal, restated exactly, by a second operator', async () => {
    const evidence = { a: ['x'] };
    const publish = dto({ status: 'EVIDENCED', evidence_refs: evidence });
    const attempt = (
      stored: unknown,
      authored: unknown = null,
      request = publish,
    ) => {
      const p = mk();
      p.tx.country_profile_versions.findUnique.mockResolvedValue(stored);
      p.tx.country_profile_catalogue_events.findFirst.mockResolvedValue(
        authored,
      );
      return code(
        Promise.resolve(upsertCatalogueVersion(p as never, 'a', 'KE', request)),
      ).then((refusal) => {
        expect(p.tx.country_profile_versions.update).not.toHaveBeenCalled();
        expect(p.tx.country_profile_versions.create).not.toHaveBeenCalled();
        return refusal;
      });
    };
    const proposal = row({ evidence_refs: evidence });
    const REFUSED = ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED;
    // No proposal, the first writer, and a later writer.
    await expect(attempt(null)).resolves.toBe(REFUSED);
    await expect(
      attempt(row({ evidence_refs: evidence, created_by_operator: 'a' })),
    ).resolves.toBe(REFUSED);
    await expect(attempt(proposal, { id: 'event' })).resolves.toBe(REFUSED);
    await expect(
      attempt(
        proposal,
        null,
        dto({
          status: 'EVIDENCED',
          evidence_refs: evidence,
          locales: ['sw'],
        }),
      ),
    ).resolves.toBe(ErrorCode.COUNTRY_PROFILE_STALE_BASE);
  });
});
