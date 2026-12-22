import { createHmac } from 'crypto';
import { gzipSync } from 'zlib';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../app-setup';
import {
  ENQUEUE_INTENT,
  LINK_A,
  SCHOOL,
  TENANT,
  buildFake,
  type Row,
} from '../outbox/comm-outbox-fake.spec-helper';
import * as bodyHelper from './comm-provider-callback-body.helper';
import { CommProviderCallbackController } from './comm-provider-callback.controller';
import { CommProviderCallbackService } from './comm-provider-callback.service';
import {
  ListedProviderStatusVerifiers,
  SANDBOX_SIGNATURE_HEADER,
  SandboxHmacStatusVerifier,
} from './comm-provider-status-verifier';
import {
  ACCOUNT,
  PROVIDER,
  SECRET,
  callbackService,
  statusBody,
  withProviderStatusTables,
} from './comm-provider-status-fake.spec-helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '0';
process.env.API_PUBLIC_URL = 'https://api.example.test';

jest.mock('./comm-provider-callback-body.helper', () => {
  const actual = jest.requireActual<typeof bodyHelper>(
    './comm-provider-callback-body.helper',
  );
  return {
    ...actual,
    exactCallbackBytes: jest.fn(actual.exactCallbackBytes),
  };
});
const bytesSpy = jest.mocked(bodyHelper.exactCallbackBytes);

/**
 * Independent verification (docs/evidence/provider-callback-contradictions-
 * verification-20261128.md). features/feature-55 FR-002: every verification
 * failure "MUST deny before durable acceptance and MUST NOT reveal which check
 * failed"; API Requirements: "a raw-body parser on those routes only".
 *
 * Driven over HTTP through the real configureApp. A recording database double
 * proves that no refused variant touches the database at all.
 */

const ROUTE = `/api/v1/internal/communication/provider-callback/${PROVIDER}`;
const OTHER_TENANT = '12345678-1234-4234-8234-123456789abc';
const OTHER_ACCOUNT = 'sandbox-account-2';
const OTHER_SECRET = Buffer.alloc(32, 9);

const sign = (bytes: Buffer, secret: Buffer = SECRET): string =>
  createHmac('sha256', secret).update(bytes).digest('hex');

/** Every property read on this double is recorded; any call throws. */
function recordingPrisma(calls: string[]): object {
  return new Proxy(
    {},
    {
      get(_t, prop) {
        calls.push(String(prop));
        return new Proxy(() => undefined, {
          get(_f, inner) {
            calls.push(`${String(prop)}.${String(inner)}`);
            return () => {
              throw new Error('database touched');
            };
          },
          apply() {
            throw new Error('database touched');
          },
        });
      },
    },
  );
}

async function appWith(service: CommProviderCallbackService) {
  const moduleRef = await Test.createTestingModule({
    controllers: [CommProviderCallbackController],
    providers: [{ provide: CommProviderCallbackService, useValue: service }],
  }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app, { skipCors: true });
  await app.init();
  return app;
}

function outboxRow(overrides: Row = {}): Row {
  return {
    id: 'outbox-a',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    channel: 'sms',
    purpose: 'guardian_messaging',
    recipient_relationship_id: LINK_A,
    body: 'Meeting at 9 tomorrow',
    reserved_segments: 1,
    state: 'indeterminate',
    suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
    generation: 3,
    delivery_state: null,
    provider: PROVIDER,
    provider_account_ref: ACCOUNT,
    provider_reference: 'prov-ref-1',
    cost_minor: null,
    cost_currency: null,
    effect_id: '12121212-1212-4212-8212-121212121212',
    batch_intent_id: ENQUEUE_INTENT,
    not_before: null,
    released_at: null,
    created_at: new Date('2026-11-12T07:00:00.000Z'),
    updated_at: new Date('2026-11-12T07:00:00.000Z'),
    ...overrides,
  };
}

describe('communication status callback: every refusal is identical and touches no database', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  let calls: string[];

  beforeEach(async () => {
    calls = [];
    app = await appWith(
      new CommProviderCallbackService(
        recordingPrisma(calls) as never,
        new ListedProviderStatusVerifiers([
          new SandboxHmacStatusVerifier(PROVIDER, ACCOUNT, SECRET, true),
        ]),
      ),
    );
  });

  afterEach(async () => {
    await app.close();
  });

  const send = (
    path: string,
    body: string | Buffer,
    headers: Record<string, string>,
  ) => {
    const req = request(app.getHttpServer()).post(path);
    for (const [k, v] of Object.entries(headers)) req.set(k, v);
    return req.send(body);
  };

  it('answers missing, wrong, other-account, invalid-body, unknown-account, unknown-provider, wrong-type, oversized and re-encoded deliveries with one 401 body', async () => {
    const good = Buffer.from(JSON.stringify(statusBody()));
    const json = { 'content-type': 'application/json' };
    const otherAccount = Buffer.from(
      JSON.stringify(statusBody({ account_ref: OTHER_ACCOUNT })),
    );
    const invalid = Buffer.from(
      JSON.stringify({ ...statusBody(), status: '<script>x</script>' }),
    );
    const oversized = Buffer.from(
      JSON.stringify({ ...statusBody(), cost: 'x'.repeat(70 * 1024) }),
    );
    const variants = {
      missing: () => send(ROUTE, good.toString('utf8'), json),
      wrong: () =>
        send(ROUTE, good.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(Buffer.from('other')),
        }),
      otherAccountKey: () =>
        send(ROUTE, good.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(good, OTHER_SECRET),
        }),
      signedInvalidBody: () =>
        send(ROUTE, invalid.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(invalid),
        }),
      signedUnknownAccount: () =>
        send(ROUTE, otherAccount.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(otherAccount),
        }),
      unknownProvider: () =>
        send(`${ROUTE}-x`, good.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(good),
        }),
      wrongContentType: () =>
        send(ROUTE, good.toString('utf8'), {
          'content-type': 'text/plain',
          [SANDBOX_SIGNATURE_HEADER]: sign(Buffer.from('other')),
        }),
      oversizedSigned: () =>
        send(ROUTE, oversized.toString('utf8'), {
          ...json,
          [SANDBOX_SIGNATURE_HEADER]: sign(oversized),
        }),
      unsupportedEncoding: () =>
        send(ROUTE, good, {
          'content-type': 'application/octet-stream',
          'content-encoding': 'x-unknown',
          [SANDBOX_SIGNATURE_HEADER]: sign(good),
        }),
    };
    const baseline = await variants.wrong();
    expect(baseline.status).toBe(401);
    for (const [name, run] of Object.entries(variants)) {
      const res = await run();
      expect({ name, status: res.status, body: res.body }).toEqual({
        name,
        status: baseline.status,
        body: baseline.body,
      });
      expect(JSON.stringify(res.body)).not.toContain('script');
    }
    expect(calls).toEqual([]);
  });

  it('verifies the bytes on the wire: a gzip-encoded body signed over its decoded form is refused', async () => {
    const good = Buffer.from(JSON.stringify(statusBody()));
    const res = await send(ROUTE, gzipSync(good), {
      // octet-stream: superagent sends a Buffer verbatim (JSON would re-encode it).
      'content-type': 'application/octet-stream',
      'content-encoding': 'gzip',
      [SANDBOX_SIGNATURE_HEADER]: sign(good),
    });
    expect(res.status).toBe(401);
    // Declared JSON: no later parser (global express.json, Nest rawBody
    // capture) may decode the refused encoded body either.
    const asJson = await request(app.getHttpServer())
      .post(ROUTE)
      .set('content-type', 'application/json')
      .set('content-encoding', 'gzip')
      .set(SANDBOX_SIGNATURE_HEADER, sign(good))
      .serialize((b: unknown) => b as string)
      .send(gzipSync(good) as never);
    expect(asJson.status).toBe(401);
    expect(asJson.body).toEqual(res.body);
    // ...and the refused body was never decoded and parsed as JSON on the way.
    const seen = bytesSpy.mock.calls.at(-1)?.[0];
    expect(seen?.body).toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('keeps ordinary JSON parsing for other routes (the raw parser is scoped)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/internal/communication/other')
      .set('content-type', 'application/json')
      .send('{"a":');
    expect(res.status).toBe(400);
  });
});

describe('communication status callback: tenant binding and replay over HTTP', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  let rowA: Row;
  let rowB: Row;
  let events: Row[];

  beforeEach(async () => {
    const fake = buildFake();
    events = withProviderStatusTables(fake).events;
    rowA = outboxRow();
    rowB = outboxRow({
      id: 'outbox-b',
      tenant_id: OTHER_TENANT,
      provider_account_ref: OTHER_ACCOUNT,
      effect_id: '34343434-3434-4434-8434-343434343434',
    });
    fake.outbox.push(rowA, rowB);
    app = await appWith(callbackService(fake));
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (bytes: Buffer) =>
    request(app.getHttpServer())
      .post(ROUTE)
      .set('content-type', 'application/json')
      .set(SANDBOX_SIGNATURE_HEADER, sign(bytes))
      .send(bytes.toString('utf8'));

  it("account A's valid callback for a provider reference both tenants hold changes only tenant A's message", async () => {
    const bytes = Buffer.from(JSON.stringify(statusBody()));
    const res = await post(bytes);
    expect(res.body).toEqual({ outcome: 'applied' });
    expect(rowA.state).toBe('accepted');
    expect(rowB.state).toBe('indeterminate');
    expect(rowB.generation).toBe(3);
    expect(events.map((e) => e.tenant_id)).toEqual([TENANT]);
  });

  it("account A cannot reach tenant B's message through B's echoed effect id", async () => {
    const bytes = Buffer.from(
      JSON.stringify(
        statusBody({
          provider_reference: null,
          client_reference: String(rowB.effect_id),
        }),
      ),
    );
    const res = await post(bytes);
    expect(res.body).toEqual({ outcome: 'recorded' });
    expect(rowB.state).toBe('indeterminate');
    expect(rowB.generation).toBe(3);
  });

  it('a replay with the same event id and the same bytes is not applied twice', async () => {
    const bytes = Buffer.from(JSON.stringify(statusBody()));
    await post(bytes);
    const generation = rowA.generation;
    const replay = await post(bytes);
    expect(replay.body).toEqual({ outcome: 'replayed' });
    expect(rowA.generation).toBe(generation);
    expect(events).toHaveLength(1);
  });

  it('a replay with the same event id and a DIFFERENT body is never applied (answered as replayed, not refused)', async () => {
    const first = Buffer.from(
      JSON.stringify(statusBody({ status: 'accepted' })),
    );
    await post(first);
    const generation = rowA.generation;
    const conflicting = Buffer.from(
      JSON.stringify(statusBody({ status: 'delivered' })),
    );
    const replay = await post(conflicting);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ outcome: 'replayed' });
    expect(rowA.generation).toBe(generation);
    expect(rowA.delivery_state).toBeNull();
    expect(events).toHaveLength(1);
    expect(events[0].status).toBe('accepted');
  });
});
