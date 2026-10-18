export interface CreateBankAccountInput {
  account_name: string;
  bank_name: string;
  account_number: string;
  currency: string;
  is_primary?: boolean;
}
