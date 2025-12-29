import { supabase } from '@/integrations/supabase/client';

interface Payment {
  id: string;
  amount: number;
  currency: string;
  student_id: string;
  payment_date: string;
  reference: string;
  status: string;
}

interface Invoice {
  id: string;
  student_id: string;
  amount: number;
  currency: string;
  status: string;
  due_date: string;
}

interface ReconciliationResult {
  payment_id: string;
  matched_invoices: string[];
  status: 'matched' | 'partial' | 'overpayment' | 'no_match' | 'flagged';
  confidence: number;
  notes: string;
}

/**
 * Automated Payment Reconciliation System
 * Matches payments to invoices automatically
 */
export class PaymentReconciliation {
  /**
   * Match a payment to invoices
   */
  static async reconcilePayment(payment: Payment): Promise<ReconciliationResult> {
    // Step 1: Find candidate invoices
    const candidates = await this.findCandidateInvoices(payment);

    if (candidates.length === 0) {
      return {
        payment_id: payment.id,
        matched_invoices: [],
        status: 'no_match',
        confidence: 0,
        notes: 'No matching invoices found for this student',
      };
    }

    // Step 2: Exact amount match
    const exactMatch = candidates.find(
      inv => Math.abs(inv.amount - payment.amount) < 0.01 && inv.currency === payment.currency
    );

    if (exactMatch) {
      await this.applyPaymentToInvoice(payment.id, exactMatch.id, payment.amount);
      return {
        payment_id: payment.id,
        matched_invoices: [exactMatch.id],
        status: 'matched',
        confidence: 100,
        notes: 'Exact amount match',
      };
    }

    // Step 3: Multiple invoice match (payment covers multiple invoices)
    const multiMatch = await this.tryMultipleInvoiceMatch(payment, candidates);
    if (multiMatch) {
      return multiMatch;
    }

    // Step 4: Partial payment match
    const partialMatch = await this.tryPartialMatch(payment, candidates);
    if (partialMatch) {
      return partialMatch;
    }

    // Step 5: Check for overpayment
    const smallestInvoice = candidates.reduce((min, inv) => 
      inv.amount < min.amount ? inv : min
    );

    if (payment.amount > smallestInvoice.amount) {
      await this.applyPaymentToInvoice(payment.id, smallestInvoice.id, smallestInvoice.amount);
      
      // Create credit note for remaining amount
      const remainingAmount = payment.amount - smallestInvoice.amount;
      await this.createCreditNote(payment.student_id, remainingAmount, payment.currency);

      return {
        payment_id: payment.id,
        matched_invoices: [smallestInvoice.id],
        status: 'overpayment',
        confidence: 80,
        notes: `Overpayment of ${payment.currency} ${remainingAmount.toFixed(2)}. Credit note created.`,
      };
    }

    // Step 6: Flag for manual review
    return {
      payment_id: payment.id,
      matched_invoices: [],
      status: 'flagged',
      confidence: 0,
      notes: 'Requires manual review - ambiguous match',
    };
  }

  /**
   * Find candidate invoices for a payment
   */
  private static async findCandidateInvoices(payment: Payment): Promise<Invoice[]> {
    const { data, error } = await supabase
      .from('invoices')
      .select('*')
      .eq('student_id', payment.student_id)
      .in('status', ['pending', 'partial'])
      .order('due_date', { ascending: true });

    if (error) {
      console.error('Error finding candidate invoices:', error);
      return [];
    }

    return data as Invoice[];
  }

  /**
   * Try to match payment across multiple invoices
   */
  private static async tryMultipleInvoiceMatch(
    payment: Payment,
    candidates: Invoice[]
  ): Promise<ReconciliationResult | null> {
    let remainingAmount = payment.amount;
    const matchedInvoices: string[] = [];

    for (const invoice of candidates) {
      if (remainingAmount <= 0) break;

      const amountToApply = Math.min(remainingAmount, invoice.amount);
      await this.applyPaymentToInvoice(payment.id, invoice.id, amountToApply);
      
      matchedInvoices.push(invoice.id);
      remainingAmount -= amountToApply;

      // If we've matched the exact payment amount
      if (Math.abs(remainingAmount) < 0.01) {
        return {
          payment_id: payment.id,
          matched_invoices: matchedInvoices,
          status: 'matched',
          confidence: 95,
          notes: `Payment matched across ${matchedInvoices.length} invoices`,
        };
      }
    }

    return null;
  }

  /**
   * Try partial payment match
   */
  private static async tryPartialMatch(
    payment: Payment,
    candidates: Invoice[]
  ): Promise<ReconciliationResult | null> {
    // Find invoice that can accept this as partial payment
    const matchingInvoice = candidates.find(inv => inv.amount > payment.amount);

    if (matchingInvoice) {
      await this.applyPaymentToInvoice(payment.id, matchingInvoice.id, payment.amount);

      return {
        payment_id: payment.id,
        matched_invoices: [matchingInvoice.id],
        status: 'partial',
        confidence: 85,
        notes: `Partial payment of ${payment.currency} ${payment.amount.toFixed(2)} applied to invoice`,
      };
    }

    return null;
  }

  /**
   * Apply payment to invoice
   */
  private static async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number
  ): Promise<void> {
    // Link payment to invoice
    await supabase
      .from('payments')
      .update({ invoice_id: invoiceId })
      .eq('id', paymentId);

    // Update invoice status
    const { data: invoice } = await supabase
      .from('invoices')
      .select('amount, paid_amount')
      .eq('id', invoiceId)
      .single();

    if (invoice) {
      const totalPaid = (invoice.paid_amount || 0) + amount;
      const status = Math.abs(totalPaid - invoice.amount) < 0.01 ? 'paid' : 'partial';

      await supabase
        .from('invoices')
        .update({
          paid_amount: totalPaid,
          status,
        })
        .eq('id', invoiceId);
    }
  }

  /**
   * Create credit note for overpayment
   */
  private static async createCreditNote(
    studentId: string,
    amount: number,
    currency: string
  ): Promise<void> {
    const { data: profile } = await supabase.auth.getUser();
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', profile.user?.id)
      .single();

    await supabase.from('credit_notes').insert({
      tenant_id: userProfile?.tenant_id,
      student_id: studentId,
      amount,
      currency,
      remaining_balance: amount,
      reason: 'Overpayment',
      status: 'active',
      created_by: profile.user?.id,
    });
  }

  /**
   * Batch reconcile all unmatched payments
   */
  static async reconcileAllPending(): Promise<ReconciliationResult[]> {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('status', 'completed')
      .is('invoice_id', null);

    if (!payments) return [];

    const results: ReconciliationResult[] = [];

    for (const payment of payments) {
      const result = await this.reconcilePayment(payment as Payment);
      results.push(result);
    }

    return results;
  }

  /**
   * Handle duplicate payments
   */
  static async detectDuplicates(payment: Payment): Promise<Payment[]> {
    const { data: duplicates } = await supabase
      .from('payments')
      .select('*')
      .eq('student_id', payment.student_id)
      .eq('amount', payment.amount)
      .eq('currency', payment.currency)
      .neq('id', payment.id)
      .gte('payment_date', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // Within 24 hours
      .limit(5);

    return (duplicates || []) as Payment[];
  }
}
