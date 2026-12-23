/**
 * Feature 30 FR-052 / AS-R2-AC4: a platform operator, who has no tenant, reads
 * another tenant's profile claims through an explicit validated parameter.
 */
import { Logger, ValidationPipe } from '@nestjs/common';
import {
  CohortProfilesClaimsQueryDto,
  ProfileClaimsController,
} from '../../cohort-profiles/profile-claims.controller';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';
import { NOW, authorityWorld } from './authority-source.world.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const NAMED = '11111111-1111-4111-8111-111111111111';

function setup() {
  const world = authorityWorld();
  world.grant('profile.claims.read');
  const claimsForTenant = jest.fn(async (tenantId: string) =>
    Promise.resolve({ tenantId }),
  );
  const controller = new ProfileClaimsController(
    new CohortProfilesAccessService(
      new RoleGrantCohortProfilesGrants({} as never, world.resolver),
    ),
    { claimsForTenant } as never,
  );
  return { world, controller, claimsForTenant };
}

const as = (sub: string, tenant_id: string | null) => ({
  user: { sub, tenant_id },
});
const notGranted = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };

describe('AS-R2-AC4 profile.claims.read', () => {
  it('lets the tenant-less rostered operator read the named tenant', async () => {
    const { controller, claimsForTenant } = setup();
    await expect(
      controller.read(as('op-1', null), { tenant_id: NAMED }),
    ).resolves.toEqual({ tenantId: NAMED });
    expect(claimsForTenant).toHaveBeenCalledWith(NAMED);
  });

  it('refuses a tenant member naming another tenant, rostered or not', async () => {
    const { controller, claimsForTenant } = setup();
    for (const sub of ['p1', 'op-1']) {
      await expect(
        controller.read(as(sub, 't1'), { tenant_id: NAMED }),
      ).rejects.toMatchObject(notGranted);
    }
    expect(claimsForTenant).not.toHaveBeenCalled();
  });

  it('refuses a tenant member for their own tenant and an unrostered caller', async () => {
    const { controller, claimsForTenant } = setup();
    await expect(controller.read(as('p1', 't1'))).rejects.toMatchObject(
      notGranted,
    );
    await expect(
      controller.read(as('nobody', null), { tenant_id: NAMED }),
    ).rejects.toMatchObject(notGranted);
    expect(claimsForTenant).not.toHaveBeenCalled();
  });

  it('still needs a tenant when none is named', async () => {
    const { controller } = setup();
    await expect(controller.read(as('op-1', null))).rejects.toThrow(
      'Tenant context required',
    );
  });

  it('accepts only a UUID and no other field', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (value: object) =>
      pipe.transform(value, {
        type: 'query',
        metatype: CohortProfilesClaimsQueryDto,
      });
    await expect(validate({ tenant_id: NAMED })).resolves.toEqual({
      tenant_id: NAMED,
    });
    await expect(validate({})).resolves.toEqual({});
    await expect(validate({ tenant_id: 't2' })).rejects.toThrow();
    await expect(validate({ school_id: NAMED })).rejects.toThrow();
  });
});
