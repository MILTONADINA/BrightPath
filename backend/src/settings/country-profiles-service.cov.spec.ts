import { ErrorCode } from '../common/errors';
import { CountryProfilesService } from './country-profiles.service';
import * as h from './country-profiles.helper';
import * as rel from './country-profiles-release.helper';

jest.mock('./country-profiles-release.helper', () => ({
  ...jest.requireActual('./country-profiles-release.helper'),
  assertCountryProfileOperationReleased: jest.fn(),
}));
jest.mock('./country-profiles.helper', () => ({
  resolveCountryProfilePrincipal: jest.fn(),
  assertCountryProfileCapability: jest.fn(),
  findCurrentSelection: jest.fn(),
  selectCountryProfile: jest.fn(),
  loadSelectedRuleSet: jest.fn(),
  updateLabelSet: jest.fn(),
  isCatalogueOperator: jest.fn(),
  upsertCatalogueVersion: jest.fn(),
  toSelection: jest.fn((s: unknown) => ({ sel: s })),
  toSummary: jest.fn((p: unknown) => ({ sum: p })),
}));

const caller = { tenantId: 't', actorId: 'a', requestedOrganizationId: 'o' };
const principal = { tenantId: 't', organizationId: 'o' };
const mk = (findUnique: unknown = null) => {
  const prisma = {
    country_profile_versions: {
      findUnique: jest.fn().mockResolvedValue(findUnique),
    },
  };
  return {
    prisma,
    svc: new CountryProfilesService(prisma as never, {} as never),
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  (h.resolveCountryProfilePrincipal as jest.Mock).mockResolvedValue(principal);
});

describe('CountryProfilesService', () => {
  it('resolves the principal from tenant, actor and school header', async () => {
    const { svc } = mk();
    (h.findCurrentSelection as jest.Mock).mockResolvedValue(null);
    expect(await svc.getSelection(caller)).toEqual({
      selection: null,
      profile: null,
    });
    expect(h.resolveCountryProfilePrincipal).toHaveBeenCalledWith(
      expect.anything(),
      't',
      'a',
      'o',
    );
    expect(h.findCurrentSelection).toHaveBeenCalledWith(
      expect.anything(),
      't',
      'o',
    );
  });

  it('returns the selection with a null profile when the version is gone', async () => {
    const { svc, prisma } = mk(null);
    (h.findCurrentSelection as jest.Mock).mockResolvedValue({
      country_code: 'KE',
      version: 2,
    });
    expect(await svc.getSelection(caller)).toEqual({
      selection: { sel: { country_code: 'KE', version: 2 } },
      profile: null,
    });
    expect(
      prisma.country_profile_versions.findUnique.mock.calls[0][0].where,
    ).toEqual({ country_code_version: { country_code: 'KE', version: 2 } });
  });

  it('select checks release, then capability, then writes and returns the selection', async () => {
    const saved = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const { svc } = mk();
    const order: string[] = [];
    (rel.assertCountryProfileOperationReleased as jest.Mock).mockImplementation(
      () => order.push('release'),
    );
    (h.assertCountryProfileCapability as jest.Mock).mockImplementation(() =>
      order.push('capability'),
    );
    (h.selectCountryProfile as jest.Mock).mockImplementation(async () => {
      order.push('write');
      return { country_code: 'KE', version: 1 };
    });
    expect(await svc.select(caller, { x: 1 } as never)).toEqual({
      country_code: 'KE',
      version: 1,
    });
    process.env.NODE_ENV = saved;
    expect(order).toEqual(['release', 'capability', 'write']);
  });

  it('updateLabels loads the selected rule set and updates its label sets', async () => {
    const { svc } = mk();
    (h.loadSelectedRuleSet as jest.Mock).mockResolvedValue({
      ruleSet: { label_sets: ['ls'] },
    });
    (h.updateLabelSet as jest.Mock).mockResolvedValue('updated');
    expect(await svc.updateLabels(caller, { d: 1 } as never)).toBe('updated');
    expect(h.updateLabelSet).toHaveBeenCalledWith(
      expect.anything(),
      { ...principal, secondFactorProven: false },
      ['ls'],
      { d: 1 },
    );
  });

  it('only a catalogue operator may upsert; others are denied before any write', async () => {
    const { svc } = mk();
    (h.isCatalogueOperator as jest.Mock).mockResolvedValue(false);
    await expect(
      svc.upsertCatalogue('a', 'KE', {} as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED },
    });
    expect(h.upsertCatalogueVersion).not.toHaveBeenCalled();
    (h.isCatalogueOperator as jest.Mock).mockResolvedValue(true);
    (h.upsertCatalogueVersion as jest.Mock).mockResolvedValue('ok');
    expect(await svc.upsertCatalogue('a', 'KE', { v: 1 } as never)).toBe('ok');
    expect(h.upsertCatalogueVersion).toHaveBeenCalledWith(
      expect.anything(),
      'a',
      'KE',
      { v: 1 },
      // The authority is read again under the version's lock.
      expect.any(Function),
    );
  });
});
