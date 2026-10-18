/**
 * Validation contract for the manual (bank transfer / cash / mobile-money)
 * payment dialog.
 *
 * `amount` is a STRING and stays one. The dialog POSTs it to
 * `POST /finance/payments`, whose `CreatePaymentDto.amount` is guarded by
 * `@IsExactMoney` — that decorator rejects a JSON number outright and requires
 * an exact decimal string in [1, 10000000]. Parsing the field to a float here
 * (`valueAsNumber`) both broke the wire contract and made a 2-decimal amount
 * unrepresentable, so the schema validates the typed text instead.
 */

import { z } from "zod";
import { isExactMoneyInRange } from "@/lib/exact-money";

/** Mirrors CreatePaymentDto's @IsExactMoney({ min: '1', max: '10000000' }). */
const PAYMENT_MIN = "1";
const PAYMENT_MAX = "10000000";

export const manualPaymentSchema = z.object({
  receipt_number: z.string().min(3, "Receipt number must be at least 3 characters"),
  receipt_type: z.enum(["mpesa", "mtn_momo", "airtel_money", "bank_transfer", "card", "cash"]),
  amount: z
    .string()
    .refine(
      (value) => isExactMoneyInRange(value, PAYMENT_MIN, PAYMENT_MAX),
      "Amount must be at least 1, with at most 2 decimal places",
    ),
  payer_name: z.string().min(2, "Payer name is required"),
  payer_phone: z.string().optional(), payer_account: z.string().optional(),
  bank_name: z.string().optional(), branch_name: z.string().optional(),
  transaction_date: z.string(),
  verification_notes: z.string().optional(),
});

export type ManualPaymentForm = z.infer<typeof manualPaymentSchema>;
