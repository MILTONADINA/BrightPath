import { ConflictException } from '@nestjs/common';
import { sendSubscriptionInvoiceResendOnce } from './subscription-invoice-resend-ledger.helper';

const KEY = 'subscription-invoice-resend:t1:op1';

function ledger() {
  return {
    findUnique: jest.fn(),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
  };
}
const asPrisma = (l: ReturnType<typeof ledger>) =>
  ({ idempotency_keys: l }) as never;

describe('sendSubscriptionInvoiceResendOnce (INV-CONC-002)', () => {
  it('writes the 102 marker BEFORE sending, then records the result as 200', async () => {
    const l = ledger();
    l.findUnique.mockResolvedValue(null);
    const order: string[] = [];
    l.create.mockImplementation(async () => void order.push('marker'));
    l.update.mockImplementation(async () => void order.push('complete'));
    const send = jest.fn(async () => {
      order.push('send');
      return { sent: true };
    });
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', send),
    ).resolves.toEqual({ sent: true });
    expect(order).toEqual(['marker', 'send', 'complete']);
    expect(l.create.mock.calls[0][0].data).toMatchObject({
      key: KEY,
      status_code: 102,
      tenant_id: 't1',
    });
    // Every ledger read/write carries the tenant predicate (no RLS backstop).
    expect(l.findUnique).toHaveBeenCalledWith({
      where: { key: KEY, tenant_id: 't1' },
    });
    expect(l.update).toHaveBeenCalledWith({
      where: { key: KEY, tenant_id: 't1' },
      data: { response: { sent: true }, status_code: 200 },
    });
  });

  it('replays a completed result without sending again', async () => {
    const l = ledger();
    l.findUnique.mockResolvedValue({
      status_code: 200,
      response: { sent: true, message: 'ok' },
    });
    const send = jest.fn();
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', send),
    ).resolves.toEqual({ sent: true, message: 'ok' });
    expect(send).not.toHaveBeenCalled();
    expect(l.create).not.toHaveBeenCalled();
  });

  it('refuses a key whose earlier send is unresolved (102) rather than sending twice', async () => {
    const l = ledger();
    l.findUnique.mockResolvedValue({ status_code: 102, response: null });
    const send = jest.fn();
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', send),
    ).rejects.toThrow(ConflictException);
    expect(send).not.toHaveBeenCalled();
  });

  it('losing the unique-key race replays the winner and does not send', async () => {
    const l = ledger();
    l.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status_code: 200, response: { sent: true } });
    l.create.mockRejectedValue({ code: 'P2002' });
    const send = jest.fn();
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', send),
    ).resolves.toEqual({ sent: true });
    expect(send).not.toHaveBeenCalled();
    expect(l.findUnique).toHaveBeenNthCalledWith(2, {
      where: { key: KEY, tenant_id: 't1' },
    });
  });

  it('losing the race to a still-unresolved winner is a conflict', async () => {
    const l = ledger();
    l.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status_code: 102, response: null });
    l.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', jest.fn()),
    ).rejects.toThrow(ConflictException);
  });

  it('rethrows a unique error when the winner vanished, and any non-unique marker error', async () => {
    const dup = { code: 'P2002' };
    const l = ledger();
    l.findUnique.mockResolvedValue(null);
    l.create.mockRejectedValue(dup);
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', jest.fn()),
    ).rejects.toBe(dup);
    const boom = new Error('db');
    l.create.mockRejectedValue(boom);
    const send = jest.fn();
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', send),
    ).rejects.toBe(boom);
    expect(send).not.toHaveBeenCalled();
  });

  it('leaves the marker unresolved (no 200 write) when the send throws', async () => {
    const l = ledger();
    l.findUnique.mockResolvedValue(null);
    const err = new Error('smtp down');
    await expect(
      sendSubscriptionInvoiceResendOnce(asPrisma(l), 't1', 'op1', async () => {
        throw err;
      }),
    ).rejects.toBe(err);
    expect(l.update).not.toHaveBeenCalled();
  });
});
