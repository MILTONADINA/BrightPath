import { HttpException, INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  MemoryTable,
  governedMemory,
} from '../release-control/governed/testing/governed-memory.spec-helper';
import {
  governedApp,
  servedInRelease,
} from '../release-control/governed/testing/governed-http.spec-helper';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { PlatformOperatorAuthority } from '../release-control/governed/governed.ports';
import type { PrismaService } from '../prisma/prisma.service';
import { WebhookRetentionService } from './webhook-retention.service';
import { currentRetentionPolicy } from './webhook-retention.helper';
import { WebhookRetentionPoliciesService } from './governed-webhook-retention.service';
import { WebhookRetentionPoliciesController } from './governed-webhook-retention.controller';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));

const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const named: PlatformOperatorAuthority = {
  isNamedOperator: async (person) => [DRAFTER, APPROVER].includes(person),
};

function setup(port: PlatformOperatorAuthority | undefined = named) {
  const db = governedMemory({
    webhook_retention_policies: new MemoryTable([['version']]),
    webhook_deliveries: new MemoryTable(),
    webhook_outbox: new MemoryTable(),
  });
  const prisma = db as unknown as PrismaService;
  const service = new WebhookRetentionPoliciesService(
    new GovernedRecords(prisma),
    port,
  );
  return { db, prisma, service };
}

const body = (outboxRetentionDays = 3) => ({
  outboxRetentionDays,
  historyRetentionDays: 9,
  decisionRef: 'synthetic test decision',
});

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

describe('J198 governed webhook retention', () => {
  it('GR-06 with no published policy the purge refuses and removes nothing, as before', async () => {
    const s = setup();
    s.db.webhook_deliveries.rows.push({ id: 'old', status: 'DELIVERED' });
    await s.service.draft(DRAFTER, randomUUID(), body());
    expect(await new WebhookRetentionService(s.prisma).purgeExpired()).toEqual({
      purged: false,
      reason: 'no_retention_policy',
    });
    expect(s.db.webhook_deliveries.rows).toHaveLength(1);
  });

  it('GR-AC2 publishing writes the version the purge reads; a supersede adds the next', async () => {
    const s = setup();
    const publish = async (days: number) => {
      const d = await s.service.draft(DRAFTER, randomUUID(), body(days));
      await s.service.publish(APPROVER, randomUUID(), d.id);
    };
    await publish(3);
    await publish(5);
    await s.service.draft(DRAFTER, randomUUID(), body(7));
    expect(await currentRetentionPolicy(s.prisma)).toMatchObject({
      version: 2,
      outbox_retention_days: 5,
    });
    expect(
      s.db.webhook_retention_policies.rows.map((r) => r.outbox_retention_days),
    ).toEqual([3, 5]);
  });

  it('GR-AC2 refuses the drafter, an unnamed operator and the default port', async () => {
    const s = setup();
    const d = await s.service.draft(DRAFTER, randomUUID(), body());
    expect(await code(s.service.publish(DRAFTER, randomUUID(), d.id))).toBe(
      'GOVERNED_SELF_APPROVAL_REFUSED',
    );
    expect(
      await code(s.service.publish(randomUUID(), randomUUID(), d.id)),
    ).toBe('GOVERNED_OPERATOR_NOT_NAMED');
    expect(await code(s.service.list(randomUUID(), {}))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
    const unbound = new WebhookRetentionPoliciesService(
      new GovernedRecords(s.prisma),
    );
    expect(await code(unbound.draft(DRAFTER, randomUUID(), body()))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
    expect(s.db.webhook_retention_policies.rows).toEqual([]);
    expect((await s.service.list(DRAFTER, {})).items).toHaveLength(1);
  });

  it('GR-AC5 routes validate, apply a key once and are refused in a release', async () => {
    const s = setup();
    let actor = DRAFTER;
    const app: INestApplication = await governedApp(
      WebhookRetentionPoliciesController,
      [{ provide: WebhookRetentionPoliciesService, useValue: s.service }],
      () => ({ user: { sub: actor } }),
    );
    const http = () => request(app.getHttpServer());
    const key = randomUUID();
    const draft = (payload: object) =>
      http()
        .post('/webhook-retention-policies/drafts')
        .set('Idempotency-Key', key)
        .send(payload);
    await draft(body(0)).expect(400);
    await draft({ ...body(), decisionRef: ' ' }).expect(400);
    await draft({ outboxRetentionDays: 3 }).expect(400);
    const first = await draft(body()).expect(201);
    const again = await draft(body()).expect(201);
    expect(again.body).toEqual(first.body);
    actor = APPROVER;
    const { id } = first.body as { id: string };
    await http()
      .post(`/webhook-retention-policies/drafts/${id}/publication`)
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    await http().get('/webhook-retention-policies?limit=101').expect(400);
    await http().get('/webhook-retention-policies').expect(200);
    await app.close();
    expect(await servedInRelease(WebhookRetentionPoliciesController)).toEqual(
      [],
    );
  });
});
