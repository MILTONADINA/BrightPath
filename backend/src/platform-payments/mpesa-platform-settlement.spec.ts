import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { MpesaPlatformCallbackIntake } from './mpesa-platform-callback';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import { fingerprint } from './platform-payment-helper';
import {
  kenya,
  MemoryJournal,
  MemoryMpesaCallbacks,
  mpesaBinding,
  mpesaCallback,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  runtime,
} from './platform-payment.spec-helper';

async function setup() {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const store = new MemoryMpesaCallbacks(journal);
  const transport = new MpesaSimulator();
  const adapter = new MpesaPlatformPaymentAdapter(
    runtime,
    mpesaCustody,
    mpesaInitiation,
    transport,
    { read: () => Promise.resolve(null) },
  );
  await ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
  await ledger.claim(kenya);
  await journal.transact(kenya, () => ({
    entries: [
      {
        kind: 'dispatched',
        callbackDigest: fingerprint('correlation-1'),
        actor: 'server',
        at: runtime.now().toISOString(),
      },
    ],
    value: undefined,
  }));
  await ledger.bind(kenya, mpesaBinding);
  const service = new PlatformPaymentService(
    runtime,
    [adapter],
    {
      load: () => Promise.resolve(kenya),
      assertOutstanding: () => Promise.resolve(),
    },
    ledger,
    new MpesaPlatformCallbackIntake(runtime, adapter, ledger, store),
  );
  return {
    journal,
    ledger,
    store,
    transport,
    adapter,
    service,
    deliver: (raw = mpesaCallback()) =>
      service.callback(
        'mpesa',
        raw,
        mpesaCustody.callbackSecret,
        'correlation-1',
      ),
  };
}
function callback(items: unknown[], code: unknown = 0) {
  return Buffer.from(
    JSON.stringify({
      Body: {
        stkCallback: {
          CheckoutRequestID: mpesaBinding.providerRef,
          MerchantRequestID: mpesaBinding.merchantRequestId,
          ResultCode: code,
          CallbackMetadata: { Item: items },
        },
      },
    }),
  );
}
describe('R5 STK settlement authority and durable reconciliation holds', () => {
  it('verifies the stored initiation amount from authenticated query success without an independent amount API', async () => {
    const f = await setup();
    expect((await f.ledger.get(kenya)).status).toBe('pending');
    expect((await f.deliver()).status).toBe('paid');
    expect(JSON.parse(f.transport.calls[1].body!)).toMatchObject({
      CheckoutRequestID: mpesaBinding.providerRef,
      BusinessShortCode: mpesaCustody.shortcode,
    });
    expect(f.transport.calls[1].headers.Authorization).toBe(
      'Bearer test-token-1',
    );
  });
  it.each([
    ['1032', 'failed'],
    ['1037', 'indeterminate'],
    ['4999', 'indeterminate'],
    ['7777', 'indeterminate'],
    [undefined, 'indeterminate'],
  ] as const)(
    'classifies authenticated query result %s as %s, never acceptance',
    async (code, status) => {
      const f = await setup();
      f.transport.result = {
        CheckoutRequestID: mpesaBinding.providerRef,
        MerchantRequestID: mpesaBinding.merchantRequestId,
        ResponseCode: '0',
        ResultCode: code,
      };
      expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe(status);
    },
  );
  it.each([
    ['callback_amount_mismatch', [{ Name: 'Amount', Value: 1 }], 0],
    ['missing_callback_amount', [], 0],
    ['callback_amount_mismatch', [{ Name: 'Amount', Value: '7500junk' }], 0],
    [
      'duplicate_metadata',
      [
        { Name: 'Amount', Value: 7500 },
        { Name: 'Amount', Value: 7500 },
      ],
      0,
    ],
    [
      'duplicate_metadata',
      [
        { Name: 'Amount', Value: 7500 },
        { Name: 'Balance', Value: 1 },
        { Name: 'Balance', Value: 1 },
      ],
      0,
    ],
    ['unknown_callback_code', [{ Name: 'Amount', Value: 7500 }], 7777],
    ['callback_query_mismatch', [], 1032],
  ])(
    'holds %s durably across replay, restart and subsequent query',
    async (reason, items, code) => {
      const f = await setup();
      const raw = callback(items, code);
      expect((await f.deliver(raw)).status).toBe('indeterminate');
      expect(await f.ledger.get(kenya)).toMatchObject({
        reconciliationRequired: true,
      });
      expect(JSON.stringify(f.journal.events)).toContain(reason);
      await f.deliver(raw);
      const restart = new PlatformPaymentJournalLedger(f.journal, runtime);
      expect(await restart.get(kenya)).toMatchObject({
        status: 'indeterminate',
        reconciliationRequired: true,
      });
      expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe(
        'indeterminate',
      );
      expect(
        f.journal.events.filter(
          (e) => e.kind === 'observed' && e.observation.status === 'paid',
        ),
      ).toEqual([]);
    },
  );
  it('stores receipt as provider-reported/unverified, deduplicates replay and cannot downgrade paid from unsigned anomalies', async () => {
    const f = await setup();
    const raw = callback([
      { Name: 'Amount', Value: 7500 },
      { Name: 'MpesaReceiptNumber', Value: 'receipt-1' },
    ]);
    expect((await f.deliver(raw)).status).toBe('paid');
    const count = f.journal.events.length;
    await f.deliver(raw);
    expect(f.journal.events).toHaveLength(count);
    expect(JSON.stringify(f.journal.events)).toContain(
      'provider_reported_unverified',
    );
    expect(JSON.stringify(f.journal.events)).toContain('receipt-1');
    expect((await f.deliver(mpesaCallback(0, 1))).status).toBe('paid');
  });
  it('does not query or bind a callback without a prior initiation', async () => {
    const f = await setup();
    f.journal.events = [];
    await expect(f.deliver()).rejects.toThrow(
      'PLATFORM_PAYMENT_CALLBACK_UNCORRELATED',
    );
    expect(f.transport.calls).toEqual([]);
    expect(f.journal.events).toEqual([]);
    expect(f.store.receipts.at(-1)?.disposition).toBe('uncorrelated');
  });
});
