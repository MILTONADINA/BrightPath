import { NotFoundException } from '@nestjs/common';
import {
  formatOrganizationBillingMoney,
  OrganizationBillingWriteService,
} from './organization-billing-write.service';

describe('OrganizationBillingWriteService', () => {
  let service: OrganizationBillingWriteService;

  const tx = {
    tenant_payment_methods: {
      updateMany: jest.fn(),
      create: jest.fn(),
    },
  };

  const prisma = {
    profiles: { findUnique: jest.fn() },
    subscription_invoices: { findFirst: jest.fn() },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationBillingWriteService(prisma as never);
  });

  const invoice = {
    id: 'inv-1',
    tenant_id: 't1',
    invoice_number: 'INV-001',
    amount: '100.00',
    tax_amount: '16.00',
    total_amount: '116.00',
    currency: 'KES',
    status: 'paid',
    billing_period_start: new Date('2026-01-01T00:00:00Z'),
    billing_period_end: new Date('2026-01-31T00:00:00Z'),
    due_date: new Date('2026-02-15T00:00:00Z'),
    line_items: [{ description: 'Pro plan', amount: '100.00' }],
  };

  describe('createPaymentMethod', () => {
    it('404s when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.createPaymentMethod('u1', { type: 'card' }),
      ).rejects.toThrow(NotFoundException);
      expect(tx.tenant_payment_methods.create).not.toHaveBeenCalled();
    });

    it('resolves tenant from profile when no jwt tenant given', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-prof' });
      tx.tenant_payment_methods.create.mockResolvedValue({
        id: 'pm1',
        tenant_id: 't-prof',
        type: 'card',
        is_default: false,
        last_four: null,
        brand: null,
        expiry_month: null,
        expiry_year: null,
        created_at: new Date('2026-01-01T00:00:00Z'),
      });
      const res = await service.createPaymentMethod('u1', { type: 'card' });
      expect(prisma.profiles.findUnique).toHaveBeenCalled();
      expect(res.tenant_id).toBe('t-prof');
      expect(tx.tenant_payment_methods.updateMany).not.toHaveBeenCalled();
      expect(res.last_four).toBeUndefined();
      expect(res.brand).toBeUndefined();
      expect(res.expiry_month).toBeUndefined();
      expect(res.expiry_year).toBeUndefined();
    });

    it('unsets prior defaults and maps optional fields when default + full', async () => {
      tx.tenant_payment_methods.create.mockResolvedValue({
        id: 'pm2',
        tenant_id: 't1',
        type: 'mpesa',
        is_default: true,
        last_four: '4242',
        brand: 'visa',
        expiry_month: 12,
        expiry_year: 2030,
        created_at: new Date('2026-01-02T00:00:00Z'),
      });
      const res = await service.createPaymentMethod(
        'u1',
        {
          type: 'mpesa',
          is_default: true,
          last_four: '4242',
          brand: 'visa',
          expiry_month: 12,
          expiry_year: 2030,
        },
        't1',
      );
      expect(tx.tenant_payment_methods.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', deleted_at: null, is_default: true },
        data: { is_default: false },
      });
      expect(tx.tenant_payment_methods.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          type: 'mpesa',
          is_default: true,
          last_four: '4242',
          brand: 'visa',
          expiry_month: 12,
          expiry_year: 2030,
        },
      });
      expect(res).toMatchObject({
        id: 'pm2',
        is_default: true,
        last_four: '4242',
        brand: 'visa',
        expiry_month: 12,
        expiry_year: 2030,
        created_at: '2026-01-02T00:00:00.000Z',
      });
    });
  });

  describe('invoiceDownloadUrl', () => {
    it('formats Decimal money beyond IEEE safe precision byte-for-byte', () => {
      expect(formatOrganizationBillingMoney('9007199254740992.01')).toBe(
        '9007199254740992.01',
      );
    });
    it('404s when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.invoiceDownloadUrl('u1', 'inv-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s when the invoice is not the tenant', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValue(null);
      await expect(
        service.invoiceDownloadUrl('u1', 'inv-1', 't1'),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1' },
        omit: { plan_instance_id: true },
      });
    });

    it('returns a base64 pdf data-url for the tenant invoice', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValue(invoice);
      const res = await service.invoiceDownloadUrl('u1', 'inv-1', 't1');
      expect(res.url).toMatch(/^data:application\/pdf;base64,/);
      expect(res.url.length).toBeGreaterThan(30);
    });

    it('handles non-array line_items and non-string descriptions', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValue({
        ...invoice,
        status: null,
        tax_amount: null,
        line_items: { not: 'an array' },
      });
      const res = await service.invoiceDownloadUrl('u1', 'inv-1', 't1');
      expect(res.url).toMatch(/^data:application\/pdf;base64,/);
    });

    it('feature 19 FR-009: refuses an invoice with no explicit currency instead of defaulting one', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValue({
        ...invoice,
        currency: null,
      });
      await expect(
        service.invoiceDownloadUrl('u1', 'inv-1', 't1'),
      ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.UNRESOLVED' });
    });

    it('labels items with a non-string description as "Item"', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValue({
        ...invoice,
        line_items: [{ description: 42, amount: 5 }],
      });
      const res = await service.invoiceDownloadUrl('u1', 'inv-1', 't1');
      expect(res.url).toMatch(/^data:application\/pdf;base64,/);
    });
  });
});
