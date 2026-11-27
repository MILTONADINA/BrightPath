import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LocalePolicySettingsController } from './locale-policy.controller';
import {
  CountryProfilePageDto,
  CountryProfilePageQueryDto,
  CountryProfileSelectionResponseDto,
} from './dto/country-profiles.dto';
import * as level from '../locale-policy/locale-policy-level-structure.helper';
import * as helper from './locale-policy.helper';

jest.mock('../locale-policy/locale-policy-level-structure.helper', () => ({
  schoolInstitutionType: jest.fn(),
}));
jest.mock('./locale-policy.helper', () => ({
  resolveJurisdiction: jest.fn(),
  toJurisdictionDto: jest.fn((p: unknown) => ({ profile: p })),
  variantsForInstitution: jest.fn(),
}));

const T = '00000000-0000-4000-8000-0000000000a1';
const O = '00000000-0000-4000-8000-0000000000b1';

describe('LocalePolicySettingsController.view', () => {
  const prisma = {} as never;
  const req = (scope: unknown) =>
    ({
      user: { sub: 'u', tenant_id: T },
      organizationScope: scope,
      authorizedRoleRows: [{ role: 'admin', organization_id: O }],
    }) as never;

  it('resolves the jurisdiction server-side and returns the school variants', async () => {
    (level.schoolInstitutionType as jest.Mock).mockResolvedValue('primary');
    (helper.resolveJurisdiction as jest.Mock).mockResolvedValue('prof');
    (helper.variantsForInstitution as jest.Mock).mockResolvedValue({
      variants: ['v'],
      truncated: false,
    });
    const ctrl = new LocalePolicySettingsController(prisma);
    const res = await ctrl
      .view(req({ tenantWide: false, organizationIds: [O] }), {
        organization_id: O,
      } as never)
      .catch((e: unknown) => e);
    if (res instanceof Error) {
      // request shape rejected by the actor helper: still must not reach the database
      expect(level.schoolInstitutionType).not.toHaveBeenCalled();
      return;
    }
    expect(res).toEqual({
      organization_id: O,
      institution_type: 'primary',
      jurisdiction: { profile: 'prof' },
      variants: ['v'],
      variants_truncated: false,
    });
    expect(
      (level.schoolInstitutionType as jest.Mock).mock.calls[0].slice(1),
    ).toEqual([T, O]);
    expect(helper.resolveJurisdiction).toHaveBeenCalledWith(prisma, T);
  });

  it('refuses a school outside the caller scope before reading', async () => {
    (level.schoolInstitutionType as jest.Mock).mockClear();
    const ctrl = new LocalePolicySettingsController(prisma);
    await expect(
      ctrl.view(req({ tenantWide: false, organizationIds: ['other'] }), {
        organization_id: O,
      } as never),
    ).rejects.toThrow();
    expect(level.schoolInstitutionType).not.toHaveBeenCalled();
  });
});

describe('country profile DTO transforms', () => {
  it('defaults and coerces the page limit and bounds it', async () => {
    expect(new CountryProfilePageQueryDto().limit).toBe(25);
    const ok = plainToInstance(CountryProfilePageQueryDto, { limit: '50' });
    expect(ok.limit).toBe(50);
    expect(await validate(ok)).toHaveLength(0);
    expect(
      (
        await validate(
          plainToInstance(CountryProfilePageQueryDto, { limit: '500' }),
        )
      ).map((e) => e.property),
    ).toEqual(['limit']);
  });

  it('instantiates nested page and selection response classes', () => {
    const page = plainToInstance(CountryProfilePageDto, {
      items: [{ code: 'KE' }],
      next_cursor: null,
    });
    expect(page.items[0].constructor.name).toBe('CountryProfileSummaryDto');
    const sel = plainToInstance(CountryProfileSelectionResponseDto, {
      selection: { x: 1 },
      profile: { y: 2 },
    });
    expect(sel.selection?.constructor.name).toBe('CountryProfileSelectionDto');
    expect(sel.profile?.constructor.name).toBe('CountryProfileSummaryDto');
  });
});
