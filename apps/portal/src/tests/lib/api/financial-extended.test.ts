/**
 * Extended tests for financial.ts API service
 *
 * Covers subscription management, student fee search, receipt verification,
 * and other functions not covered by the base test.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchSubscriptionPlans,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  deleteSubscriptionPlan,
  fetchOrganizationInstitutions,
  assignInstitutionToOrg,
  removeInstitutionFromOrg,
  fetchSubscriptionAddons,
  createSubscriptionAddon,
  fetchAvailableTenantsForOrg,
  fetchUserOrganization,
  upsertOrganizationBillingContact,
  searchStudentsForFees,
  fetchStudentFeeInvoices,
  fetchPaymentsByInvoiceIds,
  fetchInvoiceStudentProfile,
  verifyReceipt,
  verifyReceiptUniquenessViaBackend,
} from '@/lib/api/financial';

describe('Financial API Extended', () => {
  beforeEach(() => vi.clearAllMocks());

  // ========== Subscription Plans ==========

  describe('fetchSubscriptionPlans', () => {
    it('should get subscription plans', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'sp1', name: 'Pro' }] });
      const result = await fetchSubscriptionPlans();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-plans');
      expect(result[0].name).toBe('Pro');
    });
  });

  describe('createSubscriptionPlan', () => {
    it('POSTs to the served upsert route /platform/subscription-plans', async () => {
      // /finance/subscription-plans has only GET+DELETE (POST 404'd); the write
      // route is the platform upsert, body = UpsertSubscriptionPlanDto shape.
      // monthly_price is @IsExactMoney — an exact decimal STRING, never a number.
      const plan = { name: 'Enterprise', tier: 'enterprise', monthly_price: '100.00' };
      mockPost.mockResolvedValue({ data: {} });
      await createSubscriptionPlan(plan);
      expect(mockPost).toHaveBeenCalledWith('/platform/subscription-plans', {
        ...plan,
        yearly_price: undefined,
      });
      expect(typeof mockPost.mock.calls[0][1].monthly_price).toBe('string');
    });

    it('normalizes legacy numeric prices at the wire boundary', async () => {
      await createSubscriptionPlan({
        name: 'Legacy',
        monthly_price: 100 as unknown as string,
        yearly_price: 1000 as unknown as string,
      });
      expect(mockPost.mock.calls[0][1]).toMatchObject({
        monthly_price: '100.00',
        yearly_price: '1000.00',
      });
    });

    it('does not round an inexact floating-point plan price', async () => {
      await expect(
        createSubscriptionPlan({
          name: 'Inexact',
          monthly_price: (0.1 + 0.2) as unknown as string,
        }),
      ).rejects.toThrow(/exact amount/);
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('updateSubscriptionPlan', () => {
    it('POSTs to the upsert route with id in the body (no PATCH)', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await updateSubscriptionPlan('sp1', { name: 'Updated' });
      expect(mockPost).toHaveBeenCalledWith('/platform/subscription-plans', {
        name: 'Updated',
        id: 'sp1',
        monthly_price: undefined,
        yearly_price: undefined,
      });
    });
  });

  describe('deleteSubscriptionPlan', () => {
    it('should delete subscription plan', async () => {
      mockDelete.mockResolvedValue({ data: {} });
      await deleteSubscriptionPlan('sp1');
      expect(mockDelete).toHaveBeenCalledWith('/finance/subscription-plans/sp1');
    });
  });

  // ========== Organization Institutions ==========

  describe('fetchOrganizationInstitutions', () => {
    it('should fetch institutions for org', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'inst1', tenant_name: 'School A' }] });
      const result = await fetchOrganizationInstitutions('org1');
      expect(mockGet).toHaveBeenCalledWith('/finance/organizations/org1/institutions');
      expect(result[0].tenant_name).toBe('School A');
    });
  });

  describe('assignInstitutionToOrg', () => {
    it('should assign institution', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await assignInstitutionToOrg('org1', 't1');
      expect(mockPost).toHaveBeenCalledWith('/finance/organizations/org1/institutions', { tenantId: 't1' });
    });
  });

  describe('removeInstitutionFromOrg', () => {
    it('should remove institution', async () => {
      mockDelete.mockResolvedValue({ data: {} });
      await removeInstitutionFromOrg('org1', 't1');
      expect(mockDelete).toHaveBeenCalledWith('/finance/organizations/org1/institutions/t1');
    });
  });

  // ========== Subscription Addons ==========

  describe('fetchSubscriptionAddons', () => {
    it('should fetch addons', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1', name: 'SMS Pack' }] });
      const result = await fetchSubscriptionAddons();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-addons');
      expect(result[0].name).toBe('SMS Pack');
    });
  });

  describe('createSubscriptionAddon', () => {
    it('should create addon', async () => {
      const addon = { name: 'Extra Storage', price: '50', billing_cycle: 'monthly' as const };
      mockPost.mockResolvedValue({ data: { id: 'a2', ...addon } });
      const result = await createSubscriptionAddon(addon);
      // Only the whitelisted CreateSubscriptionAddonDto keys are sent; billing_cycle
      // (and any other non-DTO key) is stripped to avoid a 400 under forbidNonWhitelisted.
      expect(mockPost).toHaveBeenCalledWith('/finance/subscription-addons', {
        name: 'Extra Storage',
        description: undefined,
        addon_type: undefined,
        // @IsExactMoney: the addon price leaves as an exact decimal string.
        price: '50.00',
      });
      expect(result.name).toBe('Extra Storage');
    });
  });

  // ========== Available Tenants ==========

  describe('fetchAvailableTenantsForOrg', () => {
    it('should fetch available tenants', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't2', name: 'School B' }] });
      const result = await fetchAvailableTenantsForOrg('org1');
      expect(mockGet).toHaveBeenCalledWith('/finance/organizations/org1/available-tenants');
      expect(result[0].name).toBe('School B');
    });
  });

  // ========== User Organization ==========

  describe('fetchUserOrganization', () => {
    it('should return org when found', async () => {
      mockGet.mockResolvedValue({ data: { id: 'org1', name: 'My Org' } });
      const result = await fetchUserOrganization('u1');
      expect(mockGet).toHaveBeenCalledWith('/finance/users/u1/organization');
      expect(result!.name).toBe('My Org');
    });

    it('should return null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await fetchUserOrganization('missing');
      expect(result).toBeNull();
    });
  });

  // ========== Billing Contact ==========

  describe('upsertOrganizationBillingContact', () => {
    it('should upsert billing contact', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const contact = { name: 'Jane', email: 'jane@test.com', phone: '+254700000000' };
      await upsertOrganizationBillingContact('org1', contact);
      expect(mockPost).toHaveBeenCalledWith('/finance/organizations/org1/billing-contact', contact);
    });
  });

  // ========== Student Fee Search ==========

  describe('searchStudentsForFees', () => {
    it('should search students with default limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1', admission_number: 'A001' }] });
      const result = await searchStudentsForFees('John');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/search', {
        params: { q: 'John', limit: 10 },
      });
      expect(result[0].admission_number).toBe('A001');
    });

    it('should search with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await searchStudentsForFees('Jane', 5);
      expect(mockGet).toHaveBeenCalledWith('/finance/students/search', {
        params: { q: 'Jane', limit: 5 },
      });
    });
  });

  describe('fetchStudentFeeInvoices', () => {
    it('normalizes student invoice money fields at the API boundary', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'inv1', total_amount: '50000.00', amount_paid: '40000.00' }],
      });
      const result = await fetchStudentFeeInvoices('s1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/invoices', {
        params: { limit: 100 },
      });
      // Prisma Decimal values stay exact strings at the transport boundary;
      // arithmetic consumers must convert them to integer minor units.
      expect(result).toEqual([
        {
          id: 'inv1',
          subtotal: '0',
          discount_amount: '0',
          total_amount: '50000.00',
          paid_amount: '40000.00',
          balance: null,
          invoiceItems: undefined,
        },
      ]);
    });
  });

  describe('fetchPaymentsByInvoiceIds', () => {
    it('should fetch payments by invoice IDs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pay1' }] });
      const result = await fetchPaymentsByInvoiceIds(['inv1', 'inv2']);
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/by-invoices', {
        params: { invoiceIds: 'inv1,inv2' },
      });
      expect(result).toEqual([{ id: 'pay1' }]);
    });
  });

  describe('fetchInvoiceStudentProfile', () => {
    it('should fetch invoice student profile', async () => {
      mockGet.mockResolvedValue({ data: { student: { name: 'John' } } });
      const result = await fetchInvoiceStudentProfile('inv1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1/student-profile');
      expect(result.student.name).toBe('John');
    });
  });

  // ========== Receipt Verification ==========

  describe('verifyReceipt', () => {
    it('should verify receipt', async () => {
      mockPatch.mockResolvedValue({ data: {} });
      await verifyReceipt('r1', { status: 'approved', notes: 'OK', verifiedBy: 'user1' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/receipts/r1/verify', {
        status: 'approved',
        notes: 'OK',
        verifiedBy: 'user1',
      });
    });
  });

  describe('verifyReceiptUniquenessViaBackend', () => {
    it('should return true for unique receipt', async () => {
      mockPost.mockResolvedValue({ data: { unique: true } });
      const result = await verifyReceiptUniquenessViaBackend('REC-001');
      expect(mockPost).toHaveBeenCalledWith('/finance/payments/verify-receipt', {
        receipt_number: 'REC-001',
      });
      expect(result).toBe(true);
    });

    it('should return false for duplicate receipt', async () => {
      mockPost.mockResolvedValue({ data: { unique: false } });
      const result = await verifyReceiptUniquenessViaBackend('REC-DUP');
      expect(result).toBe(false);
    });
  });
});
