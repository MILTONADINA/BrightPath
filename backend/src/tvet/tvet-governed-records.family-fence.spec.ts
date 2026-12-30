/**
 * Ledger BM-238 (feature 61 FR-003, FR-009; features 91 FR-022 and 92 FR-018):
 * the six governed record routes keep the tertiary family fence, and the
 * fence answers after the release containment, like every other typed route.
 * The wiring, the containment and the session guard are the real ones.
 */
import {
  Module,
  type INestApplication,
  type MiddlewareConsumer,
  type NestModule,
  type Provider,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import { TvetAssessorQualificationController } from './tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from './tvet-placement-record.controller';
import { TvetModule } from './tvet.module';

class NoCredentialStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: 'test-only-key-never-presented',
    });
  }

  validate(): never {
    throw new Error('no request in this spec carries a token');
  }
}

const ID = '00000000-0000-4000-8000-000000000001';
const ROUTES = [
  'assessor-qualification-requests',
  'placement-record-requests',
].flatMap(
  (base) =>
    [
      ['get', `/api/v1/tvet/${base}`],
      ['post', `/api/v1/tvet/${base}`],
      ['post', `/api/v1/tvet/${base}/${ID}/review`],
    ] as const,
);

async function boot(extra: Provider[]): Promise<INestApplication> {
  @Module({
    imports: [PassportModule],
    controllers: [
      TvetAssessorQualificationController,
      TvetPlacementRecordController,
    ],
    providers: [
      ACTIVE_RELEASE_PROFILE_PROVIDER,
      FamilyRouteAdmissionMiddleware,
      NoCredentialStrategy,
      { provide: TvetGovernedProducersService, useValue: {} },
      ...extra,
    ],
  })
  class ProbeModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
      new TvetModule().configure(consumer);
    }
  }
  const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] })
    // Never reached: no request carries a session.
    .overrideGuard(RolesGuard)
    .useValue({
      canActivate: () => {
        throw new Error('role check reached without a session');
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

async function answers(app: INestApplication): Promise<string[]> {
  const out: string[] = [];
  for (const [method, path] of ROUTES) {
    const response = await request(app.getHttpServer())[method](path);
    out.push(`${response.status} ${String(response.body.error?.code)}`);
  }
  return out;
}

const every = (answer: string): string[] => ROUTES.map(() => answer);

describe('BM-238 governed TVET record routes and the family fence', () => {
  const environment = { ...process.env };
  const mark = (nodeEnv: string): void => {
    process.env.NODE_ENV = nodeEnv;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  };
  afterEach(() => {
    process.env = { ...environment };
  });

  it('with no release authority a restricted runtime answers the containment', async () => {
    mark('production');
    const app = await boot([
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
    ]);
    const found = await answers(app);
    await app.close();
    expect(found).toEqual(every('503 RELEASE_AUTHORITY_UNAVAILABLE'));
  });

  it('past the containment a restricted runtime refuses the family before the session', async () => {
    mark('production');
    const app = await boot([]);
    const found = await answers(app);
    await app.close();
    expect(found).toEqual(every('404 RELEASE.OPERATION.DISABLED'));
  });

  it('outside a restricted runtime the session guard decides', async () => {
    mark('test');
    const app = await boot([]);
    const found = await answers(app);
    await app.close();
    expect(found.map((answer) => answer.split(' ')[0])).toEqual(every('401'));
  });
});
