/**
 * Feature 30 FR-058 / AS-R3-AC4: the research capability check over the real
 * authority source resolver, and the module import that binds it.
 */
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { UniversityResearchCapabilityService } from '../../university/university-research-capability.service';
import { UniversityModule } from '../../university/university.module';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { nomination } from './authority-source.spec-helper';
import { RoleGrantsModule } from './role-grants.module';
import {
  HOLDER,
  NOW,
  authorityWorld,
} from './authority-source.world.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** J012 to J015: the four that need no drafter. */
const NAMED = [
  'research.supervisor.assign',
  'research.result.issue',
  'research.examiner.appoint',
  'research.grant.issue',
] as const;
const CONTEXT = { tenantId: 't1', userId: HOLDER } as never;

async function service(sources?: unknown, rows: unknown[] = []) {
  const findMany = jest.fn(() => Promise.resolve(rows));
  const module = await Test.createTestingModule({
    providers: [
      UniversityResearchCapabilityService,
      {
        provide: PrismaService,
        useValue: {
          research_capability_grants: { findMany },
          research_governance_decisions: { findFirst: jest.fn() },
        },
      },
      ...(sources
        ? [{ provide: AuthoritySourceResolver, useValue: sources }]
        : []),
    ],
  }).compile();
  return module.get(UniversityResearchCapabilityService);
}

describe.each(NAMED)('AS-R3-AC4 %s', (capability) => {
  const holds = async (s: UniversityResearchCapabilityService, school = 's1') =>
    s.holdsCapability(CONTEXT, capability, school);

  it('is held through a live nomination of this school only', async () => {
    const world = authorityWorld();
    const s = await service(world.resolver);
    await expect(holds(s)).resolves.toBe(false);
    world.grant(capability);
    await expect(holds(s)).resolves.toBe(true);
    await expect(holds(s, 's2')).resolves.toBe(false);
    world.revoke(capability);
    await expect(holds(s)).resolves.toBe(false);
  });

  it('is not held through a self-naming', async () => {
    const world = authorityWorld();
    world.state.nominations = [
      nomination({ family: capability, namedBy: HOLDER }),
    ];
    await expect(holds(await service(world.resolver))).resolves.toBe(false);
  });
});

describe('AS-R4-AC7 the nomination read (FR-068)', () => {
  it('asks the port inside the tenant and the school of the question', async () => {
    const nominationsFor = jest.fn(() => Promise.resolve([]));
    // The school-named path hands the client to the port and never queries it.
    const resolver = new AuthoritySourceResolver(new PrismaService(), {
      nominationsFor,
    });
    await resolver.holdsResearchCapability(
      { tenantId: 't1', userId: HOLDER },
      'research.grant.issue',
      's1',
    );
    expect(nominationsFor).toHaveBeenCalledWith(
      't1',
      's1',
      'research.grant.issue',
      HOLDER,
      expect.anything(),
    );
  });
});

describe('AS-R3-AC4 a source that cannot answer adds nothing', () => {
  const held = async (s: UniversityResearchCapabilityService) =>
    s.holdsCapability(CONTEXT, 'research.grant.issue', 's1');

  it('no source bound', async () => {
    await expect(held(await service())).resolves.toBe(false);
  });

  it.each(['yes', 1, {}, undefined])(
    'a source answering %j',
    async (answer) => {
      const sources = {
        holdsResearchCapability: () => Promise.resolve(answer),
      };
      await expect(held(await service(sources))).resolves.toBe(false);
    },
  );

  it('a failing source never becomes a grant', async () => {
    const sources = {
      holdsResearchCapability: () => Promise.reject(new Error('unreachable')),
    };
    await expect(held(await service(sources))).rejects.toThrow('unreachable');
  });

  it('a recorded current grant keeps its effect without the source', async () => {
    const row = {
      organization_id: 's1',
      valid_from: new Date(NOW.getTime() - 1000),
      valid_to: null,
      revoked_at: null,
    };
    const sources = { holdsResearchCapability: jest.fn() };
    await expect(held(await service(sources, [row]))).resolves.toBe(true);
    expect(sources.holdsResearchCapability).not.toHaveBeenCalled();
  });

  it('the university module imports the source', () => {
    expect(Reflect.getMetadata('imports', UniversityModule)).toContain(
      RoleGrantsModule,
    );
  });
});
