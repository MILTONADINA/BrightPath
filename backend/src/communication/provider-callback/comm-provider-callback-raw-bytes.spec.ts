import { createHmac } from 'crypto';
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
import { SANDBOX_SIGNATURE_HEADER } from './comm-provider-status-verifier';
import {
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
    parseVerifiedCommProviderCallbackBody: jest.fn(
      actual.parseVerifiedCommProviderCallbackBody,
    ),
  };
});

/**
 * features/feature-55 FR-002 (line 60): "Signature verification MUST use the raw
 * bytes ... wrong signed bytes, key, account, environment, routing or an invalid
 * replay ... MUST deny before durable acceptance and MUST NOT reveal which check
 * failed." API Requirements (line 158): "... except the raw callback body, which is
 * verified before parsing."
 *
 * Driven over HTTP through the real bootstrap (configureApp: raw parser, global
 * validation pipe) so the order is proven by behaviour: the body parser/DTO
 * validation is counted, and a refused callback never reaches it. Mutation proof:
 * bind `@Body() body: CommProviderCallbackBodyDto` on the handler again and the
 * "no oracle" case fails (the global pipe answers 400 for malformed bytes).
 */

const ROUTE = `/api/v1/internal/communication/provider-callback/${PROVIDER}`;
const parseSpy = jest.mocked(bodyHelper.parseVerifiedCommProviderCallbackBody);

function seedIndeterminate(): Row {
  return {
    id: 'outbox-raw-1',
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
    provider_account_ref: 'sandbox-account-1',
    provider_reference: 'prov-ref-1',
    cost_minor: null,
    cost_currency: null,
    effect_id: '12121212-1212-4212-8212-121212121212',
    batch_intent_id: ENQUEUE_INTENT,
    not_before: null,
    released_at: null,
    created_at: new Date('2026-11-12T07:00:00.000Z'),
    updated_at: new Date('2026-11-12T07:00:00.000Z'),
  };
}

const sign = (bytes: Buffer): string =>
  createHmac('sha256', SECRET).update(bytes).digest('hex');

describe('communication status callback: raw bytes are verified before any parse', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  let row: Row;
  let events: Row[];

  beforeEach(async () => {
    const fake = buildFake();
    events = withProviderStatusTables(fake).events;
    row = seedIndeterminate();
    fake.outbox.push(row);
    const moduleRef = await Test.createTestingModule({
      controllers: [CommProviderCallbackController],
      providers: [
        {
          provide: CommProviderCallbackService,
          useValue: callbackService(fake),
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app, { skipCors: true });
    await app.init();
    parseSpy.mockClear();
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (bytes: Buffer, signature: string) =>
    request(app.getHttpServer())
      .post(ROUTE)
      .set('content-type', 'application/json')
      .set(SANDBOX_SIGNATURE_HEADER, signature)
      // A string is sent verbatim; superagent would JSON-encode a Buffer.
      .send(bytes.toString('utf8'));

  it('accepts a body whose signature verifies over its exact bytes, then parses it once', async () => {
    const bytes = Buffer.from(JSON.stringify(statusBody()));
    const res = await post(bytes, sign(bytes));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ outcome: 'applied' });
    expect(parseSpy).toHaveBeenCalledTimes(1);
    expect(row.state).toBe('accepted');
    expect(events).toHaveLength(1);
  });

  it('refuses the same bytes with one byte changed before any parse, and writes nothing', async () => {
    const bytes = Buffer.from(JSON.stringify(statusBody()));
    const signature = sign(bytes);
    const tampered = Buffer.from(bytes);
    const at = tampered.indexOf('accepted');
    tampered[at] = 'A'.charCodeAt(0);
    const res = await post(tampered, signature);
    expect(res.status).toBe(401);
    expect(parseSpy).not.toHaveBeenCalled();
    expect(row.state).toBe('indeterminate');
    expect(row.generation).toBe(3);
    expect(events).toHaveLength(0);
  });

  it('gives malformed JSON with a wrong signature the SAME refusal as well-formed JSON with a wrong signature (no oracle)', async () => {
    const wrong = sign(Buffer.from('signed-something-else'));
    const wellFormed = await post(
      Buffer.from(JSON.stringify(statusBody())),
      wrong,
    );
    const malformed = await post(Buffer.from('{"event_ref":"evt-1",'), wrong);
    const schemaInvalid = await post(
      Buffer.from(JSON.stringify({ ...statusBody(), extra: 'x' })),
      wrong,
    );
    expect(wellFormed.status).toBe(401);
    for (const res of [malformed, schemaInvalid]) {
      expect(res.status).toBe(wellFormed.status);
      expect(res.body).toEqual(wellFormed.body);
    }
    expect(parseSpy).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });

  it('gives a correctly signed but malformed body the same refusal, after verification', async () => {
    const wrong = sign(Buffer.from('signed-something-else'));
    const unsigned = await post(
      Buffer.from(JSON.stringify(statusBody())),
      wrong,
    );
    const bytes = Buffer.from('{"event_ref":"evt-1",');
    const res = await post(bytes, sign(bytes));
    expect(res.status).toBe(401);
    expect(res.body).toEqual(unsigned.body);
    expect(parseSpy).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(0);
  });

  it('a replay of the same signed bytes is not applied again: no second event, no second transition', async () => {
    const bytes = Buffer.from(JSON.stringify(statusBody()));
    const first = await post(bytes, sign(bytes));
    const generation = row.generation;
    const replay = await post(bytes, sign(bytes));
    expect(first.body).toEqual({ outcome: 'applied' });
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ outcome: 'replayed' });
    expect(row.generation).toBe(generation);
    expect(events).toHaveLength(1);
  });
});
