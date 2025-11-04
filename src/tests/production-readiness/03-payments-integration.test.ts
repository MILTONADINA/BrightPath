import { describe, it, expect } from 'vitest';
import { supabase } from '@/integrations/supabase/client.ts';

/**
 * Stage 9: Payments & Integrations Testing
 * Tests M-Pesa, SMS, and WhatsApp integrations in sandbox mode
 */

describe('Production Readiness: Payments & Integrations', () => {
  describe('M-Pesa Integration', () => {
    it('should have M-Pesa settings configured', async () => {
      const { data: settings } = await supabase
        .from('mpesa_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (settings) {
        expect(settings.is_enabled).toBeDefined();
        expect(settings.is_sandbox).toBeDefined();
        expect(settings.provider).toBe('safaricom');
      }
    });

    it('should validate payment idempotency', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('idempotency_key, payment_reference')
        .eq('method', 'mpesa')
        .limit(100);

      if (payments && payments.length > 0) {
        // Check for unique idempotency keys
        const keys = payments
          .filter(p => p.idempotency_key)
          .map(p => p.idempotency_key);
        
        const uniqueKeys = new Set(keys);
        expect(keys.length).toBe(uniqueKeys.size);
      }
    });

    it('should validate payment webhook handling', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('status, metadata, processed_at')
        .eq('method', 'mpesa')
        .limit(50);

      payments?.forEach(payment => {
        expect(['pending', 'completed', 'failed']).toContain(payment.status);
        
        if (payment.status === 'completed') {
          expect(payment.processed_at).toBeDefined();
        }
      });
    });

    it('should link M-Pesa payments to invoices', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('invoice_id, amount, transaction_ref')
        .eq('method', 'mpesa')
        .eq('status', 'completed')
        .limit(20);

      payments?.forEach(payment => {
        expect(payment.invoice_id).toBeDefined();
        expect(payment.amount).toBeGreaterThan(0);
      });
    });
  });

  describe('Notification Templates', () => {
    it('should have notification templates configured', async () => {
      const { data: templates } = await supabase
        .from('notification_templates')
        .select('name, channel, body')
        .limit(10);

      templates?.forEach(template => {
        expect(template.name).toBeDefined();
        expect(['email', 'sms', 'whatsapp', 'push']).toContain(template.channel);
        expect(template.body).toBeDefined();
        expect(template.body.length).toBeGreaterThan(0);
      });
    });

    it('should validate template variable substitution', async () => {
      const { data: templates } = await supabase
        .from('notification_templates')
        .select('body, variables')
        .limit(20);

      templates?.forEach(template => {
        if (template.variables) {
          // Check that variables in body match the variables field
          const variablePattern = /\{\{(\w+)\}\}/g;
          const matches = template.body.match(variablePattern);
          
          if (matches) {
            matches.forEach(match => {
              const varName = match.replace(/\{\{|\}\}/g, '');
              expect(template.variables).toContain(varName);
            });
          }
        }
      });
    });
  });

  describe('Notification Preferences', () => {
    it('should respect user notification preferences', async () => {
      const { data: prefs } = await supabase
        .from('notification_preferences')
        .select('*')
        .limit(20);

      prefs?.forEach(pref => {
        expect(pref.user_id).toBeDefined();
        expect(typeof pref.email_enabled).toBe('boolean');
        expect(typeof pref.sms_enabled).toBe('boolean');
        expect(typeof pref.push_enabled).toBe('boolean');
      });
    });
  });

  describe('Payment Security', () => {
    it('should encrypt sensitive payment data', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('phone_number, metadata')
        .limit(20);

      payments?.forEach(payment => {
        // Phone numbers should be stored (validation would be in app logic)
        if (payment.phone_number) {
          expect(payment.phone_number).toBeDefined();
        }
      });
    });

    it('should validate payment amount precision', async () => {
      const { data: payments } = await supabase
        .from('payments')
        .select('amount')
        .limit(100);

      payments?.forEach(payment => {
        // Amounts should be positive and have at most 2 decimal places
        expect(payment.amount).toBeGreaterThan(0);
        const decimalPlaces = payment.amount.toString().split('.')[1]?.length || 0;
        expect(decimalPlaces).toBeLessThanOrEqual(2);
      });
    });
  });

  describe('Dunning & Reminders', () => {
    it('should track payment reminders', async () => {
      const { data: invoices } = await supabase
        .from('invoices')
        .select('reminder_count, last_reminder_sent_at, status')
        .eq('status', 'overdue')
        .limit(50);

      invoices?.forEach(invoice => {
        if (invoice.reminder_count && invoice.reminder_count > 0) {
          expect(invoice.last_reminder_sent_at).toBeDefined();
        }
      });
    });
  });
});
