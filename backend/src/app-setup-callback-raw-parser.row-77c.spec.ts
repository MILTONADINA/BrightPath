import { gzipSync } from 'zlib';
import { Controller, Post, Req, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';
import { configureApp } from './app-setup';
import { LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES } from './integrations/lms-video-webhook.helper';

// features/feature-55 FR-002 (triage row 77 part c): every signed provider
// callback prefix keeps its exact wire bytes and gives a body the parser cannot
// accept (oversized, encoded, aborted) the SAME refusal path as a wrong
// signature: the parser never answers 413/415/400 itself, no Content-Encoding is
// decoded, and the handler sees no body. The stub handlers below stand where the
// verifying services stand; they report what the real bootstrap handed them.
function bodyReport(req: Request) {
  return {
    isBuffer: Buffer.isBuffer(req.body),
    length: Buffer.isBuffer(req.body) ? req.body.length : null,
  };
}

@Controller('integrations/callbacks')
class CallbacksStub {
  @Post('receipts/replay')
  receipts(@Req() req: Request) {
    return { json: typeof req.body === 'object' && !Buffer.isBuffer(req.body) };
  }
  @Post(':operation')
  receive(@Req() req: Request) {
    return bodyReport(req);
  }
}

@Controller('payments/providers')
class PaymentProvidersStub {
  @Post(':operation/callbacks')
  receive(@Req() req: Request) {
    return bodyReport(req);
  }
}

@Controller('integrations/video/webhooks')
class VideoWebhookStub {
  @Post(':account')
  receive(@Req() req: Request) {
    return bodyReport(req);
  }
}

const ROUTES: Array<[string, string, number]> = [
  [
    '/api/v1/integrations/callbacks/provider.op',
    'integrations callbacks',
    64 * 1024,
  ],
  ['/api/v1/payments/providers/op-1/callbacks', 'payment providers', 64 * 1024],
  [
    '/api/v1/integrations/video/webhooks/acct-1',
    'video webhooks',
    LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES,
  ],
];

describe('signed provider callback prefixes keep raw bytes and refuse uniformly (row 77c)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  const original = process.env;

  beforeAll(async () => {
    process.env = {
      ...original,
      TRUST_PROXY_HOPS: '0',
      API_PUBLIC_URL: 'https://api.example.test',
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [CallbacksStub, PaymentProvidersStub, VideoWebhookStub],
    }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app, { skipCors: true });
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    process.env = original;
  });

  const post = (
    route: string,
    body: Buffer,
    headers: Record<string, string> = {},
  ) =>
    request(app.getHttpServer())
      .post(route)
      .set('content-type', 'application/octet-stream')
      .set(headers)
      .send(body);

  it.each(ROUTES)(
    '%s (%s): hands the handler the exact wire bytes',
    async (route) => {
      const bytes = Buffer.from('{"event":"x"}');
      const res = await post(route, bytes);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ isBuffer: true, length: bytes.length });
    },
  );

  it.each(ROUTES)(
    '%s (%s): an oversized body is not answered by the parser (no 413), the handler sees no body',
    async (route, _name, limit) => {
      const res = await post(route, Buffer.alloc(limit + 1, 0x61));
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ isBuffer: false, length: null });
    },
  );

  it.each(ROUTES)(
    '%s (%s): a Content-Encoding body is never decoded and is not answered by the parser (no 415)',
    async (route) => {
      const res = await post(route, gzipSync(Buffer.from('{"event":"x"}')), {
        'content-encoding': 'gzip',
      });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ isBuffer: false, length: null });
    },
  );

  it('operator routes under integrations/callbacks/receipts keep ordinary JSON parsing', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/integrations/callbacks/receipts/replay')
      .send({ a: 1 });
    expect(res.body).toEqual({ json: true });
  });
});
