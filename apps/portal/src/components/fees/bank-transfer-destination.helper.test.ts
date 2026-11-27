import { describe, it, expect, vi, beforeEach } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: getMock },
}));

import { loadPayableBankAccounts } from './bank-transfer-destination.helper';

describe('loadPayableBankAccounts', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('requests the payable accounts for the invoice and returns the response rows', async () => {
    const accounts = [
      { id: 'acc-1', bank_name: 'KCB', account_name: 'BrightPath Ltd', account_number: '0011', currency: 'KES' },
    ];
    getMock.mockResolvedValueOnce({ data: accounts });

    await expect(loadPayableBankAccounts('inv-9')).resolves.toEqual(accounts);
    expect(getMock).toHaveBeenCalledWith('/finance/bank-transfer/accounts', {
      params: { invoice_id: 'inv-9' },
    });
  });

  it('propagates a backend failure instead of returning an empty destination list', async () => {
    getMock.mockRejectedValueOnce(new Error('Service unavailable'));

    await expect(loadPayableBankAccounts('inv-9')).rejects.toThrow('Service unavailable');
  });
});
