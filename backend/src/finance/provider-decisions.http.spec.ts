import { type ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  grantStoreFake,
  matches,
  seedGrant,
  seedOperator,
  table,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  TENANT_B,
  STAFF,
  STAFF_2,
  OPERATOR,
  ADMIN,
} from '../auth/role-grants/role-grants.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import { WebhookEventTypeCatalogueController } from '../integrations/webhook-event-types/webhook-event-type-catalogue.controller';
import { WebhookEventTypeCatalogueService } from '../integrations/webhook-event-types/webhook-event-type-catalogue.service';
import { ProviderDecisionsController } from './provider-decisions.controller';
import { ProviderDecisionsService } from './provider-decisions.service';

type Row = Record<string, unknown>;
const root = '/finance/provider-decisions';
const hooks = '/platform/webhook-event-types';
const event = { event_type: 'attendance.marked' };
const draft = {
  intent_id: STAFF,
  operation: 'REFUND',
  provider: 'Example',
  product_version: 'One',
  country: 'KE',
  currency: 'KES',
  environment: 'sandbox',
  evidence: 'Reviewed contract',
  reason: 'Trial',
  allowed: true,
  valid_from: '2025-01-01T00:00:00Z',
  valid_until: '2099-01-01T00:00:00Z',
};

async function setup() {
  const db = grantStoreFake();
  const session = {
    sub: STAFF,
    tenant_id: TENANT_A as string | null,
    actorSub: '',
    school: SCHOOL_A,
    proof: true,
  };
  for (const id of [STAFF, STAFF_2]) {
    seedGrant(db, {
      principal_id: id,
      role: 'teacher',
      purposes: [],
      effective_from: new Date(0),
    });
    seedGrant(db, {
      principal_id: id,
      role: null,
      purposes: [],
      delegable: false,
      operations: [
        `finance.governance.provider.${id === STAFF ? 'draft' : 'publish'}`,
      ],
      effective_from: new Date(0),
    });
  }
  for (const id of [OPERATOR, ADMIN]) {
    const index = db.profiles.rows.findIndex((row) => row.id === id);
    if (index >= 0) db.profiles.rows.splice(index, 1);
    seedOperator(db, { principal_id: id, effective_from: new Date(0) });
  }
  const row: Row = {
    ...event,
    approved_at: new Date(),
    withdrawal_requested_by: null,
    withdrawn_at: null,
    withdrawal_reason: null,
  };
  const store = Object.assign(db, {
    webhook_event_types: {
      ...table([row], []),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const count = matches(row, where) ? 1 : 0;
        if (count) Object.assign(row, data);
        return Promise.resolve({ count });
      },
    },
    provider_decision_drafts: table([], []),
    provider_decision_publications: table([], []),
    $transaction: (fn: (tx: object) => Promise<unknown>) => fn(db),
  });
  const module = await Test.createTestingModule({
    controllers: [
      WebhookEventTypeCatalogueController,
      ProviderDecisionsController,
    ],
    providers: [
      WebhookEventTypeCatalogueService,
      ProviderDecisionsService,
      { provide: CataloguePublicationService, useValue: {} },
      { provide: PrismaService, useValue: store },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest<object>();
        Object.assign(req, { user: { ...session } });
        const snapshot = {
          kind: 'request',
          subjectId: session.sub,
          tenantId: session.tenant_id,
          leafSchoolId: session.school,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2' as const,
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: session.proof },
        };
        attachSnapshot(req, snapshot);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, api: request(app.getHttpServer()), session, store, row };
}

it('J196 AC1-3: named grants, school isolation, MFA and independent publication', async () => {
  const { app, api, session, store } = await setup();
  try {
    await api.get(root).expect(200);
    session.actorSub = ADMIN;
    await api.post(root).send(draft).expect(403);
    session.actorSub = '';
    session.school = SCHOOL_A2;
    await api.post(root).send(draft).expect(403);
    session.school = SCHOOL_A;
    session.tenant_id = TENANT_B;
    await api.post(root).send(draft).expect(403);
    session.tenant_id = TENANT_A;
    session.sub = ADMIN;
    await api.post(root).send(draft).expect(403);
    session.sub = STAFF;
    session.proof = false;
    await api.post(root).send(draft).expect(403);
    session.proof = true;
    await api
      .post(root)
      .send({ ...draft, allowed: 'yes' })
      .expect(400);
    const { body } = await api.post(root).send(draft).expect(201);
    expect(body.version).toBe(1);
    const publish = () =>
      api.post(root + '/publications').send({ draft_id: body.id });
    await publish().expect(403);
    session.sub = STAFF_2;
    const record = store.provider_decision_drafts.rows[0];
    record.author_id = STAFF_2;
    await publish().expect(403);
    record.author_id = STAFF;
    record.organization_id = SCHOOL_A2;
    await publish().expect(404);
    record.organization_id = SCHOOL_A;
    record.tenant_id = TENANT_B;
    await publish().expect(404);
    record.tenant_id = TENANT_A;
    await publish().expect(201);
    expect(store.provider_decision_publications.rows).toHaveLength(1);
    expect((await api.get(root).expect(200)).body.items[0].state).toBe(
      'published',
    );
  } finally {
    await app.close();
  }
});

it('J197 AC1-3: tenantless operators only, no support, independent withdrawal', async () => {
  const { app, api, session, row } = await setup();
  try {
    const ask = () =>
      api
        .post(hooks + '/withdrawal-requests')
        .send({ ...event, reason: 'Retire schema' });
    const confirm = () => api.post(hooks + '/withdrawals').send(event);
    session.tenant_id = null;
    await ask().expect(403);
    session.sub = OPERATOR;
    session.actorSub = STAFF;
    await ask().expect(403);
    session.actorSub = '';
    session.tenant_id = TENANT_A;
    await ask().expect(403);
    session.tenant_id = null;
    await ask().expect(201);
    await confirm().expect(403);
    session.sub = ADMIN;
    await confirm().expect(201);
    expect(row.withdrawn_at).toBeInstanceOf(Date);
    expect((await api.get(hooks).expect(200)).body.items[0]).toMatchObject({
      state: 'withdrawn',
      version: 2,
      approved: false,
      withdrawal_reason: 'Retire schema',
    });
  } finally {
    await app.close();
  }
});
