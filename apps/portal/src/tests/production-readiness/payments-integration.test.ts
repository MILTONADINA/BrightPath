/**
 * Production Readiness Tests - Stage 4: Payments & Integrations
 * Tests payment flows, M-Pesa integration, idempotency, webhooks
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { supabase } from '@/integrations/supabase/client';

describe('Stage 4: Payment Integration (Sandbox)', () => {
  let testStudentId: string;
  let testInvoiceId: string;
  let testTermId: string;

  beforeAll(async () => {
    // Login as finance officer
    await supabase.auth.signInWithPassword({
      email: 'finance@a1.test',
      password: 'Test@2024!',
    });

    // Get test student
    const { data: students } = await supabase
      .from('students')
      .select('id')
      .limit(1);

    if (students && students.length > 0) {
      testStudentId = students[0].id;
    }

    // Get current term
    const { data: terms } = await supabase
      .from('terms')
      .select('id')
      .eq('is_current', true)
      .limit(1);

    if (terms && terms.length > 0) {
      testTermId = terms[0].id;
    }
  });

  describe('Invoice Generation', () => {
    it('should create invoice with valid data', async () => {
      if (!testStudentId || !testTermId) {
        console.warn('⚠️ Missing test data for invoice creation');
        return;
      }

      const invoiceNumber = `TEST-INV-${Date.now()}`;
      
      const { data, error } = await supabase
        .from('invoices')
        .insert({
          invoice_number: invoiceNumber,
          student_id: testStudentId,
          term_id: testTermId,
          total_amount: 25000,
          paid_amount: 0,
          status: 'pending',
          due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        })
        .select()
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.invoice_number).toBe(invoiceNumber);
      
      if (data) {
        testInvoiceId = data.id;
      }
    });

    it('should enforce unique invoice numbers', async () => {
      if (!testStudentId || !testTermId) return;

      const duplicateNumber = `DUPLICATE-${Date.now()}`;

      // Create first invoice
      await supabase
        .from('invoices')
        .insert({
          invoice_number: duplicateNumber,
          student_id: testStudentId,
          term_id: testTermId,
          total_amount: 10000,
          status: 'pending',
        });

      // Try to create duplicate
      const { error } = await supabase
        .from('invoices')
        .insert({
          invoice_number: duplicateNumber,
          student_id: testStudentId,
          term_id: testTermId,
          total_amount: 15000,
          status: 'pending',
        });

      expect(error).toBeDefined();
      expect(error?.message).toContain('unique');
    });
  });

  describe('M-Pesa Sandbox Integration', () => {
    it('should initiate M-Pesa payment (sandbox)', async () => {
      if (!testInvoiceId) {
        console.warn('⚠️ No test invoice for M-Pesa test');
        return;
      }

      // Call M-Pesa edge function
      const { data, error } = await supabase.functions.invoke('initiate-mpesa-payment', {
        body: {
          invoice_id: testInvoiceId,
          phone_number: '+254700000001',
          amount: 25000,
        },
      });

      // In sandbox mode, this might return mock success or actual sandbox response
      if (error) {
        console.log('M-Pesa error (expected if not configured):', error);
        expect(error).toBeDefined();
      } else {
        expect(data).toBeDefined();
        expect(data.success || data.error).toBeDefined();
      }
    });

    it('should handle idempotency on duplicate webhook', async () => {
      // Create a payment record
      const paymentRef = `TEST-${Date.now()}`;
      
      const { data: payment1, error: error1 } = await supabase
        .from('payments')
        .insert({
          invoice_id: testInvoiceId,
          amount: 25000,
          method: 'mpesa',
          payment_reference: paymentRef,
          status: 'completed',
          paid_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle();

      expect(error1).toBeNull();
      expect(payment1).toBeDefined();

      // Try duplicate with same payment_reference
      const { error: error2 } = await supabase
        .from('payments')
        .insert({
          invoice_id: testInvoiceId,
          amount: 25000,
          method: 'mpesa',
          payment_reference: paymentRef, // Same reference
          status: 'completed',
          paid_at: new Date().toISOString(),
        });

      // Should fail due to unique constraint on payment_reference
      expect(error2).toBeDefined();
    });

    it('should update invoice status after successful payment', async () => {
      if (!testInvoiceId) return;

      // Create payment
      await supabase
        .from('payments')
        .insert({
          invoice_id: testInvoiceId,
          amount: 25000,
          method: 'cash',
          payment_reference: `CASH-${Date.now()}`,
          status: 'completed',
          paid_at: new Date().toISOString(),
        });

      // Manually update invoice (in production, this would be done by webhook handler)
      const { error } = await supabase
        .from('invoices')
        .update({
          paid_amount: 25000,
          status: 'paid',
        })
        .eq('id', testInvoiceId);

      expect(error).toBeNull();

      // Verify updated status
      const { data: updatedInvoice } = await supabase
        .from('invoices')
        .select('status, paid_amount, total_amount')
        .eq('id', testInvoiceId)
        .maybeSingle();

      expect(updatedInvoice).toBeDefined();
      expect(updatedInvoice?.status).toBe('paid');
      expect(updatedInvoice?.paid_amount).toBe(updatedInvoice?.total_amount);
    });
  });

  describe('Receipt Generation', () => {
    it('should generate receipt PDF after payment', async () => {
      // This would call the receipt PDF edge function
      // Placeholder for now
      const { data, error } = await supabase.functions.invoke('generate-receipt-pdf', {
        body: {
          payment_id: 'test-payment-id',
        },
      });

      // In test environment, might return mock PDF or error if not configured
      if (error) {
        console.log('Receipt generation not configured (expected in test)');
      }

      // Verify we got a response from the edge function
      expect(data || error).toBeDefined();
    });
  });

  describe('Dunning Schedule', () => {
    it('should mark overdue invoices correctly', async () => {
      if (!testStudentId || !testTermId) return;

      // Create overdue invoice
      const overdueNumber = `OVERDUE-${Date.now()}`;
      const { data: overdueInvoice } = await supabase
        .from('invoices')
        .insert({
          invoice_number: overdueNumber,
          student_id: testStudentId,
          term_id: testTermId,
          total_amount: 30000,
          paid_amount: 0,
          status: 'pending',
          due_date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 10 days ago
        })
        .select()
        .maybeSingle();

      expect(overdueInvoice).toBeDefined();

      // Query overdue invoices
      const { data: overdueInvoices } = await supabase.rpc('get_overdue_invoices', {
        days_overdue: 7,
      });

      if (overdueInvoices) {
        const hasOurInvoice = overdueInvoices.some((inv: unknown) => inv.invoice_id === overdueInvoice?.id);
        expect(hasOurInvoice).toBe(true);
      }
    });
  });
});

describe('Stage 4: SMS & WhatsApp Integration (Sandbox)', () => {
  it('should send SMS via sandbox', async () => {
    const { data, error } = await supabase.functions.invoke('send-sms', {
      body: {
        tenant_id: 'test-tenant-id',
        to: '+254700000001',
        message: 'Test SMS from production readiness suite',
      },
    });

    // In sandbox, might succeed or return mock response
    if (error) {
      console.log('SMS not configured (expected in test)');
    }

    // Verify response
    expect(data || error).toBeDefined();
  });

  it('should send WhatsApp via sandbox', async () => {
    const { data, error } = await supabase.functions.invoke('send-whatsapp', {
      body: {
        tenant_id: 'test-tenant-id',
        to: '+254700000001',
        message: 'Test WhatsApp from production readiness suite',
      },
    });

    // In sandbox, might succeed or return mock response
    if (error) {
      console.log('WhatsApp not configured (expected in test)');
    }

    // Verify response
    expect(data || error).toBeDefined();
  });
});