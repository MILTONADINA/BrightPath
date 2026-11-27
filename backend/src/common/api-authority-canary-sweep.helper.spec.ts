import {
  Controller,
  ForbiddenException,
  Get,
  Logger,
  Post,
  UseGuards,
  type CanActivate,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import {
  sweepApiAuthorityCanaries,
  type ApiAuthorityCanary,
} from './api-authority-canary-sweep.helper';
import { scrubLogText } from './log-redaction.util';
import type { SentryService } from './monitoring/sentry.service';

const COOKIE_CANARY = 'canary-session-handle-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const BEARER_CANARY = 'canary-provider-bearer-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const CSRF_CANARY = 'canary-csrf-value-ccccccccccccccccccccccccccccccc';
const QUERY_CANARY = 'canary-query-credential-dddddddddddddddddddddd';
const CANARIES: ApiAuthorityCanary[] = [
  { label: 'session-handle', value: COOKIE_CANARY },
  { label: 'provider-bearer', value: BEARER_CANARY },
  { label: 'csrf-value', value: CSRF_CANARY },
  { label: 'query-credential', value: QUERY_CANARY },
];

class DenyGuard implements CanActivate {
  canActivate(): boolean {
    throw new ForbiddenException('Web session request refused');
  }
}

@Controller('canary')
class ApiAuthorityCanaryController {
  @Get('ok')
  ok() {
    return { ok: true };
  }

  @Post('denied')
  @UseGuards(DenyGuard)
  denied() {
    return { ok: true };
  }

  @Get('boom')
  boom(): never {
    throw new Error('unexpected failure');
  }
}

describe('FR-007 credential canaries stay out of logs, error reports, URLs and responses', () => {
  let app: INestApplication;
  const logs: string[] = [];
  const reports: string[] = [];

  beforeAll(async () => {
    const capture = (...args: unknown[]) => {
      logs.push(args.map((arg) => String(arg)).join(' '));
    };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(capture);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(capture);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(capture);
    const sentry = {
      captureException: (
        exception: unknown,
        extras?: Record<string, unknown>,
      ) => {
        reports.push(JSON.stringify({ message: String(exception), extras }));
      },
    } as unknown as SentryService;
    const moduleRef = await Test.createTestingModule({
      controllers: [ApiAuthorityCanaryController],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalInterceptors(new LoggingInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter(sentry));
    await app.init();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  const bodies: string[] = [];
  const headers: string[] = [];
  const urls: string[] = [];

  async function probe(method: 'get' | 'post', path: string) {
    const res = await request(app.getHttpServer())
      [method](`${path}?access_token=${QUERY_CANARY}`)
      .set('Cookie', `__Host-bp_session=${COOKIE_CANARY}`)
      .set('Authorization', `Bearer ${BEARER_CANARY}`)
      .set('x-bp-csrf', CSRF_CANARY)
      .set('X-Request-Id', 'req-canary-probe');
    bodies.push(JSON.stringify(res.body) + res.text);
    headers.push(JSON.stringify(res.headers));
    urls.push(
      String(res.headers.location ?? ''),
      String(res.headers.link ?? ''),
    );
    return res;
  }

  it('FR-007 a success, a guard denial and an unexpected failure leak no canary anywhere', async () => {
    expect((await probe('get', '/canary/ok')).status).toBe(200);
    expect((await probe('post', '/canary/denied')).status).toBe(403);
    expect((await probe('get', '/canary/boom')).status).toBe(500);

    expect(logs.length).toBeGreaterThan(0);
    expect(reports.length).toBeGreaterThan(0);
    expect(
      sweepApiAuthorityCanaries(
        {
          log: logs,
          error_report: reports,
          url: urls,
          response_body: bodies,
          response_header: headers,
        },
        CANARIES,
      ),
    ).toEqual([]);
  });

  it('SC-004 the sweep detects a seeded leak on each surface and names only the label', () => {
    const leaked = sweepApiAuthorityCanaries(
      {
        log: [`request failed for ${COOKIE_CANARY}`],
        error_report: [JSON.stringify({ header: `Bearer ${BEARER_CANARY}` })],
        url: [`https://x/cb?t=${encodeURIComponent(QUERY_CANARY)}`],
        response_body: [Buffer.from(CSRF_CANARY).toString('base64')],
        response_header: [`set-cookie: __Host-bp_session=${COOKIE_CANARY}`],
      },
      CANARIES,
    );
    expect(leaked.map((f) => `${f.surface}:${f.canary}`).sort()).toEqual([
      'error_report:provider-bearer',
      'log:session-handle',
      'response_body:csrf-value',
      'response_header:session-handle',
      'url:query-credential',
    ]);
    for (const finding of leaked) {
      expect(JSON.stringify(finding)).not.toMatch(/canary-[a-z-]+-[a-d]{10}/);
    }
  });

  it('FR-007 the log scrubber removes a Bearer credential and a token query value', () => {
    const scrubbed = scrubLogText(
      `GET /x?access_token=${QUERY_CANARY} Authorization: Bearer ${BEARER_CANARY}`,
    );
    expect(sweepApiAuthorityCanaries({ log: [scrubbed] }, CANARIES)).toEqual(
      [],
    );
  });
});
