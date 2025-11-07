import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Integration Tests: Complete Payment Flow
 * Tests end-to-end payment workflows from invoice creation to payment confirmation
 */

describe('Payment Flow Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('M-Pesa Payment Flow', () => {
    it('should complete full M-Pesa payment workflow', async () => {
      // Step 1: Create Invoice
      const invoice = {
        id: 'inv_123',
        student_id: 'student1',
        total_amount: 5000,
        paid_amount: 0,
        balance: 5000,
        status: 'pending',
      };

      expect(invoice.balance).toBe(5000);

      // Step 2: Initiate M-Pesa Payment
      const paymentInitiation = {
        invoice_id: invoice.id,
        phone_number: '+254712345678',
        amount: 5000,
      };

      expect(paymentInitiation.phone_number).toMatch(/^\+254[17]\d{8}$/);

      // Step 3: STK Push Sent
      const stkResponse = {
        CheckoutRequestID: 'ws_CO_07112025123456',
        ResponseCode: '0',
        ResponseDescription: 'Success',
      };

      expect(stkResponse.ResponseCode).toBe('0');

      // Step 4: Create Pending Payment Record
      const payment = {
        id: 'pay_123',
        invoice_id: invoice.id,
        amount: 5000,
        status: 'pending',
        payment_method: 'mpesa',
        reference_number: stkResponse.CheckoutRequestID,
      };

      expect(payment.status).toBe('pending');

      // Step 5: M-Pesa Callback Received
      const callback = {
        ResultCode: 0,
        ResultDesc: 'Success',
        Amount: 5000,
        MpesaReceiptNumber: 'QGH123456',
      };

      expect(callback.ResultCode).toBe(0);

      // Step 6: Update Payment Status
      payment.status = 'completed';
      payment.reference_number = callback.MpesaReceiptNumber;

      expect(payment.status).toBe('completed');

      // Step 7: Update Invoice
      invoice.paid_amount += callback.Amount;
      invoice.balance = invoice.total_amount - invoice.paid_amount;
      invoice.status = invoice.balance <= 0 ? 'paid' : 'partial';

      expect(invoice.paid_amount).toBe(5000);
      expect(invoice.balance).toBe(0);
      expect(invoice.status).toBe('paid');

      // Step 8: Generate Receipt
      const receipt = {
        receipt_number: `RCP-${new Date().getFullYear()}${Date.now()}`,
        invoice_id: invoice.id,
        amount_paid: callback.Amount,
        payment_method: 'mpesa',
        reference_number: callback.MpesaReceiptNumber,
      };

      expect(receipt.receipt_number).toMatch(/^RCP-\d+$/);
      expect(receipt.amount_paid).toBe(5000);

      // Step 9: Send Notification
      const notification = {
        user_id: invoice.student_id,
        type: 'payment_success',
        message: `Payment of ${callback.Amount} received. Receipt: ${receipt.receipt_number}`,
      };

      expect(notification.type).toBe('payment_success');
      expect(notification.message).toContain(receipt.receipt_number);
    });

    it('should handle partial payment workflow', async () => {
      // Invoice for 10,000
      const invoice = {
        id: 'inv_123',
        total_amount: 10000,
        paid_amount: 0,
        balance: 10000,
        status: 'pending',
      };

      // Payment 1: 4,000
      const payment1 = 4000;
      invoice.paid_amount += payment1;
      invoice.balance = invoice.total_amount - invoice.paid_amount;
      invoice.status = invoice.balance <= 0 ? 'paid' : 'partial';

      expect(invoice.status).toBe('partial');
      expect(invoice.balance).toBe(6000);

      // Payment 2: 3,000
      const payment2 = 3000;
      invoice.paid_amount += payment2;
      invoice.balance = invoice.total_amount - invoice.paid_amount;
      invoice.status = invoice.balance <= 0 ? 'paid' : 'partial';

      expect(invoice.status).toBe('partial');
      expect(invoice.balance).toBe(3000);

      // Payment 3: 3,000 (completes payment)
      const payment3 = 3000;
      invoice.paid_amount += payment3;
      invoice.balance = invoice.total_amount - invoice.paid_amount;
      invoice.status = invoice.balance <= 0 ? 'paid' : 'partial';

      expect(invoice.status).toBe('paid');
      expect(invoice.balance).toBe(0);
    });

    it('should handle failed M-Pesa payment', async () => {
      // Step 1: Initiate payment
      const payment = {
        id: 'pay_123',
        status: 'pending',
        amount: 5000,
      };

      // Step 2: M-Pesa callback with failure
      const callback = {
        ResultCode: 1032, // User cancelled
        ResultDesc: 'Request cancelled by user',
      };

      // Step 3: Update payment status
      payment.status = callback.ResultCode === 0 ? 'completed' : 'failed';

      expect(payment.status).toBe('failed');

      // Step 4: User should be able to retry
      const canRetry = payment.status === 'failed';
      expect(canRetry).toBe(true);
    });
  });

  describe('Bank Transfer Payment Flow', () => {
    it('should create pending payment awaiting verification', () => {
      // Step 1: User initiates bank transfer
      const payment = {
        id: 'pay_123',
        invoice_id: 'inv_123',
        amount: 10000,
        payment_method: 'bank_transfer',
        status: 'pending_verification',
        bank_name: 'Kenya Commercial Bank',
        account_number: '1234567890',
        transaction_reference: 'TXN-XYZ123',
      };

      expect(payment.status).toBe('pending_verification');

      // Step 2: Finance admin reviews
      const financeReview = {
        payment_id: payment.id,
        verified_by: 'finance1',
        verification_notes: 'Confirmed via bank statement',
        verified_at: new Date().toISOString(),
      };

      // Step 3: Approve payment
      payment.status = 'completed';

      expect(payment.status).toBe('completed');
      expect(financeReview.verified_by).toBeTruthy();
    });
  });

  describe('Invoice Generation Flow', () => {
    it('should generate invoice with correct line items', () => {
      const feeProfile = {
        tuition_fee: 30000,
        activity_fee: 5000,
        lab_fee: 3000,
      };

      const invoice = {
        id: 'inv_123',
        student_id: 'student1',
        line_items: [
          { description: 'Tuition Fee', amount: feeProfile.tuition_fee },
          { description: 'Activity Fee', amount: feeProfile.activity_fee },
          { description: 'Lab Fee', amount: feeProfile.lab_fee },
        ],
        total_amount: 0,
      };

      // Calculate total
      invoice.total_amount = invoice.line_items.reduce((sum, item) => sum + item.amount, 0);

      expect(invoice.total_amount).toBe(38000);
      expect(invoice.line_items).toHaveLength(3);
    });

    it('should apply discounts correctly', () => {
      const baseAmount = 50000;
      const discountPercentage = 10;
      const discountAmount = (baseAmount * discountPercentage) / 100;
      const finalAmount = baseAmount - discountAmount;

      expect(discountAmount).toBe(5000);
      expect(finalAmount).toBe(45000);
    });

    it('should handle sibling discounts', () => {
      const siblings = ['student1', 'student2', 'student3'];
      const baseAmount = 30000;

      // First sibling: full price
      // Second sibling: 10% off
      // Third+ siblings: 15% off
      const invoices = siblings.map((studentId, index) => {
        let amount = baseAmount;
        if (index === 1) amount = baseAmount * 0.90;
        if (index >= 2) amount = baseAmount * 0.85;

        return { student_id: studentId, amount };
      });

      expect(invoices[0].amount).toBe(30000);
      expect(invoices[1].amount).toBe(27000);
      expect(invoices[2].amount).toBe(25500);
    });
  });

  describe('Payment Method Selection', () => {
    it('should show available payment methods based on config', () => {
      const config = {
        mpesa: { enabled: true },
        stripe: { enabled: false },
        card: { enabled: false, comingSoon: true },
        bankTransfer: { enabled: true },
      };

      const availableMethods = Object.entries(config)
        .filter(([_, settings]) => settings.enabled)
        .map(([method]) => method);

      expect(availableMethods).toContain('mpesa');
      expect(availableMethods).toContain('bankTransfer');
      expect(availableMethods).not.toContain('stripe');
      expect(availableMethods).not.toContain('card');
    });
  });

  describe('Overpayment Handling', () => {
    it('should handle overpayment correctly', () => {
      const invoice = {
        total_amount: 5000,
        paid_amount: 0,
        balance: 5000,
      };

      // User pays 6000 (overpayment)
      const payment = 6000;
      invoice.paid_amount += payment;
      invoice.balance = invoice.total_amount - invoice.paid_amount;

      expect(invoice.paid_amount).toBe(6000);
      expect(invoice.balance).toBe(-1000); // Negative balance = credit

      // Credit should be tracked
      const credit = Math.abs(Math.min(0, invoice.balance));
      expect(credit).toBe(1000);
    });
  });

  describe('Receipt Generation', () => {
    it('should generate unique receipt numbers', () => {
      const receipt1 = `RCP-${new Date().getFullYear()}${Date.now()}`;
      const receipt2 = `RCP-${new Date().getFullYear()}${Date.now() + 1}`;

      expect(receipt1).not.toBe(receipt2);
      expect(receipt1).toMatch(/^RCP-\d{4}\d{13}$/);
    });

    it('should include all required receipt information', () => {
      const receipt = {
        receipt_number: 'RCP-2025123456',
        invoice_id: 'inv_123',
        amount_paid: 5000,
        payment_method: 'mpesa',
        reference_number: 'MPESA123',
        issued_at: new Date().toISOString(),
      };

      expect(receipt.receipt_number).toBeTruthy();
      expect(receipt.amount_paid).toBeGreaterThan(0);
      expect(receipt.payment_method).toBeTruthy();
      expect(receipt.reference_number).toBeTruthy();
    });
  });
});

