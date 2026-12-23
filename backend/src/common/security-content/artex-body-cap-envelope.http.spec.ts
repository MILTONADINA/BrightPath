import 'reflect-metadata';
import {
  BadRequestException,
  Controller,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { request as sendHttp, type IncomingHttpHeaders } from 'node:http';
import { createConnection } from 'node:net';
import request from 'supertest';
import { configureApp } from '../../app-setup';
import { ErrorCode } from '../errors/error-codes';
import {
  ERROR_ENVELOPE_VERSION,
  registryEntryFor,
} from '../errors/error-contract.registry';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { DEFAULT_JSON_BODY_CAP_BYTES } from './body-cap.middleware';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

/**
 * SEC-030 and the SEC-028 payload-code extension (CTO deduplication accepted).
 * BP-ERROR-CONTRACT-001 FR-001..003 / SECURITY_SPEC section 4.
 *
 * Real configureApp, parsers and global filter; only the domain endpoint is a
 * spy. No AppModule, database, provider, credentials or staging reconfiguration.
 * The malformed-URL rejection observed at the proxy is not emulated here.
 */
const reached = jest.fn();
const route = '/api/v1/auth/web-session/login';
const correlationId = 'artex-correlation-20261207';
const oversized = JSON.stringify({
  s: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES),
});

@Controller('auth/web-session')
class BodyCapEnvelopeProbeController {
  @Post('login')
  login(): never {
    reached();
    throw new BadRequestException('Body-cap probe reached its handler');
  }
}

function expectCompleteError(body: unknown, code: string): void {
  expect(body).toMatchObject({
    success: false,
    data: null,
    error: {
      code,
      message: expect.any(String),
      message_key: expect.any(String),
      correlation_id: expect.stringMatching(/^[A-Za-z0-9-]{8,64}$/),
      request_id: expect.stringMatching(/^[A-Za-z0-9-]{8,64}$/),
      envelope_version: ERROR_ENVELOPE_VERSION,
      retryable: expect.any(Boolean),
      retryability: expect.any(String),
      reconciliation: expect.any(String),
      client_transition: expect.any(String),
    },
    meta: {
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      path: expect.any(String),
      method: expect.any(String),
    },
  });
}

describe('ARTEX T01 body-cap HTTP error contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const ref = await Test.createTestingModule({
      controllers: [BodyCapEnvelopeProbeController],
    }).compile();
    app = ref.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => reached.mockClear());

  it('control: malformed JSON reaches the canonical filter before the domain handler', async () => {
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'application/json')
      .set('X-Request-Id', correlationId)
      .send('{bad')
      .expect(400);

    expect(reached).not.toHaveBeenCalled();
    expectCompleteError(res.body, 'BAD_REQUEST');
    expect(res.headers['x-request-id']).toBe(correlationId);
    expect(res.body).toMatchObject({
      error: { correlation_id: correlationId, request_id: correlationId },
    });
  });

  it('SEC-030: a 413 carries the complete canonical envelope', async () => {
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'application/json')
      .send(oversized)
      .expect(413);

    expect(reached).not.toHaveBeenCalled();
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.text).not.toContain('xxxx');
    expectCompleteError(res.body, ErrorCode.SECURITY_PAYLOAD_TOO_LARGE);
    expect(res.headers['x-request-id']).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(res.body).toMatchObject({
      error: {
        correlation_id: res.headers['x-request-id'],
        request_id: res.headers['x-request-id'],
      },
      meta: { path: route, method: 'POST' },
    });
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('SEC-030: chunked bodies without Content-Length obey the streaming cap', async () => {
    const res = await new Promise<{
      status: number | undefined;
      headers: IncomingHttpHeaders;
      body: unknown;
    }>((resolve, reject) => {
      void app.getUrl().then((base) => {
        const req = sendHttp(
          `${base}${route}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Request-Id': correlationId,
            },
          },
          (response) => {
            const chunks: Buffer[] = [];
            response.on('data', (chunk: Buffer) => chunks.push(chunk));
            response.on('error', reject);
            response.on('end', () => {
              try {
                resolve({
                  status: response.statusCode,
                  headers: response.headers,
                  body: JSON.parse(Buffer.concat(chunks).toString()),
                });
              } catch (error) {
                reject(error);
              }
            });
          },
        );
        req.on('error', reject);
        expect(req.hasHeader('Content-Length')).toBe(false);
        req.write(oversized.slice(0, DEFAULT_JSON_BODY_CAP_BYTES));
        req.end(oversized.slice(DEFAULT_JSON_BODY_CAP_BYTES));
      }, reject);
    });
    expect(res.status).toBe(413);
    expectCompleteError(res.body, ErrorCode.SECURITY_PAYLOAD_TOO_LARGE);
    expect(res.headers['x-request-id']).toBe(correlationId);
    expect(reached).not.toHaveBeenCalled();
  });

  it('the unchanged exact byte cap admits a valid body', async () => {
    const body = JSON.stringify({
      s: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES - 8),
    });
    expect(Buffer.byteLength(body)).toBe(DEFAULT_JSON_BODY_CAP_BYTES);
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'application/json')
      .send(body)
      .expect(400);
    expect(reached).toHaveBeenCalledTimes(1);
    expectCompleteError(res.body, 'BAD_REQUEST');
  });

  it('SEC-030: a 413 preserves one correlation id in body and header', async () => {
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'application/json')
      .set('X-Request-Id', correlationId)
      .send(oversized)
      .expect(413);

    expect(reached).not.toHaveBeenCalled();
    expect(res.headers['x-request-id']).toBe(correlationId);
    expect(res.body).toMatchObject({
      error: { correlation_id: correlationId, request_id: correlationId },
    });
  });

  it('SEC-028 extension: the emitted 413 code has a registry binding', async () => {
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'application/json')
      .send(oversized)
      .expect(413);

    expect(reached).not.toHaveBeenCalled();
    expect(res.body).toMatchObject({
      error: { code: ErrorCode.SECURITY_PAYLOAD_TOO_LARGE },
    });
    expect(
      registryEntryFor(ErrorCode.SECURITY_PAYLOAD_TOO_LARGE),
    ).toMatchObject({
      status: 413,
      message_key: 'error.security.payload_too_large',
      details: [],
      retryability: 'after_user_action',
      reconciliation: 'none',
      client_transition: 'show_field_errors',
      disclosure: 'opaque',
    });
    expect(res.body).toMatchObject({
      error: {
        message_key: 'error.security.payload_too_large',
        retryable: false,
        retryability: 'after_user_action',
        reconciliation: 'none',
        client_transition: 'show_field_errors',
      },
    });
  });

  it.each(['application/x-www-form-urlencoded', 'application/problem+json'])(
    'SEC-030: %s obeys the same cap and complete error contract',
    async (type) => {
      const res = await request(app.getHttpServer())
        .post(route)
        .set('Content-Type', type)
        .set('X-Request-Id', correlationId)
        .send(
          type.includes('json')
            ? oversized
            : `s=${'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES)}`,
        )
        .expect(413);
      expectCompleteError(res.body, ErrorCode.SECURITY_PAYLOAD_TOO_LARGE);
      expect(res.headers['x-request-id']).toBe(correlationId);
      expect(reached).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['Content-Type', 'application/json; charset=iso-8859-1'],
    ['Content-Encoding', 'unsupported-probe'],
  ])(
    'parser refusal: unsupported %s retains 415 and the canonical envelope',
    async (header, value) => {
      const res = await request(app.getHttpServer())
        .post(route)
        .set('Content-Type', 'application/json')
        .set(header, value)
        .set('X-Request-Id', correlationId)
        .send('{"s":"private-probe-value"}')
        .expect(415);
      expectCompleteError(
        res.body,
        ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
      );
      expect(res.body.error).toMatchObject({
        message_key: 'error.security.content_type_unsupported',
        retryable: false,
        retryability: 'after_user_action',
        reconciliation: 'none',
        client_transition: 'show_field_errors',
      });
      expect(res.headers['x-request-id']).toBe(correlationId);
      expect(res.text).not.toContain('private-probe-value');
      expect(res.text).not.toContain(value);
      expect(reached).not.toHaveBeenCalled();
    },
  );

  it('an unhandled media type remains a pass-through, not a new blanket refusal', async () => {
    const res = await request(app.getHttpServer())
      .post(route)
      .set('Content-Type', 'text/plain')
      .send('plain')
      .expect(400);
    expect(reached).toHaveBeenCalledTimes(1);
    expectCompleteError(res.body, 'BAD_REQUEST');
  });

  it('a long URI admitted by the listener still receives the application 404 envelope', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/${'u'.repeat(4096)}`)
      .set('X-Request-Id', correlationId)
      .expect(404);
    expectCompleteError(res.body, 'NOT_FOUND');
    expect(res.headers['x-request-id']).toBe(correlationId);
    expect(reached).not.toHaveBeenCalled();
  });

  it.each(['URI', 'header'])(
    'listener-owned oversized %s is outside the application envelope',
    async (part) => {
      // Read the complete listener refusal through EOF on a dedicated socket,
      // independently of Supertest's HTTP-client connection lifecycle.
      const base = new URL(await app.getUrl());
      const wire = await new Promise<string>((resolve, reject) => {
        const socket = createConnection({
          host: base.hostname,
          port: Number(base.port),
        });
        let reply = '';
        socket.setTimeout(5000, () =>
          socket.destroy(new Error('Listener refusal timed out')),
        );
        socket.on('error', reject);
        socket.on('data', (chunk: Buffer) => {
          reply += chunk.toString();
        });
        socket.on('end', () => {
          resolve(reply);
          socket.destroy();
        });
        socket.on('close', () => {
          if (!reply.includes('\r\n\r\n'))
            reject(new Error('Listener closed without a complete response'));
        });
        socket.on('connect', () => {
          const path = part === 'URI' ? `/${'u'.repeat(32 * 1024)}` : route;
          const extra =
            part === 'header'
              ? `X-Oversized-Probe: ${'h'.repeat(32 * 1024)}\r\n`
              : '';
          socket.write(
            `GET ${path} HTTP/1.1\r\nHost: localhost\r\n${extra}Connection: close\r\n\r\n`,
          );
        });
      });
      const [head, text] = wire.split('\r\n\r\n');
      expect(head.split('\r\n')[0]).toBe(
        'HTTP/1.1 431 Request Header Fields Too Large',
      );
      const res = {
        headers: Object.fromEntries(
          head
            .split('\r\n')
            .slice(1)
            .map((line) => {
              const colon = line.indexOf(':');
              return [
                line.slice(0, colon).toLowerCase(),
                line.slice(colon + 1),
              ];
            }),
        ),
        text,
      };
      expect(res.headers['x-request-id']).toBeUndefined();
      expect(res.headers['content-type']).toBeUndefined();
      expect(res.text).toBe('');
      expect(reached).not.toHaveBeenCalled();
    },
  );
});
