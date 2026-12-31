/**
 * Feature 30 FR-062 and FR-093: the draft routes are mounted. Release refusal
 * of the deny-only rows is held by the disabled-operation census.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { operatorGrantTables } from '../auth/role-grants/authority-source.operator-grant.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { OperatorDraftsController } from './operator-drafts.controller';
import { OperatorDraftsService } from './operator-drafts.service';

const OPERATOR = '11111111-1111-4111-8111-111111111111';

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      sub: OPERATOR,
    };
    return true;
  },
};

describe('operator draft routes mounted', () => {
  let app: NestExpressApplication;
  let stored = 0;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OperatorDraftsController],
      providers: [
        // The live platform grant guard is real; the caller holds the grant.
        {
          provide: PrismaService,
          useValue: operatorGrantTables(() => [OPERATOR]),
        },
        {
          provide: CohortProfilesAccessService,
          useValue: { requireOperatorWrite: () => Promise.resolve() },
        },
        {
          provide: OperatorDraftsService,
          useValue: {
            submit: () => {
              stored += 1;
              return Promise.resolve({
                id: '22222222-2222-4222-8222-222222222222',
                kind: 'RELEASE_MANIFEST',
                content_digest: 'a'.repeat(64),
                created_at: new Date('2026-12-23T00:00:00Z'),
              });
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('mounts the signal inventory draft route beside its sibling', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/ops/signal-inventory-drafts')
      .send({ intent_id: 'intent-0001' })
      .expect(201);
    expect(stored).toBe(1);
    await request(app.getHttpServer())
      .post('/api/v1/control/manifest-drafts')
      .send({ intent_id: 'intent-0001', manifest: '{}' })
      .expect(201);
    expect(stored).toBe(2);
  });

  it('is in the compiled routes of the application', () => {
    const bindings = compiledRoutesOf(loadAppModule({ fullSurface: true })).map(
      (route) => route.binding,
    );
    expect(bindings).toContain('POST /api/v1/control/manifest-drafts');
    expect(bindings).toContain(
      'POST /api/v1/profile/locales/:locale/evidence-submissions',
    );
    expect(bindings).toContain('POST /api/v1/ops/signal-inventory-drafts');
  });
});
