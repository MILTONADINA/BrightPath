import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { BffRequestIntakeGuard } from '../bff-request-intake.guard';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { SupabaseGuard } from '../supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import { DutyConflictsModule } from './duty-conflicts.module';
import { DutyRulesService } from './duty-rules.service';
import {
  APPROVER,
  DRAFTER,
  MemoryDutyRuleRepository,
  STRANGER,
} from './duty-rules.spec-helper';

const path = '/access/duty-rules/platform/drafts';
const intent = () => ({ intent_id: randomUUID() });
const body = {
  ...intent(),
  base_version: 0,
  reason: 'Separate duties',
  pairs: [{ operation_a: 'payroll.prepare', operation_b: 'payroll.approve' }],
};

describe('J168 platform HTTP', () => {
  let app: INestApplication;
  let actor = DRAFTER;
  let support = false;
  let expiry = 60000;
  let repo: MemoryDutyRuleRepository;
  const grants = new Set<string>();
  const read = jest.fn(({ where }: { where: { principal_id: string } }) =>
    grants.has(where.principal_id)
      ? [{ id: 'grant', principal_id: where.principal_id }]
      : [],
  );
  const lock = jest.fn();
  const db = {
    $executeRaw: lock,
    $transaction: (run: (tx: object) => Promise<unknown>) => run(db),
    profiles: {
      findUnique: () => ({ tenant_id: null }),
      findMany: () => [...grants].map((id) => ({ id })),
    },
    access_grants: { findMany: read },
    platform_grant_revocations: { findMany: () => [] },
    mfa_factor_bindings: {
      findMany: () => [{ provider_factor_id: 'factor', factor_version: 1 }],
    },
    session_elevations: {
      findFirst: () =>
        expiry === 0
          ? null
          : {
              tenant_id: null,
              user_id: actor,
              session_id: 'session',
              session_generation: 1,
              purpose: 'PLATFORM_ROLE_GRANT',
              factor_id: 'factor',
              factor_version: 1,
              granted_at: new Date(Date.now() - 10000),
              expires_at: new Date(Date.now() + expiry),
              revoked_at: null,
            },
    },
  };
  beforeAll(async () => {
    const policy = { sessionHandle: () => 'handle', assertRequest: jest.fn() };
    const setup = await Test.createTestingModule({
      providers: [
        { provide: BffHttpPolicy, useValue: policy },
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    const prisma = setup.get(PrismaService);
    const runtime = {
      context: {
        policy,
        crypto: { digestHandle: () => 'digest' },
        store: {
          load: () => ({
            binding: {
              userId: actor,
              tenantId: null,
              sessionId: 'session',
              generation: 1,
            },
          }),
        },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: new MfaBindingStore(prisma),
        elevations: new SessionElevationStore(prisma),
        platformOperator: async (id) => grants.has(id),
      }),
    };
    @Global()
    @Module({
      providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
      exports: [WEB_CEREMONIES_RUNTIME],
    })
    class CeremonyModule {}
    const moduleRef = await Test.createTestingModule({
      imports: [CeremonyModule, DutyConflictsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(WEB_CEREMONIES_RUNTIME)
      .useValue(runtime)
      .compile();
    jest
      .spyOn(DutyRulesService.prototype, 'repository')
      .mockImplementation(() => repo);
    app = moduleRef.createNestApplication();
    app.useGlobalGuards(
      new BffRequestIntakeGuard(setup.get(BffHttpPolicy), {
        authenticate: jest.fn().mockImplementation(() => ({
          sub: actor,
          userId: actor,
          tenant_id: null,
          sessionId: 'session',
          ...(support ? { actorSub: STRANGER } : {}),
          ...(actor === STRANGER ? { role: 'platform_admin' } : {}),
        })),
      }),
    );
    await app.init();
    await setup.close();
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });
  beforeEach(() => {
    actor = DRAFTER;
    grants.clear();
    grants.add(actor);
    grants.add(APPROVER);
    expiry = 60000;
    support = false;
    read.mockClear();
    repo = new MemoryDutyRuleRepository();
  });
  const post = (suffix = '', input: object = body) =>
    request(app.getHttpServer())
      .post(path + suffix)
      .send(input);
  it('AC1 grants alone: draft, independent approval and publication', async () => {
    const {
      body: { id },
    } = await post().expect(201);
    await post(`/${id}/approvals`, intent()).expect(403);
    actor = APPROVER;
    await post(`/${id}/approvals`, intent()).expect(201);
    await post(`/${id}/publications`, intent()).expect(403);
    actor = DRAFTER;
    await post(`/${id}/publications`, intent()).expect(201);
    expect(repo.publications).toHaveLength(1);
  });
  it('AC3 refuses support before a grant read, label alone and no grant', async () => {
    support = true;
    await post().expect(403);
    expect(read).not.toHaveBeenCalled();
    support = false;
    actor = STRANGER;
    await post().expect(403);
    grants.clear();
    actor = DRAFTER;
    await post().expect(403);
    expect(repo.drafts).toHaveLength(0);
  });
  it('AC4 missing and old proof, same intent once, AC-D revoked replay', async () => {
    expiry = 0;
    await post().expect(403);
    expiry = -1;
    await post().expect(403);
    expiry = 60000;
    await post().expect(201);
    await post().expect(201);
    grants.delete(actor);
    await post().expect(403);
    expect(repo.drafts).toHaveLength(1);
  });
  it('AC-D grant and proof ending at lock leave zero rows', async () => {
    lock.mockImplementationOnce(() => grants.clear());
    await post().expect(403);
    expect(lock).toHaveBeenCalled();
    grants.add(actor);
    lock.mockImplementationOnce(() => {
      expiry = -1;
    });
    await post().expect(403);
    expect(repo.drafts).toHaveLength(0);
  });
});
