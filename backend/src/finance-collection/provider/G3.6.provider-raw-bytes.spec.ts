import { createHash, createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import * as express from 'express';
import request from 'supertest';
import { configureApp } from '../../app-setup';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { ProviderAdmissionService } from './provider-admission.service';
import { ProviderCallbackService } from './provider-callback.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  SandboxProviderAdapter,
} from './provider-sandbox.adapter';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.API_PUBLIC_URL = 'https://api.example.test';

/**
 * PREFLIGHT G3.6 / SECURITY_SPEC section 1.4: signed provider payloads are
 * never silently rewritten before verification. The bootstrap's real
 * middleware chain is replayed in a real express app so the bytes a handler
 * sees are proven identical to the bytes on the wire, and the signature is
 * proven to hold only over those exact bytes.
 */
const SIGNING_KEY = Buffer.from('g36-sandbox-signing-key-fixture');
const NOW_SECONDS = 1_800_000_000;
/** Whitespace, key order, escapes and a non-ASCII character a re-serialiser would change. */
const WIRE = Buffer.from(
  '{ "status":"succeeded",\n  "event_id" : "evt-g36",  "account_ref":"acct-g36",' +
    ' "amount":"10.50", "note":"caf\\u00e9 \u00e9", "dup":1, "dup":2 }\n',
  'utf8',
);
const RAW_PREFIXES = [
  '/api/v1/integrations/sandbox/attendance',
  '/api/v1/payments/providers/op-g36/callbacks',
  '/api/v1/integrations/callbacks/op-g36',
  '/api/v1/internal/communication/provider-callback/sandbox',
  '/api/v1/integrations/video/webhooks/acct-g36',
];

const sha256 = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

function sign(bytes: Buffer, timestamp: number): string {
  return createHmac('sha256', SIGNING_KEY)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`), bytes]))
    .digest('hex');
}

/** The real bootstrap middleware, in order, mounted on a real express app. */
function bootstrapMiddlewareApp(): express.Express {
  const recorded: unknown[][] = [];
  const fake = Object.assign(Object.create(null) as INestApplication, {
    getHttpAdapter: () => ({ getInstance: () => ({ set: () => undefined }) }),
    use: (...args: unknown[]) => {
      recorded.push(args);
      return fake;
    },
    useGlobalInterceptors: () => fake,
    useGlobalPipes: () => fake,
    setGlobalPrefix: () => fake,
    enableCors: () => undefined,
  });
  configureApp(fake, { skipCors: true });
  const app = express.default();
  for (const args of recorded) {
    const [first, ...rest] = args;
    if (typeof first === 'string')
      app.use(first, ...(rest as express.RequestHandler[]));
    else app.use(...(args as express.RequestHandler[]));
  }
  app.post(/.*/, (req, res) => {
    const body: unknown = req.body;
    res.json({
      buffer: Buffer.isBuffer(body),
      digest: Buffer.isBuffer(body) ? sha256(body) : null,
    });
  });
  return app;
}

const ORIGINAL_ENV = process.env;
beforeEach(() => {
  process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
  process.env.TRUST_PROXY_HOPS = '1';
  delete process.env.SWAGGER_EXPORT;
});
afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('G3.6 provider callback bodies reach the handler as the exact wire bytes', () => {
  it.each(RAW_PREFIXES.map((p) => [p]))(
    'POST %s keeps a Buffer byte-identical to the request',
    async (path) => {
      const res = await request(bootstrapMiddlewareApp())
        .post(path)
        .set('content-type', 'application/json')
        // A string is sent verbatim; superagent would JSON-encode a Buffer.
        .send(WIRE.toString('utf8'));
      expect(res.body).toEqual({ buffer: true, digest: sha256(WIRE) });
    },
  );

  it('parses an ordinary JSON route (control): the raw parser is scoped to the signed prefixes only', async () => {
    const res = await request(bootstrapMiddlewareApp())
      .post('/api/v1/integrations/callbacks/receipts/op-g36')
      .set('content-type', 'application/json')
      // A string is sent verbatim; superagent would JSON-encode a Buffer.
      .send(WIRE.toString('utf8'));
    expect(res.body).toEqual({ buffer: false, digest: null });
  });
});

describe('G3.6 the provider signature holds only over the exact raw bytes', () => {
  const adapter = new SandboxProviderAdapter(
    'sandbox-g36',
    SIGNING_KEY,
    () => Promise.reject(new Error('not used')),
    () => NOW_SECONDS * 1000,
  );
  const admission = {} as ProviderOperationAdmission;
  const headers = (bytes: Buffer) => ({
    [SANDBOX_SIGNATURE_HEADER]: sign(bytes, NOW_SECONDS),
    [SANDBOX_TIMESTAMP_HEADER]: String(NOW_SECONDS),
  });

  it('verifies the wire bytes it was signed over', () => {
    expect(
      adapter.verifyCallback(WIRE, headers(WIRE), admission),
    ).toMatchObject({
      verified: true,
      event: {
        provider_event_id: 'evt-g36',
        account_ref: 'acct-g36',
        status: 'succeeded',
      },
    });
  });

  it('refuses the same payload re-serialised from parsed JSON, so a rewrite can never verify', () => {
    const reserialised = Buffer.from(
      JSON.stringify(JSON.parse(WIRE.toString('utf8'))),
    );
    expect(reserialised.equals(WIRE)).toBe(false);
    expect(
      adapter.verifyCallback(reserialised, headers(WIRE), admission),
    ).toEqual({
      verified: false,
      reason_class: 'signature_invalid',
    });
  });

  it('refuses a body differing from the signed bytes by one trailing byte', () => {
    const extended = Buffer.concat([WIRE, Buffer.from(' ')]);
    expect(adapter.verifyCallback(extended, headers(WIRE), admission)).toEqual({
      verified: false,
      reason_class: 'signature_invalid',
    });
  });
});

describe('G3.6 the callback service accepts only raw bytes, never a parsed body', () => {
  it.each([
    ['a parsed JSON object', JSON.parse(WIRE.toString('utf8')) as unknown],
    ['a string', WIRE.toString('utf8')],
    ['an empty buffer', Buffer.alloc(0)],
  ])(
    'rejects %s before any admission lookup or verification',
    async (_label, body) => {
      const find = jest.fn();
      const admissions = Object.assign(
        Object.create(
          ProviderAdmissionService.prototype,
        ) as ProviderAdmissionService,
        { find },
      );
      const service = new ProviderCallbackService(
        {} as PrismaService,
        admissions,
      );
      await expect(
        service.receive('op-g36', body, {}),
      ).resolves.toBeUndefined();
      expect(find).not.toHaveBeenCalled();
    },
  );
});
