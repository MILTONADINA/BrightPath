import { backendApi } from '@/lib/backend-api';

export interface PayableBankAccount {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  currency: string;
}

export async function loadPayableBankAccounts(
  invoiceId: string,
): Promise<PayableBankAccount[]> {
  const response = await backendApi.get<PayableBankAccount[]>(
    '/finance/bank-transfer/accounts',
    { params: { invoice_id: invoiceId } },
  );
  return response.data;
}
