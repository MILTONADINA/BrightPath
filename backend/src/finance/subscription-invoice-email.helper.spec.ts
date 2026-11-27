import { UnprocessableEntityException } from '@nestjs/common';
import { renderSubscriptionInvoiceEmail } from './subscription-invoice-email.helper';

const invoice = {
  invoice_number: 'SUB-1001',
  amount: '100.00',
  tax_amount: '16.00',
  total_amount: '116.00',
  currency: 'KES',
  billing_period_start: new Date('2026-08-01T00:00:00.000Z'),
  billing_period_end: new Date('2026-08-31T00:00:00.000Z'),
  due_date: new Date('2026-09-01T00:00:00.000Z'),
  status: 'pending',
  line_items: [
    { description: 'Core plan', amount: '100.00' },
    { description: 'Tax', amount: '16.00' },
  ],
};

describe('renderSubscriptionInvoiceEmail', () => {
  it('renders every stored line and the authoritative period', () => {
    const content = renderSubscriptionInvoiceEmail(invoice);
    expect(content.subject).toBe('Subscription Invoice SUB-1001');
    expect(content.text).toContain('Billing period: 2026-08-01 — 2026-08-31');
    expect(content.text).toContain('- Core plan — KES 100.00');
    expect(content.text).toContain('- Tax — KES 16.00');
    expect(content.text).toContain('Total: KES 116.00');
  });

  it.each([
    { line_items: [{ description: 'Wrong', amount: '99.99' }] },
    { line_items: [{ description: 'Too precise', amount: '100.001' }] },
    {
      line_items: [
        { description: 'Wrong currency', amount: '100.00', currency: 'USD' },
      ],
    },
    { line_items: [] },
    { total_amount: '115.99' },
  ])('fails closed on an invalid financial breakdown: %p', (override) => {
    expect(() =>
      renderSubscriptionInvoiceEmail({ ...invoice, ...override }),
    ).toThrow(UnprocessableEntityException);
  });

  it('neutralizes control characters in stored header/body fields', () => {
    const content = renderSubscriptionInvoiceEmail({
      ...invoice,
      invoice_number: 'SUB-1\r\nBcc: attacker@example.com',
      line_items: [{ description: 'Core\nplan', amount: '100.00' }],
    });
    expect(content.subject).not.toContain('\n');
    expect(content.text).toContain('- Core plan — KES 100.00');
  });
});
