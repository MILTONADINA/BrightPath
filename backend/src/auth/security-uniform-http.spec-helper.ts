import type { INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { BffIntakeGate } from './bff-intake.gate';
import {
  healthy,
  ORIGIN,
  runtimeOf,
} from './adr007-preprincipal-503.spec-helper';
import type { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffWebSessionController } from './bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';
import { RecoveryCeremonyController } from './web-ceremonies/recovery-ceremony.controller';
import type { RecoveryCeremony } from './web-ceremonies/recovery-ceremony.helper';
import type { InvitationSetupCeremony } from './web-ceremonies/invitation-setup.helper';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from './web-ceremonies/web-ceremonies.runtime';

/**
 * Real router, DTO validation, intake, controllers, lifecycle/ceremonies,
 * exception filters, headers and logging. Database/provider ports are doubles;
 * release admission, distributed abuse budgets and provider latency calibration
 * are deliberately NOT proved here. Only unrelated rate admission is stubbed.
 */
export async function uniformApp(parts: {
  lifecycle?: BffSessionLifecycle;
  recovery?: RecoveryCeremony;
  invitationSetup?: InvitationSetupCeremony;
  admitInvitationSetup?: WebCeremoniesRuntime['admitInvitationSetup'];
}): Promise<INestApplication> {
  const bff = runtimeOf({ ...healthy });
  const mod = await Test.createTestingModule({
    controllers: [BffWebSessionController, RecoveryCeremonyController],
    providers: [
      {
        provide: BFF_WEB_SESSION_RUNTIME,
        useValue: {
          ...bff,
          ...(parts.lifecycle ? { lifecycle: parts.lifecycle } : {}),
        },
      },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: parts },
      { provide: APP_GUARD, useClass: BffIntakeGate },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideGuard(PasswordLoginBudgetGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(AbuseBudgetGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = mod.createNestApplication({ logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  return app;
}

export function uniformPost(app: INestApplication, path: string, body: object) {
  return request(app.getHttpServer() as Parameters<typeof request>[0])
    .post(`/api/v1/auth/web-session/${path}`)
    .set({
      Origin: ORIGIN,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      'X-Request-Id': 'security-uniform-proof',
    })
    .send(body);
}

/** Fix only request-varying envelope metadata; never normalize response bytes. */
export function freezeEnvelopeTime() {
  return jest
    .spyOn(Date.prototype, 'toISOString')
    .mockReturnValue('2026-12-08T00:00:00.000Z');
}

export function expectPrivateAnswer(response: request.Response) {
  expect(response.headers['set-cookie']).toBeUndefined();
  expect(response.headers['cache-control']).toContain('no-store');
  expect(response.headers['x-content-type-options']).toBe('nosniff');
  expect(response.headers['content-length']).toBe(
    String(Buffer.byteLength(response.text)),
  );
  // The approved generic copy says "invalid or has expired" for EVERY link;
  // disallow account diagnostics, not that non-discriminating recovery advice.
  expect(response.text).not.toMatch(
    /teacher@|private-diagnostic|subject-canary|account (?:revoked|expired|locked)|REVOKED|EXPIRED|UNKNOWN_LINK|CLAIMS_EXHAUSTED/,
  );
}
