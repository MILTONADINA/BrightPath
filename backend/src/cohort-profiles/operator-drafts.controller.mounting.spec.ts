/**
 * Feature 30 FR-062: the signal inventory draft route is not mounted. A request
 * for it answers 404, while the two sibling draft routes answer.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { OperatorDraftsController } from './operator-drafts.controller';
import { OperatorDraftsService } from './operator-drafts.service';

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      sub: '11111111-1111-4111-8111-111111111111',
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

  it('answers 404 for a signal inventory draft and stores nothing', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/ops/signal-inventory-drafts')
      .send({ intent_id: 'intent-0001' })
      .expect(404);
    expect(stored).toBe(0);
    // The same application serves a sibling, so the 404 is this route's.
    await request(app.getHttpServer())
      .post('/api/v1/control/manifest-drafts')
      .send({ intent_id: 'intent-0001', manifest: '{}' })
      .expect(201);
    expect(stored).toBe(1);
  });

  it('is in no compiled route of the application', () => {
    const bindings = compiledRoutesOf(
      loadAppModule({ fullSurface: true }),
    ).map((route) => route.binding);
    expect(bindings).toContain('POST /api/v1/control/manifest-drafts');
    expect(bindings).toContain(
      'POST /api/v1/profile/locales/:locale/evidence-submissions',
    );
    expect(bindings).not.toContain('POST /api/v1/ops/signal-inventory-drafts');
  });
});
