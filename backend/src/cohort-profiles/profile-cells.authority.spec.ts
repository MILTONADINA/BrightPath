/**
 * Feature 08 FR-010: who may reach the profile cell lifecycle, over HTTP,
 * through the application's own guards. Only the sign-in step is replaced.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RefusingDutyRuleAuthority } from '../auth/duty-conflicts/duty-rule-authority.port';
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import * as roleGrants from '../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  PROFILE_CELL_OPERATOR_AUTHORITY,
} from './cohort-profile-lifecycle.port';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileCellsController } from './profile-cells.controller';

const PERSON = '11111111-1111-4111-8111-111111111111';
const ROUTE = '/api/v1/profile/cells/drafts';
const BODY = {
  intent_id: 'intent-0001',
  profile_key: 'p',
  reason: 'review',
  cells: [
    { dimension: 'locale', subject: 'en', label: 'E', status: 'PLANNED' },
  ],
};

let impersonatedBy: string | undefined;
const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      sub: PERSON,
      sessionId: 's-1',
      actorSub: impersonatedBy,
    };
    return true;
  },
};

const refusing = new RefusingDutyRuleAuthority();
let operator = false;
let steppedUp = false;
const reads = jest.fn(() => Promise.resolve([]));

describe('profile cell authority over HTTP', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProfileCellsController],
      providers: [
        ProfileCellLifecycleService,
        {
          provide: PrismaService,
          useValue: {
            profile_cell_drafts: { findMany: reads, findUnique: reads },
          },
        },
        {
          // A named person, so only the operator gate is left to refuse.
          provide: COHORT_PROFILE_LIFECYCLE_AUTHORITY,
          useValue: {
            isNamedDrafter: () => Promise.resolve(true),
            isNamedApprover: () => Promise.resolve(true),
          },
        },
        {
          provide: PROFILE_CELL_OPERATOR_AUTHORITY,
          useValue: {
            isPlatformOperator: () =>
              operator ? Promise.resolve(true) : refusing.isPlatformOperator(),
            hasFreshStepUp: () =>
              steppedUp ? Promise.resolve(true) : refusing.hasFreshStepUp(),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    impersonatedBy = undefined;
    operator = false;
    steppedUp = false;
    reads.mockClear();
    // The route guard's own read of the grant store.
    jest.spyOn(roleGrants, 'holdsLivePlatformOperator').mockResolvedValue(true);
  });

  it('refuses at the route guard without a live platform-operator grant', async () => {
    operator = true;
    steppedUp = true;
    jest
      .spyOn(roleGrants, 'holdsLivePlatformOperator')
      .mockResolvedValue(false);
    await draft().expect(403);
    await request(app.getHttpServer()).get(ROUTE).expect(403);
    expect(reads).not.toHaveBeenCalled();
  });

  it('marks both writes as needing a second-factor proof', () => {
    for (const name of ['draft', 'publish'] as const) {
      expect(
        Reflect.getMetadata(
          MFA_PROOF_MODE_KEY,
          ProfileCellsController.prototype[name],
        ),
      ).toBe('required');
    }
  });

  const draft = () => request(app.getHttpServer()).post(ROUTE).send(BODY);

  it('refuses a named person who is no platform operator', async () => {
    steppedUp = true;
    const res = await draft().expect(403);
    expect(res.body).toMatchObject({
      error: { code: 'PROFILE.CAPABILITY.NOT_GRANTED' },
    });
    await request(app.getHttpServer()).get(ROUTE).expect(403);
    expect(reads).not.toHaveBeenCalled();
  });

  it('refuses an operator write without a fresh step-up', async () => {
    operator = true;
    const res = await draft().expect(403);
    expect(res.body).toMatchObject({
      error: { code: 'LIFECYCLE.STEP_UP.REQUIRED' },
    });
    expect(reads).not.toHaveBeenCalled();
    // A read takes no step-up, so the gate is the step-up and nothing else.
    await request(app.getHttpServer()).get(ROUTE).expect(200);
  });

  it('refuses a support session that holds everything else', async () => {
    operator = true;
    steppedUp = true;
    impersonatedBy = '22222222-2222-4222-8222-222222222222';
    await draft().expect(403);
    await request(app.getHttpServer()).get(ROUTE).expect(403);
    expect(reads).not.toHaveBeenCalled();
  });
});
