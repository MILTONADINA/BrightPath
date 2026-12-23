import type {
  PlatformPaymentScope,
  PlatformSettlementPort,
  PlatformSettlementState,
} from './platform-payment-contract';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import {
  expected,
  MemoryJournal,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  stripeIntent,
  StripeSimulator,
} from './platform-payment.spec-helper';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';

const binding = { providerRef: 'pi_test1', merchantRequestId: '' };
const scope: PlatformPaymentScope = {
  tenantId: expected.tenantId,
  schoolId: expected.schoolId,
  paymentId: expected.paymentId,
};

/** A service over a journal with nothing reserved yet. */
function build(port?: PlatformSettlementPort) {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const transport = new StripeSimulator();
  const provider = new StripePlatformPaymentAdapter(
    runtime,
    stripeCustody,
    stripeInitiation,
    transport,
  );
  const quotes = {
    load: jest.fn().mockResolvedValue(expected),
    assertOutstanding: jest.fn(),
  };
  const mpesa = { receive: jest.fn() };
  const daraja = new MpesaPlatformPaymentAdapter(
    runtime,
    mpesaCustody,
    mpesaInitiation,
    new MpesaSimulator(),
  );
  const service = new PlatformPaymentService(
    runtime,
    [provider, daraja],
    quotes,
    ledger,
    mpesa,
    port,
  );
  return { journal, ledger, transport, provider, service, mpesa };
}
async function fixture(port?: PlatformSettlementPort) {
  const built = build(port);
  await built.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
  await built.ledger.claim(expected);
  await built.ledger.bind(expected, binding, 'initiation');
  return built;
}
const winner = {
  status: 'paid' as const,
  eventId: 'evt_winner',
  fingerprint: 'winner',
};
const port = (state: PlatformSettlementState = 'settled') => ({
  settle: jest
    .fn<Promise<PlatformSettlementState>, [PlatformPaymentScope]>()
    .mockResolvedValue(state),
});

describe('Feature 93 S-1 and S-2: the settlement port', () => {
  it('AC1 refuses by default: the journal stays paid and reads unsettled', async () => {
    const { service } = await fixture();
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
      settlement: 'unsettled',
    });
  });

  it('AC1 is asked with the scope alone on every paid read', async () => {
    const settlement = port('refund_required');
    const { service } = await fixture(settlement);
    for (let read = 1; read <= 2; read += 1) {
      await expect(
        service.reconcile(expected, 'stripe'),
      ).resolves.toMatchObject({ settlement: 'refund_required' });
      expect(settlement.settle).toHaveBeenCalledTimes(read);
    }
    await service.collect(expected, 'stripe');
    expect(settlement.settle).toHaveBeenCalledTimes(3);
    expect(settlement.settle).toHaveBeenLastCalledWith(scope);
  });

  it.each([
    ['pending', { status: 'requires_payment_method', amount_received: 0 }],
    ['failed', { status: 'canceled', amount_received: 0 }],
    ['indeterminate', { amount_received: 1 }],
  ])('AC1 is never asked for a row that reads %s', async (status, override) => {
    const settlement = port();
    const { service, transport } = await fixture(settlement);
    transport.intent = { ...stripeIntent(), ...override };
    const row = await service.reconcile(expected, 'stripe');
    expect(row.status).toBe(status);
    expect(row.settlement).toBeUndefined();
    expect(settlement.settle).not.toHaveBeenCalled();
  });

  it('AC1 is asked after a card callback and after an M-Pesa callback', async () => {
    const settlement = port();
    const { service, ledger, mpesa } = await fixture(settlement);
    const raw = stripeEvent();
    await expect(
      service.callback('stripe', raw, signed(raw)),
    ).resolves.toMatchObject({ status: 'paid', settlement: 'settled' });
    expect(settlement.settle).toHaveBeenCalledTimes(1);

    mpesa.receive.mockResolvedValue(await ledger.get(expected));
    await expect(
      service.callback('mpesa', Buffer.from('{}'), 'signature', 'digest'),
    ).resolves.toMatchObject({ settlement: 'settled' });
    expect(settlement.settle).toHaveBeenCalledTimes(2);
  });

  it('AC1 is asked when an operator retire finds the provider paid', async () => {
    const settlement = port();
    const { service } = await fixture(settlement);
    await service.retireStranded(expected, 'stripe', {
      actorId: 'operator-1',
      evidence: 'provider shows none',
    });
    expect(settlement.settle).toHaveBeenCalledWith(scope);
  });

  it('AC1 is asked when another request claimed and paid first', async () => {
    const settlement = port();
    const { service, ledger } = build(settlement);
    const claim = ledger.claim.bind(ledger);
    jest.spyOn(ledger, 'claim').mockImplementationOnce(async (owner) => {
      await claim(owner);
      await ledger.bind(owner, binding, 'initiation');
      await ledger.append(owner, winner);
      return false;
    });
    await expect(service.collect(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
      settlement: 'settled',
    });
    expect(settlement.settle).toHaveBeenCalledWith(scope);
  });

  it('AC1 is asked when the success lands before collect returns', async () => {
    const settlement = port();
    const { service, ledger } = build(settlement);
    const bind = ledger.bind.bind(ledger);
    jest.spyOn(ledger, 'bind').mockImplementationOnce(async (...args) => {
      await bind(...args);
      await ledger.append(args[0], winner);
    });
    await expect(service.collect(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
      settlement: 'settled',
    });
    expect(settlement.settle).toHaveBeenCalledWith(scope);
  });

  it('AC1 reports a settlement that fails as unsettled, never as an error', async () => {
    const settlement = port();
    settlement.settle.mockRejectedValueOnce(new Error('ledger down'));
    const { service } = await fixture(settlement);
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
      settlement: 'unsettled',
    });
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      settlement: 'settled',
    });
  });
});
