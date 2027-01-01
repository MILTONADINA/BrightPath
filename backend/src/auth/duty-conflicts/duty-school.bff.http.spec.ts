import { randomUUID } from 'node:crypto';
import { Global, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  SCHOOL,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../bff-request-intake.guard';
import { SCHOOL_CAPABILITY_LABELS } from '../role-grants/school-capability.labels';
import {
  RETIRED_SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITIES,
} from '../role-grants/school-capability.catalogue';
import { validate } from 'class-validator';
import { DutyPairDto } from './dto/duty-rules.dto';
import { SupabaseGuard } from '../supabase.guard';
import { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { DutyConflictsModule } from './duty-conflicts.module';
import { DutyRulesService } from './duty-rules.service';
import {
  dutySnapshot,
  MemoryDutyRuleRepository,
} from './duty-rules.spec-helper';

const path = '/access/duty-rules/school/drafts';
const body = {
  intent_id: randomUUID(),
  organization_id: SCHOOL,
  reason: 'Separate duties',
  base_version: 0,
  pairs: [{ operation_a: 'payroll.prepare', operation_b: 'payroll.approve' }],
};

describe('J168 school duty rules from the portal session', () => {
  let app: INestApplication;
  let purpose = 'SCHOOL_DUTY';
  let factor = true;
  let repo: MemoryDutyRuleRepository;
  beforeEach(async () => {
    purpose = 'SCHOOL_DUTY';
    factor = true;
    repo = new MemoryDutyRuleRepository();
    const data = world(false);
    data.seed({
      role: null,
      operations: ['access.duty_conflicts.draft'],
      mfa_condition: 'REQUIRED',
    });
    Object.assign(data.db, {
      mfa_factor_bindings: {
        findMany: () => [{ provider_factor_id: 'factor', factor_version: 1 }],
      },
      session_elevations: {
        findFirst: ({ where }: { where: { purpose: string } }) =>
          where.purpose === purpose
            ? {
                tenant_id: TENANT,
                user_id: ADMIN,
                session_id: 'session',
                session_generation: 1,
                purpose,
                factor_id: 'factor',
                factor_version: 1,
                granted_at: new Date(Date.now() - 1000),
                expires_at: new Date(Date.now() + 60_000),
                revoked_at: null,
              }
            : null,
      },
    });
    const policy = { sessionHandle: () => 'handle', assertRequest: jest.fn() };
    const binding = {
      userId: ADMIN,
      tenantId: TENANT,
      sessionId: 'session',
      generation: 1,
    };
    const runtime = {
      context: {
        policy,
        crypto: { digestHandle: () => 'digest' },
        store: { load: () => ({ binding }) },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: new MfaBindingStore(data.prisma),
        elevations: new SessionElevationStore(data.prisma),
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
      providers: [{ provide: BffHttpPolicy, useValue: policy }],
    })
      .overrideProvider(PrismaService)
      .useValue(data.prisma)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp(): { getRequest(): object };
        }) => {
          attachSnapshot(
            context.switchToHttp().getRequest(),
            dutySnapshot(ADMIN, 'session', TENANT, SCHOOL, factor),
          );
          return true;
        },
      })
      .compile();
    jest
      .spyOn(DutyRulesService.prototype, 'repository')
      .mockImplementation(() => repo);
    app = moduleRef.createNestApplication();
    app.useGlobalGuards(
      new BffRequestIntakeGuard(moduleRef.get(BffHttpPolicy), {
        authenticate: jest.fn().mockResolvedValue({
          sub: ADMIN,
          userId: ADMIN,
          tenant_id: TENANT,
          sessionId: 'session',
        }),
      }),
    );
    await app.init();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });
  const draft = () => request(app.getHttpServer()).post(path).send(body);

  it('AC3 another purpose is asked to step up; AC4 the same intent then writes one row', async () => {
    purpose = 'ROLE_GRANT';
    const refused = await draft().expect(403);
    expect(refused.body).toMatchObject({ code: 'AUTH.ELEVATION.REQUIRED' });
    expect(repo.drafts).toHaveLength(0);
    purpose = 'SCHOOL_DUTY';
    await draft().expect(201);
    await draft().expect(201);
    expect(repo.drafts).toHaveLength(1);
  });

  it('INV-AUTHZ-610 a holder without the factor is asked for it, not told there is no grant', async () => {
    factor = false;
    const refused = await draft().expect(403);
    expect(refused.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    expect(repo.drafts).toHaveLength(0);
  });

  it('AC2 another key and reversed pairs return the same school draft', async () => {
    const first = await draft().expect(201);
    const retry = await request(app.getHttpServer())
      .post(path)
      .send({
        ...body,
        intent_id: randomUUID(),
        pairs: [
          body.pairs[0],
          { operation_a: 'payroll.approve', operation_b: 'payroll.prepare' },
        ],
      })
      .expect(201);
    expect(retry.body).toMatchObject({ id: first.body.id, replayed: true });
    expect(repo.drafts).toHaveLength(1);
  });

  it('AC3 retired duties are refused on either side', async () => {
    for (const id of RETIRED_SCHOOL_CAPABILITIES) {
      for (const side of ['operation_a', 'operation_b']) {
        const pair = Object.assign(new DutyPairDto(), body.pairs[0], {
          [side]: id,
        });
        expect(await validate(pair)).toMatchObject([{ property: side }]);
      }
    }
  });

  it('AC2 the list offers every duty of the school catalogue by name', async () => {
    const { body: page } = await request(app.getHttpServer())
      .get(path)
      .query({ organization_id: SCHOOL })
      .expect(200);
    expect(page.duties.map((duty: { id: string }) => duty.id)).toEqual(
      Object.keys(SCHOOL_CAPABILITIES),
    );
    expect(page.duties).toEqual(
      Object.keys(SCHOOL_CAPABILITIES).map((id) => ({
        id,
        ...SCHOOL_CAPABILITY_LABELS[id],
      })),
    );
    expect(page.historical_duties).toContainEqual({
      id: RETIRED_SCHOOL_CAPABILITIES[0],
      ...SCHOOL_CAPABILITY_LABELS[RETIRED_SCHOOL_CAPABILITIES[0]],
    });
    expect(page.duties[0]).toEqual({
      id: expect.any(String),
      label: expect.any(String),
      group: expect.any(String),
    });
  });
});
