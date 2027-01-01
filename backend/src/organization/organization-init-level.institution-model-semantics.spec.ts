/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001 for standalone signup: the validated level
 * is passed to initialize_tenant_for_signup as its 8th argument (the RPC writes
 * schools.level; proved by supabase/migrations/tests/schools_level_on_signup.test.mjs).
 * An omitted level keeps the 7-argument call, so the column stays null.
 */
import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';
import { Prisma } from '@prisma/client';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { OrganizationInitService } from './organization-init.service';

// The founding classification has its own spec and whole-way test.
jest.mock('./organization-institution-founding.helper', () => ({
  recordFoundingClassification: jest.fn(),
}));

jest.mock('./organization-init-authz.guard', () => ({
  resolveInitializationScope: jest
    .fn()
    .mockResolvedValue({ resumeTenantId: null }),
}));
jest.mock('./organization-init.steps', () => ({
  applyPostRpcConfiguration: jest.fn().mockResolvedValue(undefined),
}));

const pipe = new BrightPathValidationPipe();
const body = (metatype: new () => object) => ({
  type: 'body' as const,
  metatype,
  data: '',
});

const dto = (over: Record<string, unknown> = {}) => ({
  setupType: SetupType.STANDALONE,
  orgName: 'Level School',
  slug: 'level-school',
  countryPresetId: 'KE',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  locale: 'en',
  schoolType: 'primary',
  ...over,
});

async function rpcCall(input: Record<string, unknown>) {
  const queryRaw = jest
    .fn()
    .mockResolvedValue([{ tenant_id: 't1', organization_id: 'o1' }]);
  const prisma = {
    country_presets: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'KE',
        currency: 'KES',
        timezone: 'Africa/Nairobi',
      }),
    },
    $queryRaw: queryRaw,
    $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
      cb(
        // INV-AUTHZ-356: the founder holds no platform grant.
        lockingTx({
          $queryRaw: queryRaw,
          access_grants: { findMany: () => Promise.resolve([]) },
        }),
      ),
    ),
  };
  const onboarding = {
    updateOnboardingState: jest.fn().mockResolvedValue(undefined),
  };
  await new OrganizationInitService(
    prisma as never,
    onboarding as never,
  ).initializeOrganization(input as never, 'u1', 'u1@example.test', 'Founder');
  const [strings, ...values] = queryRaw.mock.calls[0] as [
    TemplateStringsArray,
    ...unknown[],
  ];
  return Prisma.sql(strings, ...values);
}

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 standalone signup passes schools.level to the RPC', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the validated level is the RPC 8th argument', async () => {
    const query = await rpcCall(dto({ institutionLevel: 'secondary' }));
    expect(query.sql).toMatch(
      /initialize_tenant_for_signup\([\s\S]*\?::text\s*\)/,
    );
    expect(query.values).toEqual([
      'u1',
      'Level School',
      'KE',
      'KES',
      'primary',
      'Founder',
      'u1@example.test',
      'secondary',
    ]);
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an omitted level keeps the 7-argument call (level stays null)', async () => {
    const query = await rpcCall(dto());
    expect(query.values).toEqual([
      'u1',
      'Level School',
      'KE',
      'KES',
      'primary',
      'Founder',
      'u1@example.test',
    ]);
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an out-of-vocabulary level is rejected 400', async () => {
    for (const level of ['k12', 'pre_primary', 'combined']) {
      await expect(
        pipe.transform(
          dto({ institutionLevel: level }),
          body(InitializeOrgDto),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION.FIELD_INVALID',
      });
    }
    await expect(
      pipe.transform(
        dto({ institutionLevel: 'pre-primary' }),
        body(InitializeOrgDto),
      ),
    ).resolves.toBeInstanceOf(InitializeOrgDto);
  });
});
