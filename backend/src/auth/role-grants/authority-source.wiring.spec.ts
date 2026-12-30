import { Logger, Provider } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import {
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ownerRecord, stepUp } from './authority-source.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from './role-grant-module-adapters';
import { RoleGrantsModule } from './role-grants.module';
import { RoleGrantsService } from './role-grants.service';

/**
 * The adapters take the authority source as an optional dependency: a broken
 * injection would refuse everything silently, so the module's own providers
 * are resolved by Nest here.
 */
jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

async function compile(bound: boolean) {
  const providers = (
    Reflect.getMetadata('providers', RoleGrantsModule) as Provider[]
  ).filter((p) => p !== RoleGrantsService);
  const profile = { tenant_id: 't1', status: 'active', archived_at: null };
  let builder = Test.createTestingModule({
    providers: [
      ...providers,
      {
        provide: PrismaService,
        useValue: { profiles: { findFirst: () => Promise.resolve(profile) } },
      },
    ],
  });
  if (bound) {
    const now = Date.now();
    builder = builder
      .overrideProvider(TENANT_OWNER_RECORD_SOURCE)
      .useValue({
        ownerOf: () =>
          Promise.resolve(ownerRecord({ recordedAt: new Date(now - 1000) })),
      })
      .overrideProvider(TENANT_OWNER_STEP_UP_SOURCE)
      .useValue({
        latestStepUp: () =>
          Promise.resolve(
            stepUp({
              verifiedAt: new Date(now - 1000),
              expiresAt: new Date(now + 60_000),
            }),
          ),
      });
  }
  return builder.compile();
}

describe('AS-AC5 module wiring (FR-046)', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('the shipped module refuses a sourced capability', async () => {
    const module = await compile(false);
    expect(module.get(AuthoritySourceResolver)).toBeDefined();
    await expect(
      module
        .get(RoleGrantTenancyLifecycleGrants)
        .isGranted('p1', 'school.create'),
    ).resolves.toBe(false);
  });

  it('the shipped owner step-up receives the ceremonies runtime (FR-049)', async () => {
    const isElevated = jest.fn(() => Promise.resolve(true));
    const binding = {
      userId: 'p1',
      tenantId: 't1',
      sessionId: 's',
      generation: 1,
    };
    const providers = (
      Reflect.getMetadata('providers', RoleGrantsModule) as Provider[]
    ).filter((p) => p !== RoleGrantsService);
    const module = await Test.createTestingModule({
      providers: [
        ...providers,
        {
          provide: PrismaService,
          useValue: {
            profiles: {
              findFirst: () =>
                Promise.resolve({
                  tenant_id: 't1',
                  status: 'active',
                  archived_at: null,
                }),
            },
          },
        },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: { sessionHandle: () => 'handle' },
              store: { load: () => Promise.resolve({ binding }) },
              crypto: { digestHandle: () => 'digest' },
            },
            purposeElevation: { isElevated },
          },
        },
      ],
    })
      .overrideProvider(TENANT_OWNER_RECORD_SOURCE)
      .useValue({
        ownerOf: () =>
          Promise.resolve(
            ownerRecord({ recordedAt: new Date(Date.now() - 1000) }),
          ),
      })
      .compile();
    const request = {
      __bff: true,
      user: { sub: 'p1', userId: 'p1', tenant_id: 't1' },
      headers: {},
    } as never;
    await expect(
      module
        .get(RoleGrantTenancyLifecycleGrants)
        .isGranted('p1', 'school.create', { request }),
    ).resolves.toBe(true);
    expect(isElevated).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'p1' }),
      'TENANT_LIFECYCLE',
    );
  });

  it('a bound port reaches the adapter through injection', async () => {
    const module = await compile(true);
    const request = { user: { tenant_id: 't1' } } as never;
    await expect(
      module
        .get(RoleGrantTenancyLifecycleGrants)
        .isGranted('p1', 'school.create', { request }),
    ).resolves.toBe(true);
  });
});
