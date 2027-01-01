/**
 * Feature 19 FR-003 and FR-013 (J076, PROVISIONAL): payment status by the
 * identity initiation returned, from the stored row only. Over HTTP with the
 * real RolesGuard grant door; only the session is stubbed.
 */
import type { INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request = require('supertest');
import {
  grantWorld,
  moduleOver,
  refusals,
  type GrantWorld,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PaymentStatusModule } from './payment-status.module';

const CAPABILITY = 'finance.payment_status.read';
const uuid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 8, minute, 0, 0));

const payment = (n: number, over: Record<string, unknown> = {}) => ({
  id: uuid(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  receipt_number: `RCT-${n}`,
  payment_reference: `ref-${n}`,
  payment_method: 'mpesa',
  status: 'pending',
  invoices: null,
  deleted_at: null,
  created_at: at(n),
  updated_at: at(n),
  ...over,
});

function world(): GrantWorld {
  return grantWorld({
    payments: [
      payment(1),
      payment(2, { status: 'completed', payment_method: 'airtel' }),
      payment(3, { organization_id: SIBLING }),
      payment(4, { tenant_id: OTHER_TENANT }),
      payment(5, { payment_method: 'cash' }),
      payment(6, { deleted_at: at(0) }),
    ],
  });
}

describe('J076 payment status by initiation identity', () => {
  let app: INestApplication;
  afterEach(async () => app.close());

  async function get(
    built: GrantWorld,
    path: string,
    user: Record<string, unknown> = {},
  ) {
    // The application-wide validation pipe, as app-setup binds it.
    app = await moduleOver(
      built,
      [
        PaymentStatusModule,
        {
          module: class Validation {},
          providers: [
            { provide: APP_PIPE, useClass: BrightPathValidationPipe },
          ],
        },
      ],
      user,
    );
    return request(app.getHttpServer()).get(path);
  }

  it('admits a stored grant and answers the stored status', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await get(built, '/payments/status/ref-1');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      reference: 'ref-1',
      payment_id: uuid(1),
      method: 'mpesa',
      status: 'pending',
      receipt_number: 'RCT-1',
      initiated_at: at(1).toISOString(),
      updated_at: at(1).toISOString(),
    });
  });

  it('never writes: a pending payment stays pending', async () => {
    const built = world();
    built.named(CAPABILITY);
    await get(built, '/payments/status/ref-1');
    expect(built.rows('payments')[0]).toMatchObject({
      status: 'pending',
      updated_at: at(1),
    });
  });

  it.each(['ref-3', 'ref-4', 'ref-5', 'ref-6', 'never-issued'])(
    'does not find %s',
    async (reference) => {
      const built = world();
      built.named(CAPABILITY);
      expect((await get(built, `/payments/status/${reference}`)).status).toBe(
        404,
      );
    },
  );

  it('lists only the mobile-money initiations of the granted school', async () => {
    const built = world();
    built.named(CAPABILITY);
    const response = await get(built, '/payments/initiations');
    expect(response.status).toBe(200);
    const body = response.body as {
      items: { reference: string }[];
      next_cursor: string | null;
      pagination: string;
    };
    expect(body.pagination).toBe('LIVE_KEYSET');
    expect(body.items.map((item) => item.reference).sort()).toEqual([
      'ref-1',
      'ref-2',
    ]);
    expect(body.next_cursor).toBeNull();
  });

  it('refuses a limit above 100', async () => {
    const built = world();
    built.named(CAPABILITY);
    expect((await get(built, '/payments/initiations?limit=101')).status).toBe(
      400,
    );
  });

  it('refuses a cursor outside the granted school', async () => {
    const built = world();
    built.named(CAPABILITY);
    expect(
      (await get(built, `/payments/initiations?cursor=${uuid(3)}`)).status,
    ).toBe(400);
  });

  describe.each(['/payments/status/ref-1', '/payments/initiations'])(
    '%s',
    (path) => {
      it('refuses a support session', async () => {
        const built = world();
        built.named(CAPABILITY);
        const response = await get(built, path, {
          actorSub: 'operator-1',
          impersonationSessionId: 'session-1',
        });
        expect(response.status).toBe(403);
        expect(JSON.stringify(response.body)).not.toContain('RCT-');
      });

      it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
        const built = world();
        arrange(built);
        const response = await get(built, path);
        expect([403, 404]).toContain(response.status);
        expect(JSON.stringify(response.body)).not.toContain('RCT-');
      });
    },
  );
});
