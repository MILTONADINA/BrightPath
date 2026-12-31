/**
 * SEC-028 / BP-ERROR-CONTRACT-001 / feature 25 FR-002.
 * The two global guards answer with legacy code spellings. Each must resolve to
 * a registered entry of the same status, so a client gets a real message key
 * and recovery instruction instead of `error.unregistered`.
 *
 * The HTTP request runs through the real guard and the real exception filter;
 * only the authorization snapshot read is replaced.
 */
import {
  CanActivate,
  Controller,
  Get,
  INestApplication,
  Type,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { registryEntryFor } from '../common/errors/error-contract.registry';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import * as snapshots from './request-authorization-snapshot.helper';

/** An administrator with no second factor, holding a temporary password. */
const SNAPSHOT: snapshots.RequestAuthorizationSnapshot = Object.assign(
  Object.create(null),
  {
    subjectId: '11111111-1111-4111-8111-111111111111',
    principalTenantId: '22222222-2222-4222-8222-222222222222',
    roleRows: [{ role: 'admin' }],
    mfa: { factor: null, sessionProven: false, requireMfa: true },
    profile: { mustChangePassword: true },
  },
);

@Controller('probe')
class ProbeController {
  @Get()
  read(): { ok: true } {
    return { ok: true };
  }
}

async function appWith(guard: Type<CanActivate>): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [ProbeController],
    providers: [
      { provide: PrismaService, useValue: {} },
      { provide: APP_GUARD, useClass: guard },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

interface Refusal {
  error: { code: string; message_key: string; retryability: string };
}

describe('SEC-028 global-guard refusals carry a registered error', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    jest.restoreAllMocks();
    await app?.close();
    app = undefined;
  });

  it.each([
    ['MFA_REQUIRED', 403, MfaPolicyGuard, 'answers'],
    ['MFA_POLICY_UNAVAILABLE', 503, MfaPolicyGuard, 'fails'],
    ['FORCE_PASSWORD_CHANGE', 403, MustChangePasswordGuard, 'answers'],
    ['PASSWORD_POLICY_UNAVAILABLE', 503, MustChangePasswordGuard, 'fails'],
  ] as const)(
    '[SEC-028] %s keeps its code and status and is registered',
    async (code, status, guard, read) => {
      const spy = jest.spyOn(snapshots, 'requestAuthorizationSnapshot');
      if (read === 'fails')
        spy.mockRejectedValue(
          new snapshots.SnapshotUnavailableError('read_failed'),
        );
      else spy.mockResolvedValue(SNAPSHOT);
      app = await appWith(guard);

      const res = await request(
        app.getHttpServer() as Parameters<typeof request>[0],
      ).get('/probe');

      expect(res.status).toBe(status);
      const body = res.body as Refusal;
      expect(body.error.code).toBe(code);
      const entry = registryEntryFor(body.error.code);
      expect(entry).not.toBeNull();
      expect(entry?.status).toBe(status);
      expect(body.error.message_key).toBe(entry?.message_key);
      expect(body.error.message_key).not.toBe('error.unregistered');
    },
  );
});
