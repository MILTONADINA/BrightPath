import { Module } from '@nestjs/common';
import { PaymentCleanupCoreService } from '../finance/payment-cleanup-core.service';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import request from 'supertest';
import {
  expected,
  kenya,
  mpesaCustody,
  signed,
  stripeEvent,
} from '../platform-payments/platform-payment.spec-helper';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PlatformPaymentCallbackController } from './platform-payment-callback.controller';
import { PlatformPaymentEvidence } from './platform-payment-evidence';
import { PlatformPaymentReviewController } from './platform-payment-review.controller';
import { PlatformPaymentSchoolService } from './platform-payment-school.service';
import {
  actor,
  INTENT,
  ORG_B,
  OTHER_TENANT,
  platformApp,
  simulator,
  type TestPlatformApp,
} from './platform-payment-api.spec-helper';

const KE_ID = '55555555-5555-4555-8555-555555555555';
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';
const PHONE = '254700000000';
const ROOT = '/api/v1/platform-payments';
const REVIEW = '/api/v1/platform/payments/review';

process.env.ENCRYPTION_KEY ??= 'platform-payment-api-spec-encryption-key';

describe('platform payment routes', () => {
  let clock = new Date();
  const apps: TestPlatformApp[] = [];
  const unbound = async () => {
    const made = await platformApp();
    apps.push(made);
    return made;
  };
  const bound = async () => {
    const sim = simulator(() => clock);
    const made = await platformApp(sim.binding);
    apps.push(made);
    return { ...made, sim };
  };
  beforeEach(() => {
    clock = new Date();
  });
  afterEach(async () => {
    for (const made of apps.splice(0)) await made.app.close();
    jest.restoreAllMocks();
  });

  const start = (
    made: TestPlatformApp,
    paymentId: string,
    body: object = { intent_id: INTENT },
    who = actor(),
    key: string | null = 'key-1',
  ) => {
    const call = request(made.app.getHttpServer())
      .post(`${ROOT}/${paymentId}/start`)
      .set('x-test-actor', who);
    return (key ? call.set('Idempotency-Key', key) : call).send(body);
  };
  const get = (made: TestPlatformApp, path: string, who = actor()) =>
    request(made.app.getHttpServer()).get(path).set('x-test-actor', who);
  const stripeCallback = (
    made: TestPlatformApp,
    raw: Buffer,
    signature: string,
  ) =>
    request(made.app.getHttpServer())
      .post(`${ROOT}/callbacks/stripe`)
      .set('Content-Type', 'application/json')
      .set('stripe-signature', signature)
      .send(raw.toString('utf8'));
  const sign = (raw: Buffer) => signed(raw, Math.floor(clock.getTime() / 1000));
  const posts = (calls: { method: string; url: string }[]) =>
    calls.filter((c) => c.method === 'POST').length;

  describe('PPR-AC1 no provider bound', () => {
    it('refuses start, card checkout and both callbacks and writes nothing', async () => {
      const made = await unbound();
      const answers = [
        await start(made, expected.paymentId),
        await get(made, `${ROOT}/${expected.paymentId}/card-checkout`),
        await stripeCallback(made, stripeEvent(), sign(stripeEvent())),
        await request(made.app.getHttpServer())
          .post(`${ROOT}/callbacks/mpesa?s=${mpesaCustody.callbackSecret}`)
          .send({}),
      ];
      expect(answers.map((a) => [a.status, a.body.code])).toEqual(
        Array(4).fill([503, 'PROVIDER_NOT_CONFIGURED']),
      );
      expect(made.stores.events.size).toBe(0);
    });
  });

  describe('PPR-AC2 the school comes from the server', () => {
    it('answers another school, another tenant and an unknown id identically', async () => {
      const made = await bound();
      const answers = [
        await start(
          made,
          expected.paymentId,
          undefined,
          actor({ organizationIds: [ORG_B] }),
        ),
        await start(
          made,
          expected.paymentId,
          undefined,
          actor({ tenant_id: OTHER_TENANT, tenantWide: true }),
        ),
        await start(made, UNKNOWN_ID),
        await get(
          made,
          `${ROOT}/${expected.paymentId}`,
          actor({ organizationIds: [ORG_B] }),
        ),
      ];
      for (const answer of answers) {
        expect(answer.status).toBe(404);
        expect(answer.body).toEqual(answers[0].body);
      }
      expect(made.stores.events.size).toBe(0);
      expect(made.sim.stripe.calls).toEqual([]);
    });

    it.each(['school_id', 'tenant_id', 'amount_minor', 'currency', 'provider'])(
      'refuses a request naming %s',
      async (field) => {
        const made = await bound();
        const answer = await start(made, expected.paymentId, {
          intent_id: INTENT,
          [field]: 'x',
        });
        expect(answer.status).toBe(400);
        expect(made.stores.touches).toEqual([]);
      },
    );

    it('refuses a role that does not pay', async () => {
      const made = await bound();
      const answer = await start(
        made,
        expected.paymentId,
        undefined,
        actor({ role: 'teacher' }),
      );
      expect(answer.status).toBe(403);
    });
  });

  describe('PPR-AC3 one quote reaches the provider at most once', () => {
    it('sends the exact amount once and answers the repeat without sending', async () => {
      const made = await bound();
      const first = await start(made, expected.paymentId);
      const again = await start(
        made,
        expected.paymentId,
        undefined,
        undefined,
        'key-2',
      );
      expect([first.status, again.status]).toEqual([200, 200]);
      expect(first.body).toMatchObject({
        status: 'pending',
        provider: 'stripe',
        amount_minor: '10000',
        currency: 'USD',
      });
      expect(again.body).toEqual(first.body);
      expect(posts(made.sim.stripe.calls)).toBe(1);
      expect(
        made.sim.stripe.calls.find((c) => c.method === 'POST'),
      ).toMatchObject({ body: expect.stringContaining('amount=10000') });
    });

    it('sends a Kenyan quote by M-Pesa to the given phone', async () => {
      const made = await bound();
      const answer = await start(made, KE_ID, {
        intent_id: INTENT,
        phone_number: PHONE,
      });
      expect(answer.body).toMatchObject({ provider: 'mpesa' });
      expect(posts(made.sim.mpesa.calls)).toBe(1);
      expect(made.sim.stripe.calls).toEqual([]);
    });

    it.each([
      ['no Idempotency-Key', { intent_id: INTENT }, null],
      ['no intent_id', {}, 'key-1'],
    ])('refuses %s before any read', async (_, body, key) => {
      const made = await bound();
      const answer = await start(made, KE_ID, body, actor(), key);
      expect(answer.status).toBe(400);
      expect(made.stores.touches).toEqual([]);
    });

    it.each([undefined, '255700000000'])(
      'refuses the M-Pesa phone %s before any write',
      async (phone_number) => {
        const made = await bound();
        const answer = await start(made, KE_ID, {
          intent_id: INTENT,
          phone_number,
        });
        expect([answer.status, answer.body.code]).toEqual([
          400,
          'PLATFORM_PAYMENT_PHONE_INVALID',
        ]);
        expect(made.stores.events.size).toBe(0);
        expect(made.sim.mpesa.calls).toEqual([]);
      },
    );
  });

  describe('PPR-AC3 the idempotency key after a refusal', () => {
    const reach = {
      tenantId: expected.tenantId,
      tenantWide: true,
      organizationIds: [],
    };
    const thrown = (step: Promise<unknown>) =>
      step.then(
        () => 'ADMITTED',
        (error: { provenNoEffect?: boolean }) => error.provenNoEffect === true,
      );

    it('releases it only when nothing was written or sent', async () => {
      const made = await bound();
      const service = made.app.get(PlatformPaymentSchoolService);
      const none = await unbound();
      const early = [
        await thrown(service.start(reach, UNKNOWN_ID)),
        await thrown(service.start(reach, KE_ID, '255700000000')),
        await thrown(
          none.app
            .get(PlatformPaymentSchoolService)
            .start(reach, expected.paymentId),
        ),
      ];
      expect(early).toEqual([true, true, true]);
      // The send is lost after the claim: the outcome is unknown, not absent.
      made.sim.mpesa.fail = true;
      await expect(thrown(service.start(reach, KE_ID, PHONE))).resolves.toBe(
        false,
      );
      expect(made.stores.events.get(KE_ID)?.length).toBeGreaterThan(0);
    });
  });

  describe('PPR-AC4 status', () => {
    it('says not started, with no private field', async () => {
      const made = await unbound();
      const answer = await get(made, `${ROOT}/${expected.paymentId}`);
      expect(answer.status).toBe(200);
      expect(answer.body).toEqual({
        payment_id: expected.paymentId,
        status: 'not_started',
        provider: 'stripe',
        currency: 'USD',
        amount_minor: '10000',
        settlement: null,
        reconciliation_required: false,
        operator_action_required: false,
      });
    });

    it('asks settlement on a paid read', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      made.sim.stripe.intent = {
        ...(made.sim.stripe.intent as object),
        status: 'succeeded',
      };
      await stripeCallback(made, stripeEvent(), sign(stripeEvent()));
      made.settled.length = 0;
      made.settlement.state = 'unsettled';
      const answer = await get(made, `${ROOT}/${expected.paymentId}`);
      expect(answer.body).toMatchObject({
        status: 'paid',
        settlement: 'unsettled',
      });
      expect(made.settled).toEqual([
        {
          tenantId: expected.tenantId,
          schoolId: expected.schoolId,
          paymentId: expected.paymentId,
        },
      ]);
    });

    it('flags a prompt nobody answered for a day and does not guess it', async () => {
      const made = await bound();
      await start(made, KE_ID, { intent_id: INTENT, phone_number: PHONE });
      clock = new Date(clock.getTime() + 2 * 86_400_000);
      const answer = await get(made, `${ROOT}/${KE_ID}`);
      expect(answer.body).toMatchObject({
        status: 'pending',
        operator_action_required: true,
      });
    });
  });

  describe('PPR-AC5 card checkout', () => {
    it('serves the secret of a pending card payment, no-store', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      const answer = await get(
        made,
        `${ROOT}/${expected.paymentId}/card-checkout`,
      );
      expect(answer.status).toBe(200);
      expect(answer.headers['cache-control']).toBe('no-store');
      expect(answer.body).toMatchObject({
        payment_intent_id: 'pi_test1',
        client_secret: 'pi_test1_secret_fixture',
      });
      expect(JSON.stringify([...made.stores.events.values()])).not.toContain(
        'secret_fixture',
      );
    });

    it('refuses M-Pesa and a card payment that was never started', async () => {
      const made = await bound();
      const mobile = await get(made, `${ROOT}/${KE_ID}/card-checkout`);
      const fresh = await get(
        made,
        `${ROOT}/${expected.paymentId}/card-checkout`,
      );
      expect([mobile.status, mobile.body.code]).toEqual([
        409,
        'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
      ]);
      expect([fresh.status, fresh.body.code]).toEqual([
        409,
        'PLATFORM_PAYMENT_NOT_PAYABLE',
      ]);
    });
  });

  describe('PPR-AC6 callbacks', () => {
    it('neither reads nor writes for a forged signature or secret', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      made.stores.touches.length = 0;
      made.sim.stripe.calls.length = 0;
      const card = await stripeCallback(made, stripeEvent(), 't=1,v1=00');
      const mobile = await request(made.app.getHttpServer())
        .post(`${ROOT}/callbacks/mpesa?s=${'x'.repeat(32)}&correlation=y`)
        .send({ Body: {} });
      expect([card.status, card.body]).toEqual([200, { received: true }]);
      expect([mobile.status, mobile.body]).toEqual([200, { received: true }]);
      expect(made.stores.touches).toEqual([]);
      expect(made.sim.stripe.calls).toEqual([]);
    });

    it('applies a verified card callback once and ignores its replay', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      made.sim.stripe.intent = {
        ...(made.sim.stripe.intent as object),
        status: 'succeeded',
      };
      const raw = stripeEvent();
      const first = await stripeCallback(made, raw, sign(raw));
      const journal = JSON.stringify(
        made.stores.events.get(expected.paymentId),
      );
      const replay = await stripeCallback(made, raw, sign(raw));
      expect([first.status, replay.status]).toEqual([200, 200]);
      expect(replay.body).toEqual(first.body);
      expect(JSON.stringify(made.stores.events.get(expected.paymentId))).toBe(
        journal,
      );
      expect(journal).toContain('"status":"paid"');
    });

    it('PPR-AC11: asks for redelivery while a paid row is unsettled', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      made.sim.stripe.intent = {
        ...(made.sim.stripe.intent as object),
        status: 'succeeded',
      };
      const raw = stripeEvent();
      made.settlement.state = 'unsettled';
      const first = await stripeCallback(made, raw, sign(raw));
      expect([first.status, first.body.code]).toEqual([
        503,
        'PLATFORM_PAYMENT_CALLBACK_RETRY',
      ]);
      made.settlement.state = 'settled';
      const again = await stripeCallback(made, raw, sign(raw));
      expect([again.status, again.body]).toEqual([200, { received: true }]);
      expect(made.settled).toHaveLength(2);
    });

    it('takes an M-Pesa callback by its dispatch correlation', async () => {
      const made = await bound();
      await start(made, KE_ID, { intent_id: INTENT, phone_number: PHONE });
      const sent = JSON.parse(
        made.sim.mpesa.calls.find((c) => c.method === 'POST')!.body!,
      ) as { CallBackURL: string };
      const raw = {
        Body: {
          stkCallback: {
            CheckoutRequestID: 'checkout-1',
            MerchantRequestID: 'merchant-1',
            ResultCode: 0,
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: Number(kenya.amountMinor) / 100 },
              ],
            },
          },
        },
      };
      const answer = await request(made.app.getHttpServer())
        .post(`${ROOT}/callbacks/mpesa${new URL(sent.CallBackURL).search}`)
        .send(raw);
      expect([answer.status, answer.body]).toEqual([200, { received: true }]);
      expect(made.stores.dispositions).toEqual(['received', 'accepted']);
      expect(made.settled.map((s) => s.paymentId)).toEqual([KE_ID]);
      const journal = JSON.stringify(made.stores.events.get(KE_ID));
      const replay = await request(made.app.getHttpServer())
        .post(`${ROOT}/callbacks/mpesa${new URL(sent.CallBackURL).search}`)
        .send(raw);
      expect([replay.status, replay.body]).toEqual([200, { received: true }]);
      expect(JSON.stringify(made.stores.events.get(KE_ID))).toBe(journal);
    });

    it('asks for a retry when the reference is not stored yet', async () => {
      const made = await bound();
      const raw = stripeEvent();
      const answer = await stripeCallback(made, raw, sign(raw));
      expect([answer.status, answer.body.code]).toEqual([
        503,
        'PLATFORM_PAYMENT_CALLBACK_RETRY',
      ]);
      expect(made.stores.events.size).toBe(0);
    });

    it('is public and rate limited', () => {
      for (const name of ['mpesa', 'stripe'] as const) {
        const handler = PlatformPaymentCallbackController.prototype[name];
        expect(Reflect.getMetadata('isPublic', handler)).toBe(true);
        expect(
          Reflect.getMetadata('THROTTLER:LIMITmedium', handler),
        ).toBeGreaterThan(0);
      }
    });
  });

  describe('PPR-AC7 operator review list', () => {
    const operator = actor({ role: 'platform_admin', operatorGrant: true });

    it('needs the platform role and a live grant', async () => {
      const made = await unbound();
      const noRole = await get(made, REVIEW, actor({ operatorGrant: true }));
      const noGrant = await get(
        made,
        REVIEW,
        actor({ role: 'platform_admin' }),
      );
      expect([noRole.status, noGrant.status]).toEqual([403, 403]);
      expect(made.stores.touches).toEqual([]);
      expect(
        Reflect.getMetadata(GUARDS_METADATA, PlatformPaymentReviewController),
      ).toContain(PlatformOperatorGrantGuard);
    });

    it('pages with a bound cursor and refuses a forged one or a large page', async () => {
      const made = await bound();
      await start(made, expected.paymentId);
      await start(made, KE_ID, { intent_id: INTENT, phone_number: PHONE });
      made.stores.unfinished = [expected.paymentId, KE_ID];
      const first = await get(made, `${REVIEW}?limit=1`, operator);
      expect(first.body).toMatchObject({
        pagination: 'LIVE_KEYSET',
        items: [
          {
            payment_id: expected.paymentId,
            status: 'pending',
            provider: 'stripe',
            amount_minor: '10000',
          },
        ],
      });
      const second = await get(
        made,
        `${REVIEW}?limit=1&cursor=${first.body.next_cursor}`,
        operator,
      );
      expect(second.body.items).toMatchObject([{ payment_id: KE_ID }]);
      expect(second.body.next_cursor).toBeNull();
      const forged = await get(made, `${REVIEW}?cursor=${KE_ID}`, operator);
      expect(forged.status).toBe(400);
      const large = await get(made, `${REVIEW}?limit=101`, operator);
      expect(large.status).toBe(400);
    });
  });

  describe('PPR-AC9 sign-up evidence', () => {
    it('answers null before a reservation and the stored terms after it', async () => {
      const made = await bound();
      const evidence = made.app.get(PlatformPaymentEvidence);
      const scope = {
        tenantId: expected.tenantId,
        schoolId: expected.schoolId,
        paymentId: expected.paymentId,
      };
      await expect(evidence.reserved(scope)).resolves.toBeNull();
      await start(made, expected.paymentId);
      await expect(evidence.reserved(scope)).resolves.toEqual({
        provider: 'stripe',
        merchant: 'acct_test1',
      });
      await expect(evidence.reconcile(scope, 'stripe')).resolves.toMatchObject({
        status: 'pending',
        expected: { quoteId: 'quote-1', amountMinor: '10000' },
      });
    });
  });
});

describe('PPR-AC15 the payment-cleanup cron reaches the re-drive', () => {
  @Module({
    controllers: [PaymentCleanupCronController],
    providers: [
      {
        provide: PaymentCleanupCoreService,
        useValue: { handleStalePendingPayments: () => Promise.resolve() },
      },
    ],
  })
  class FinanceSibling {}

  it('resolves it in a module that imports no platform module', async () => {
    const built = await platformApp(undefined, undefined, [FinanceSibling]);
    await built.app.get(PaymentCleanupCronController).run();
    expect(built.stores.touches).toContain('reads.unsettledPaid');
    await built.app.close();
  });
});
