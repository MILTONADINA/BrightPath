import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { activatePaidPlanCheckoutInTransaction } from './paid-plan-checkout-activation.helper';
import { resolveBulkInvoicePreflight } from './bulk-invoice-preflight.helper';
import {
  assertHouseholdCovered,
  listHouseholdsForScope,
} from './finance-household-scope.helper';
import {
  assertPaymentDateNotFuture,
  normalizePaymentDateForWrite,
} from './payment-date-guard';
import {
  procurementOrganizationWhere,
  resolveProcurementCreateOrganization,
} from './procurement-organization-scope.helper';
import { reserveStripeRefundOperation } from './stripe-refund-reservation.helper';
import { publishedFeeVersions } from './fee-policy-version.spec-helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const PAYMENT = '30000000-0000-4000-8000-000000000003';
const PLAN = '40000000-0000-4000-8000-000000000004';
const ORG_A = '50000000-0000-4000-8000-000000000005';
const ORG_B = '60000000-0000-4000-8000-000000000006';

const tenantWide = { tenantWide: true, organizationIds: [] };
const schoolA = { tenantWide: false, organizationIds: [ORG_A] };

describe('R124 finance helper defensive branches A', () => {
  describe('household organization scope', () => {
    it('requires an explicit nonempty scope', async () => {
      await expect(
        listHouseholdsForScope({} as never, TENANT, undefined, 10, null),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(() => procurementOrganizationWhere()).toThrow(ForbiddenException);
    });

    it('renders tenant-wide and inclusive-cursor pages without losing totals', async () => {
      const tenantPrisma = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ id: 'household-1' }])
          .mockResolvedValueOnce([{ total: 1n }]),
      };
      await expect(
        listHouseholdsForScope(
          tenantPrisma as never,
          TENANT,
          tenantWide,
          10,
          null,
        ),
      ).resolves.toMatchObject({ total: 1 });

      const cursorPrisma = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ total: 0n }]),
      };
      await expect(
        listHouseholdsForScope(cursorPrisma as never, TENANT, schoolA, 10, {
          id: 'household-cursor',
          inclusive: true,
        }),
      ).resolves.toEqual({ rows: [], total: 0 });
      const sql = (
        cursorPrisma.$queryRaw.mock.calls[0][0] as Prisma.Sql
      ).strings.join(' ');
      expect(sql).toContain('<=');
    });

    it('distinguishes a missing household from tenant-wide authorization', async () => {
      const missing = { $queryRaw: jest.fn().mockResolvedValue([]) };
      await expect(
        assertHouseholdCovered(
          missing as never,
          TENANT,
          'household-1',
          tenantWide,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      const present = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'household-1' }]),
      };
      await expect(
        assertHouseholdCovered(
          present as never,
          TENANT,
          'household-1',
          tenantWide,
        ),
      ).resolves.toBeUndefined();
      expect(present.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('payment date normalization', () => {
    it('preserves optional Prisma date inputs as absent', async () => {
      await expect(
        assertPaymentDateNotFuture({} as never, TENANT, null as never),
      ).resolves.toBeUndefined();
      expect(
        normalizePaymentDateForWrite({ set: null } as never),
      ).toBeUndefined();
    });

    it('rejects invalid Date objects and impossible calendar dates', () => {
      expect(() => normalizePaymentDateForWrite(new Date('invalid'))).toThrow(
        'payment_date must be a valid ISO date',
      );
      expect(() => normalizePaymentDateForWrite('2026-02-30')).toThrow(
        'payment_date must be a valid calendar date',
      );
    });
  });

  describe('Stripe refund reservation validation', () => {
    const args = {
      tenantId: TENANT,
      paymentId: PAYMENT,
      paymentIntentId: 'pi_r124',
      operationId: 'operation-r124',
      requestedAmount: '10.00',
      currency: 'USD',
    };

    function refundPrisma(overrides: {
      locked?: unknown[];
      payment?: Record<string, unknown> | null;
      prior?: unknown;
      rows?: unknown[];
    }) {
      const tx = {
        $queryRaw: jest.fn().mockImplementation((query) => {
          const text = query.strings.join(' ');
          if (text.includes('locked_payment AS MATERIALIZED')) {
            return overrides.locked?.length === 0 ? [] : [{ payments: 1n }];
          }
          return [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ];
        }),
        payments: {
          findFirst: jest.fn().mockResolvedValue(
            overrides.payment === undefined
              ? {
                  amount: '100.00',
                  payment_reference: 'pi_r124',
                  metadata: null,
                }
              : overrides.payment,
          ),
        },
        idempotency_keys: {
          findUnique: jest.fn().mockResolvedValue(overrides.prior ?? null),
          findMany: jest.fn().mockResolvedValue(overrides.rows ?? []),
          create: jest.fn().mockResolvedValue({}),
        },
      };
      return {
        tx,
        prisma: {
          $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
            work(tx),
          ),
        },
      };
    }

    it('requires the locked payment and its unchanged provider identity', async () => {
      await expect(
        reserveStripeRefundOperation(
          refundPrisma({ locked: [] }).prisma as never,
          args,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        reserveStripeRefundOperation(
          refundPrisma({
            payment: {
              amount: '100.00',
              payment_reference: 'pi_other',
              metadata: null,
            },
          }).prisma as never,
          args,
        ),
      ).rejects.toThrow('Stripe refund payment changed');
    });

    it('rejects malformed replay markers and excessive durable history', async () => {
      await expect(
        reserveStripeRefundOperation(
          refundPrisma({ prior: { response: null } }).prisma as never,
          args,
        ),
      ).rejects.toThrow('Idempotency-Key was already used');

      await expect(
        reserveStripeRefundOperation(
          refundPrisma({ rows: Array.from({ length: 1001 }, () => ({})) })
            .prisma as never,
          args,
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('fails closed on malformed webhook refund metadata', async () => {
      const { prisma, tx } = refundPrisma({
        payment: {
          amount: '100.00',
          payment_reference: 'pi_r124',
          metadata: { refunded_amount: 'not-money' },
        },
      });
      await expect(
        reserveStripeRefundOperation(prisma as never, args),
      ).rejects.toThrow('Stripe financial history is not canonical');
      expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
    });
  });

  describe('bulk invoice preflight', () => {
    const dto = {
      studentIds: ['student-r124'],
      feeStructureIds: ['fee-r124'],
      academicYearId: 'year-r124',
    };

    function preflightPrisma(
      overrides: {
        year?: unknown;
        structures?: unknown[];
        students?: unknown[];
      } = {},
    ) {
      return {
        academic_years: {
          findFirst: jest
            .fn()
            .mockResolvedValue(
              overrides.year === undefined
                ? { id: 'year-r124' }
                : overrides.year,
            ),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-r124' }) },
        fee_structures: {
          findMany: jest.fn().mockResolvedValue(
            overrides.structures ?? [
              {
                id: 'fee-r124',
                name: 'Tuition',
                amount: '10.00',
                academic_year_id: 'year-r124',
                organization_id: ORG_A,
              },
            ],
          ),
        },
        students: {
          findMany: jest
            .fn()
            .mockResolvedValue(
              overrides.students ?? [
                { id: 'student-r124', organization_id: ORG_A },
              ],
            ),
        },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }),
        },
        // US-19.2: the run issues from ORG_A's published frozen version.
        ...publishedFeeVersions({
          tenantId: TENANT,
          organizationId: ORG_A,
          academicYearId: 'year-r124',
          frequency: 'annual',
          lines: [
            { feeStructureId: 'fee-r124', name: 'Tuition', amount: '10.00' },
          ],
        }),
      };
    }

    const callPreflight = (
      prisma: ReturnType<typeof preflightPrisma>,
      roleRows: Array<{ role: string; organization_id: string | null }> = [
        { role: 'admin', organization_id: ORG_A },
      ],
    ) =>
      resolveBulkInvoicePreflight({
        prisma: prisma as never,
        tenantId: TENANT,
        userId: 'user-r124',
        dto: dto as never,
        authorizedRoleRows: roleRows,
      });

    it('rejects empty selections before any database work', async () => {
      await expect(
        resolveBulkInvoicePreflight({
          prisma: {} as never,
          tenantId: TENANT,
          userId: 'user-r124',
          dto: { ...dto, studentIds: [] } as never,
          authorizedRoleRows: [{ role: 'admin', organization_id: ORG_A }],
        }),
      ).rejects.toThrow('selections must be non-empty');
    });

    it('requires the academic year and every selected student', async () => {
      await expect(
        callPreflight(preflightPrisma({ year: null })),
      ).rejects.toThrow('Academic year not found');
      await expect(
        callPreflight(preflightPrisma({ students: [] })),
      ).rejects.toThrow('One or more students were not found');
    });

    it('rejects an unauthorized fee and a cross-school fee assignment', async () => {
      const foreignStructure = [
        {
          id: 'fee-r124',
          name: 'Tuition',
          amount: '10.00',
          academic_year_id: 'year-r124',
          organization_id: ORG_B,
        },
      ];
      await expect(
        callPreflight(preflightPrisma({ structures: foreignStructure })),
      ).rejects.toThrow('outside your authorized school scope');
      await expect(
        callPreflight(preflightPrisma({ structures: foreignStructure }), [
          { role: 'admin', organization_id: null },
        ]),
      ).rejects.toThrow('cannot be applied to another school student');
    });
  });

  describe('paid checkout activation', () => {
    const item = {
      checkout_kind: 'plan_upgrade_v1',
      target_plan_id: PLAN,
      billing_cycle: 'monthly',
      quoted_amount_cents: 50000,
    };

    it('ignores untagged data and rejects malformed invoice/ambiguous identity', async () => {
      await expect(
        activatePaidPlanCheckoutInTransaction(
          {} as never,
          TENANT,
          '500.00',
          null,
        ),
      ).resolves.toBe(false);
      await expect(
        activatePaidPlanCheckoutInTransaction({} as never, TENANT, '500', [
          item,
        ]),
      ).rejects.toThrow('checkout amount is malformed');
      await expect(
        activatePaidPlanCheckoutInTransaction({} as never, TENANT, '500.00', [
          item,
          item,
        ]),
      ).rejects.toThrow('checkout identity is ambiguous');
    });

    it('requires one durable plan and one durable activation', async () => {
      const missingPlan = { $queryRaw: jest.fn().mockResolvedValue([]) };
      await expect(
        activatePaidPlanCheckoutInTransaction(
          missingPlan as never,
          TENANT,
          '500.00',
          [item],
        ),
      ).rejects.toThrow('target no longer exists');

      const lostActivation = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ id: PLAN }])
          .mockResolvedValueOnce([]),
      };
      await expect(
        activatePaidPlanCheckoutInTransaction(
          lostActivation as never,
          TENANT,
          '500.00',
          [item],
        ),
      ).rejects.toThrow('activation was not durable');
    });
  });

  describe('procurement organization selection', () => {
    it('requires scope and validates explicit school ownership', async () => {
      await expect(
        resolveProcurementCreateOrganization(
          {} as never,
          TENANT,
          undefined,
          undefined,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      const prisma = {
        organizations: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      await expect(
        resolveProcurementCreateOrganization(
          prisma as never,
          TENANT,
          ORG_A,
          schoolA,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('derives a sole scoped school and rejects an ambiguous scoped create', async () => {
      await expect(
        resolveProcurementCreateOrganization(
          {} as never,
          TENANT,
          undefined,
          schoolA,
        ),
      ).resolves.toBe(ORG_A);
      await expect(
        resolveProcurementCreateOrganization({} as never, TENANT, undefined, {
          tenantWide: false,
          organizationIds: [ORG_A, ORG_B],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
