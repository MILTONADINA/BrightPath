import { type ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { createProviderOperationFakePrisma } from '../../common/fixtures/provider-operation-fake-prisma';
import { admitProviderOperation } from '../../common/graph-provider-money-messages-identity-policy-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  loadExactDecisions,
  type ProviderOperationDb,
} from '../provider-operation-store.helper';
import { OperationDecisionReadController } from './operation-decision-read.controller';
import { OperationDecisionReadService } from './operation-decision-read.service';
import { OperationDecisionController } from './operation-decision.controller';
import { OperationDecisionService } from './operation-decision.service';

const root = '/finance/operation-decisions';
const terms = {
  intent_id: STAFF,
  organization_id: SCHOOL_A,
  operation: 'PAYOUT',
  provider: 'mpesa',
  product_version: 'One',
  account_ref: '600000',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  evidence_digest: 'a'.repeat(64),
  valid_from: '2025-01-01T00:00:00Z',
  valid_to: '2099-01-01T00:00:00Z',
};

async function setup(bothDuties = false) {
  const money = createProviderOperationFakePrisma();
  const db = grantStoreFake();
  for (const [id, duty] of [
    [STAFF, 'draft'],
    [STAFF_2, 'publish'],
  ]) {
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
      operations:
        bothDuties && id === STAFF
          ? [
              'finance.provider_decision.draft',
              'finance.provider_decision.publish',
            ]
          : [`finance.provider_decision.${duty}`],
      effective_from: new Date(0),
    });
  }
  const session = {
    sub: STAFF,
    actorSub: undefined as string | undefined,
    proof: true,
    tenant: TENANT_A,
  };
  const store: object = Object.assign(db, {
    provider_operation_decisions: money.provider_operation_decisions,
    // A second empty table of the fixture, standing in for the drafts.
    provider_operation_decision_drafts:
      createProviderOperationFakePrisma().payouts,
    profiles: {
      ...(db as unknown as { profiles: object }).profiles,
      findMany: () =>
        Promise.resolve([{ id: STAFF, full_name: 'Drafting Person' }]),
    },
    $transaction: (fn: (tx: object) => Promise<unknown>) => fn(store),
  });
  const module = await Test.createTestingModule({
    controllers: [OperationDecisionReadController, OperationDecisionController],
    providers: [
      OperationDecisionReadService,
      OperationDecisionService,
      { provide: PrismaService, useValue: store },
      {
        provide: AuditService,
        useValue: { logAwait: () => Promise.resolve() },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest<object>();
        Object.assign(req, {
          user: {
            sub: session.sub,
            tenant_id: session.tenant,
            actorSub: session.actorSub,
          },
        });
        attachSnapshot(req, {
          kind: 'request',
          subjectId: session.sub,
          tenantId: session.tenant,
          leafSchoolId: SCHOOL_A,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2',
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: session.proof },
        });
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
  /** What the money path asks: the gate's own reader and its own policy. */
  const gate = async (school: string, operation = 'PAYOUT') =>
    admitProviderOperation(
      {
        key: { family: 'MONEY', operation },
        tenantId: TENANT_A,
        organizationId: school,
        provider: 'mpesa',
        accountRef: '600000',
        environment: 'SANDBOX',
        country: 'KE',
        currency: 'KES',
      } as Parameters<typeof admitProviderOperation>[0],
      await loadExactDecisions(
        money as unknown as ProviderOperationDb,
        TENANT_A,
        school,
        'MONEY',
        operation,
      ),
      new Date(),
    ).outcome;
  return { app, api: request(app.getHttpServer()), session, money, gate };
}

it('J196: the gate admits only after a second person publishes, and denies after a revoke', async () => {
  const { app, api, session, money, gate } = await setup();
  try {
    session.proof = false;
    await api.post(`${root}/drafts`).send(terms).expect(403);
    session.proof = true;
    session.actorSub = ADMIN;
    await api.post(`${root}/drafts`).send(terms).expect(403);
    session.actorSub = undefined;
    for (const unsafe of [
      { account_ref: '123456789012' },
      { product_version: 'v12-3456-7890' },
    ]) {
      const refusal = await api
        .post(`${root}/drafts`)
        .send({ ...terms, ...unsafe })
        .expect(400);
      expect(refusal.text).not.toContain('123456789012');
    }
    await api
      .post(`${root}/drafts`)
      .send({ ...terms, organization_id: SCHOOL_A2 })
      .expect(404);
    await api
      .post(`${root}/drafts`)
      .send({ ...terms, environment: 'LIVE' })
      .expect(400);
    const { body } = await api.post(`${root}/drafts`).send(terms).expect(201);
    expect(body.account_ref).not.toBe(terms.account_ref);
    expect(body).not.toHaveProperty('drafted_by');
    const replay = await api.post(`${root}/drafts`).send(terms).expect(201);
    expect(replay.body.id).toBe(body.id);
    const publish = () => api.post(`${root}/drafts/${body.id}/publication`);
    await publish().expect(403);
    expect(await gate(SCHOOL_A)).toBe('deny');
    session.sub = STAFF_2;
    const published = await publish().expect(201);
    expect(published.body).toMatchObject({
      organization_id: SCHOOL_A,
      operation: 'PAYOUT',
      provider: 'mpesa',
      product_version: 'One',
      valid_from: '2025-01-01T00:00:00.000Z',
      valid_to: '2099-01-01T00:00:00.000Z',
    });
    expect(await gate(SCHOOL_A)).toBe('allow');
    expect(await gate(SCHOOL_A2)).toBe('deny');
    expect(await gate(SCHOOL_A, 'MANDATE')).toBe('deny');
    const revoke = () => api.post(`${root}/${published.body.id}/revocation`);
    await revoke().send({ reason: '  ' }).expect(400);
    await revoke().send({ reason: 'ref 1234 5678 9012' }).expect(400);
    await revoke().send({ reason: 'Contract ended' }).expect(201);
    expect(await gate(SCHOOL_A)).toBe('deny');
    expect(money.provider_operation_decisions.rows[0]).toMatchObject({
      revocation_reason: 'Contract ended',
      revoked_by: STAFF_2,
    });
    await revoke().send({ reason: 'Again' }).expect(409);
  } finally {
    await app.close();
  }
});

it('J196: a decision stored before the text rule can still be revoked, is listed with its text hidden, and stays denied', async () => {
  const { app, api, session, money, gate } = await setup();
  try {
    const { body } = await api.post(`${root}/drafts`).send(terms).expect(201);
    session.sub = STAFF_2;
    const published = await api
      .post(`${root}/drafts/${body.id}/publication`)
      .expect(201);
    const old = 'paid from 1234 5678 9012';
    money.provider_operation_decisions.rows[0].product_version = old;
    expect(await gate(SCHOOL_A)).toBe('allow');
    const listed = await api.get(root).expect(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.text).not.toContain('5678');
    const revoked = await api
      .post(`${root}/${published.body.id}/revocation`)
      .send({ reason: 'Contract ended 2026-12-31' })
      .expect(201);
    expect(revoked.text).not.toContain('5678');
    expect(revoked.body.revocation_reason).toBe('Contract ended 2026-12-31');
    expect(await gate(SCHOOL_A)).toBe('deny');
  } finally {
    await app.close();
  }
});

it('J196: holding both duties does not allow self-publication', async () => {
  const { app, api, session } = await setup(true);
  try {
    const { body } = await api.post(`${root}/drafts`).send(terms).expect(201);
    await api.post(`${root}/drafts/${body.id}/publication`).expect(409);
    session.sub = STAFF_2;
    await api.post(`${root}/drafts/${body.id}/publication`).expect(201);
    const listed = await api.get(root).expect(200);
    expect(listed.body.items[0]).not.toHaveProperty('created_by');
    expect(listed.body.items[0].account_ref).not.toBe(terms.account_ref);
  } finally {
    await app.close();
  }
});

it('J196 reads: a grant holder sees its own school only; nobody else reads', async () => {
  const { app, api, session, money } = await setup();
  try {
    await money.provider_operation_decisions.create({
      data: {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A2,
        family: 'MONEY',
        operation: 'PAYOUT',
      },
    });
    await api.post(`${root}/drafts`).send(terms).expect(201);
    const reads = [root, `${root}/drafts`, `${root}/school-options`];
    const all = async (status: number) => {
      for (const path of reads) await api.get(path).expect(status);
    };
    session.sub = STAFF_2;
    await all(200);
    const listed = await api.get(root).expect(200);
    expect(listed.body.items).toEqual([]);
    const drafts = await api.get(`${root}/drafts`).expect(200);
    expect(drafts.body.items[0]).not.toHaveProperty('drafted_by');
    expect(drafts.body.items[0].account_ref).not.toBe(terms.account_ref);
    expect(drafts.body.items[0]).toMatchObject({
      drafter_name: 'Drafting Person',
      evidence_digest: terms.evidence_digest,
    });
    session.sub = ADMIN;
    await all(403);
    session.sub = STAFF_2;
    session.tenant = TENANT_B;
    await all(403);
    session.tenant = TENANT_A;
    session.actorSub = ADMIN;
    await all(403);
  } finally {
    await app.close();
  }
});

it('J196: a provider the gates do not match is refused', async () => {
  const { app, api } = await setup();
  try {
    await api
      .post(`${root}/drafts`)
      .send({ ...terms, provider: 'M-Pesa' })
      .expect(400);
  } finally {
    await app.close();
  }
});
