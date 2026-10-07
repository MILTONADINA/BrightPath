import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import request = require('supertest');
import {
  GOOD_PASSWORD,
  PORTAL_ORIGIN,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import { BffCeremonyRuntime } from '../auth/bff-ceremony.runtime';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { InvitationCeremonyController } from './invitation-ceremony.controller';
import { InvitationCeremonyService } from './invitation-ceremony.service';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';

const TOKEN = 'a1b2c3d4'.repeat(8);
const browser = {
  Origin: PORTAL_ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

/** INV-SEC-030: the invitation routes over real Nest HTTP with the allowlisted body shape. */
describe('invitation ceremony routes over HTTP', () => {
  let app: INestApplication;
  let baseUrl = '';
  let h: CeremonyHarness;
  const findFirst = jest.fn();
  const acceptInvitation = jest.fn();

  beforeEach(async () => {
    h = makeCeremonyHarness();
    findFirst.mockReset().mockResolvedValue({
      id: 'inv-1',
      tenant_id: 'tenant-1',
      email: 'new.admin@school.example',
      display_name: 'New Admin',
      username: 'new.admin',
      role: 'org_admin',
      status: 'pending',
      invitation_token: TOKEN,
      expires_at: new Date(Date.now() + 3_600_000),
    });
    acceptInvitation.mockReset().mockResolvedValue({ success: true });
    const module = await Test.createTestingModule({
      controllers: [InvitationCeremonyController],
      providers: [
        InvitationCeremonyService,
        { provide: BffCeremonyRuntime, useValue: { components: h.components } },
        {
          provide: PrismaService,
          useValue: { user_invitations_v2: { findFirst } },
        },
        {
          provide: OnboardingInvitationAcceptanceService,
          useValue: { acceptInvitation },
        },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalGuards(
      new BffRequestIntakeGuard(
        h.policy,
        { authenticate: jest.fn() },
        app.get(Reflector),
      ),
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer() as { address: () => AddressInfo }).address().port}`;
  });
  afterEach(async () => app?.close());

  const post = (
    path: string,
    body: unknown,
    headers: Record<string, string> = browser,
  ) =>
    request(baseUrl)
      .post(`/auth/web-session/invitation/${path}`)
      .set(headers)
      .send(body as object);

  it('previews by body token with no-store headers and never echoes the token', async () => {
    const res = await post('preview', { token: TOKEN });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.body).toMatchObject({
      username: 'new.admin',
      role: 'org_admin',
      status: 'pending',
    });
    expect(JSON.stringify(res.body)).not.toContain(TOKEN);
  });

  it('accepts with 204 and creates the account for the invited mailbox only', async () => {
    const res = await post('accept', { token: TOKEN, password: GOOD_PASSWORD });
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(h.admin.created[0].email).toBe('new.admin@school.example');
    expect(acceptInvitation).toHaveBeenCalledTimes(1);
  });

  it('keeps the capability out of every URL and takes no extra field', async () => {
    const viaQuery = await request(baseUrl)
      .post(`/auth/web-session/invitation/preview?token=${TOKEN}`)
      .set(browser)
      .send({});
    expect(viaQuery.status).toBe(400);
    for (const body of [
      { token: 'short', password: GOOD_PASSWORD },
      { token: TOKEN, password: '' },
      { token: TOKEN, password: GOOD_PASSWORD, email: 'attacker@evil.example' },
      { token: TOKEN },
    ])
      expect((await post('accept', body)).status).toBe(400);
    expect(h.admin.created).toHaveLength(0);
  });

  it('refuses a cross-origin or Bearer request before any lookup', async () => {
    for (const headers of [
      { ...browser, Origin: 'https://evil.example' },
      { ...browser, Authorization: 'Bearer native-token' },
      { ...browser, 'Sec-Fetch-Site': 'cross-site' },
    ])
      expect((await post('preview', { token: TOKEN }, headers)).status).toBe(
        403,
      );
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('answers an existing account with a conflict code the portal can act on', async () => {
    h.admin.createOutcomes = [{ outcome: 'exists' }];
    h.directory.add({
      id: '60000000-0000-4000-8000-000000000001',
      email: 'new.admin@school.example',
    });
    const res = await post('accept', { token: TOKEN, password: GOOD_PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACCOUNT_EXISTS');
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('declares its throttle budgets', () => {
    for (const name of ['preview', 'accept'] as const)
      expect(
        Reflect.getMetadata(
          'THROTTLER:LIMITlong',
          InvitationCeremonyController.prototype[name],
        ),
      ).toBe(10);
  });
});
