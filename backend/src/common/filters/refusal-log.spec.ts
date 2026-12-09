/**
 * AE-U2 / INV-SEC-124: rate-limit and budget refusals reach the backend's own
 * log through the REAL guard chain and the REAL exception filter, without any
 * credential, identifier or address in the line.
 */
import { Controller, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import request = require('supertest');
import { LoginBudgetGuard } from '../session-custody/login-budget.guard';
import { MemoryThrottlerStorage } from '../session-custody/login-chain.spec-helper';
import { HttpExceptionFilter } from './http-exception.filter';
import { refusalLogLine } from './refusal-log.helper';

@Controller('auth/web-session')
class LoginController {
  @Post('login')
  login() {
    return { ok: true };
  }
}

const ENV: Record<string, string> = {
  NODE_ENV: 'test',
  AUTH_LOGIN_IDENTIFIER_LIMIT: '2',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
};

describe('AE-U2 refusals are in the backend log', () => {
  const saved = { ...process.env };
  let app: INestApplication;
  let lines: string[];

  beforeEach(async () => {
    Object.assign(process.env, ENV);
    lines = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((m: unknown) => void lines.push(String(m)));
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const ref = await Test.createTestingModule({
      controllers: [LoginController],
    }).compile();
    app = ref.createNestApplication();
    app.useGlobalGuards(new LoginBudgetGuard(new MemoryThrottlerStorage()));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  it('a budget refusal writes one backend log line with status, code, method and route template, and no credential or identifier', async () => {
    const body = { email: 'victim@school.test', password: 'Sup3r-Secret-Pw' };
    for (let i = 0; i < 2; i += 1) {
      await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .send(body)
        .expect(201);
    }
    await request(app.getHttpServer())
      .post('/auth/web-session/login')
      .set('x-request-id', 'req-abc-123')
      .send(body)
      .expect(429);
    const refusal = lines.filter((l) => l.startsWith('request refused:'));
    expect(refusal).toHaveLength(1);
    expect(refusal[0]).toContain('status=429');
    expect(refusal[0]).toContain('code=AUTH.RATE_LIMITED');
    expect(refusal[0]).toContain('method=POST');
    expect(refusal[0]).toContain('route=/auth/web-session/login');
    expect(refusal[0]).toContain('requestId=req-abc-123');
    const everything = lines.join('\n');
    for (const secret of [
      'victim@school.test',
      'Sup3r-Secret-Pw',
      '127.0.0.1',
    ]) {
      expect(everything).not.toContain(secret);
    }
  });

  it('only rate-limit and budget statuses are logged; an unsafe request id is dropped', () => {
    expect(refusalLogLine({ method: 'GET' }, 404, 'X')).toBeNull();
    expect(
      refusalLogLine(
        { method: 'GET', headers: { 'x-request-id': 'a b\nc' } },
        429,
        'RATE',
      ),
    ).toContain('requestId=none');
  });
});
