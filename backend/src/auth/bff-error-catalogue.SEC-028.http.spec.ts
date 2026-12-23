let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});

/**
 * SEC-028 / BP-ERROR-CONTRACT-001 / feature 25 FR-002, SEC-ERR-AC-001.
 * HTTP regressions preserve refusal and validation while requiring registration.
 * The existing HTTP harness uses real BFF intake, policy, controller, validation
 * and exception filters; database/provider/release dependencies are doubles.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { registryEntryFor } from '../common/errors/error-contract.registry';
import {
  buildApp,
  healthy,
  ORIGIN,
} from './adr007-preprincipal-503.spec-helper';

const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const LOGIN = '/api/v1/auth/web-session/login';

describe('SEC-028 BFF refusal error-catalogue regression', () => {
  const original = { ...process.env };
  let app: INestApplication;
  let providerLog: string[];

  beforeEach(async () => {
    providerLog = [];
    app = await buildApp({ ...healthy, providerLog });
  });
  afterEach(async () => {
    await app.close();
    process.env = { ...original };
  });

  it('control: browser metadata reaches DTO validation without credentials or provider effects', async () => {
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(LOGIN)
      .set(BROWSER)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION.FIELD_INVALID');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(providerLog).toEqual([]);
  });

  it('[SEC-028] missing Fetch Metadata stays forbidden but carries a registered error', async () => {
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(LOGIN)
      .set('Origin', ORIGIN)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(providerLog).toEqual([]);
    const body = res.body as { error: { code: string; message_key: string } };
    const entry = registryEntryFor(body.error.code);
    expect(entry).not.toBeNull();
    expect(entry?.status).toBe(res.status);
    expect(body.error.message_key).toBe(entry?.message_key);
  });

  it.each([
    [{}, 'VALIDATION.FIELD_INVALID'],
    [
      { email: 'staff@school.example', password: 'p', extra: true },
      'VALIDATION.FIELD.UNKNOWN',
    ],
    [
      { email: 'staff@school.example', password: 'p', role: 'ADMIN' },
      'VALIDATION.FIELD.AUTHORITY_REJECTED',
    ],
  ])(
    'SEC-028 validation keeps value-free typed fields for %s',
    async (payload, code) => {
      const res = await request(
        app.getHttpServer() as Parameters<typeof request>[0],
      )
        .post(LOGIN)
        .set(BROWSER)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(code);
      expect(res.body.error.message_key).not.toBe('error.unregistered');
      expect(res.body.error.details.fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: expect.any(String),
            code: expect.any(String),
            constraint: expect.any(String),
          }),
        ]),
      );
      expect(JSON.stringify(res.body.error.details)).not.toContain(
        'staff@school.example',
      );
      expect(providerLog).toEqual([]);
    },
  );

  it('[SEC-028] credential-less valid browser validation also carries a registered error', async () => {
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(LOGIN)
      .set(BROWSER)
      .send({});
    expect(res.status).toBe(400);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(providerLog).toEqual([]);
    const body = res.body as { error: { code: string; message_key: string } };
    const entry = registryEntryFor(body.error.code);
    expect(entry).not.toBeNull();
    expect(entry?.status).toBe(res.status);
    expect(body.error.message_key).toBe(entry?.message_key);
  });
});
