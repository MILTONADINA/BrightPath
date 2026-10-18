import { Prisma } from '@prisma/client';

export interface ReconciliationResult {
  payment_id: string;
  matched_invoices: string[];
  status: 'matched' | 'partial' | 'overpayment' | 'no_match' | 'flagged';
  confidence: number;
  notes: string;
}

export interface InvoiceCandidate {
  id: string;
  total_amount: Prisma.Decimal;
  amount_paid: Prisma.Decimal | null;
  currency: string | null;
}
