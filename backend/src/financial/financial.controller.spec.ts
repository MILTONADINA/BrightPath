import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinancialController } from './financial.controller';
import { FinancialFeeStructuresController } from './financial-fee-structures.controller';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { MobileMoneyEntitlementGuard } from '../finance/mobile-money-entitlement.guard';
import { FinancialMpesaPromptAdmissionGuard } from './financial-mpesa-prompt-admission.guard';
import { LegacySettlementDelegationService } from '../finance/legacy-settlement-delegation.service';
import { GUARDS_METADATA } from '@nestjs/common/constants';

describe('FinancialController', () => {
  let controller: FinancialController;
  let feeStructures: FinancialFeeStructuresController;

  const mockFinancialService = {
    createInvoice: jest.fn(),
    findInvoices: jest.fn(),
    getInvoice: jest.fn(),
    updateInvoice: jest.fn(),
    createPayment: jest.fn(),
    // FR-028 R1 retires this path for POST /financial/payments.
    recordPayment: jest.fn(),
    getFeeStats: jest.fn(),
    getStudentBalance: jest.fn(),
  };

  // FR-028 R1: POST /financial/payments records a feature-18 manual settlement.
  const mockSettlements = {
    recordFinancialPayment: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialController, FinancialFeeStructuresController],
      providers: [
        {
          provide: FinancialService,
          useValue: mockFinancialService,
        },
        {
          provide: LegacySettlementDelegationService,
          useValue: mockSettlements,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FinancialMpesaPromptAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FinancialController>(FinancialController);
    feeStructures = module.get<FinancialFeeStructuresController>(
      FinancialFeeStructuresController,
    );
    // Fee-structure handlers were extracted to FinancialFeeStructuresController.
    // Bridge the parent references used by existing tests to the new controller.
    (controller as any).createFeeStructure = (...args: any[]) =>
      (feeStructures as any).createFeeStructure(...args);
    (controller as any).findAllFeeStructures = (...args: any[]) =>
      (feeStructures as any).findAllFeeStructures(...args);
    (controller as any).updateFeeStructure = (...args: any[]) =>
      (feeStructures as any).updateFeeStructure(...args);
    (controller as any).deleteFeeStructure = (...args: any[]) =>
      (feeStructures as any).deleteFeeStructure(...args);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const SCHOOL_SCOPE = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const PROMPT_ADMISSION = {
    tenantId: 't1',
    invoiceId: 'inv-1',
    decisionId: 'prompt-decision',
    context: {
      organizationId: 'school-1',
      accountRef: '174379',
      environment: 'SANDBOX' as const,
      country: 'KE',
      currency: 'KES',
    },
  };
  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope: SCHOOL_SCOPE,
    mpesaPromptAdmission: PROMPT_ADMISSION,
  };

  describe('createFeeStructure', () => {
    it('should delegate to service', async () => {
      mockFinancialService.createFeeStructure = jest
        .fn()
        .mockResolvedValue({ id: 'fs1' });
      const result = await controller.createFeeStructure(req, {
        name: 'Tuition',
        amount: 5000,
      } as any);
      // R42-01: the controller delegates with the JWT tenant_id, not the user sub.
      expect(mockFinancialService.createFeeStructure).toHaveBeenCalledWith(
        't1',
        expect.any(Object),
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({ id: 'fs1' });
    });

    it('should throw when user not found', async () => {
      const badReq: any = { user: { sub: undefined } };
      expect(() => controller.createFeeStructure(badReq, {} as any)).toThrow();
    });
  });

  describe('findAllFeeStructures', () => {
    it('should list fee structures', async () => {
      mockFinancialService.findAllFeeStructures = jest
        .fn()
        .mockResolvedValue([]);
      await controller.findAllFeeStructures(req);
      // R42-01: scoped by the JWT tenant_id, not the user sub.
      expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalledWith(
        't1',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('recordPayment', () => {
    it('records a manual settlement instead of writing the legacy payment row', async () => {
      mockSettlements.recordFinancialPayment.mockResolvedValue({
        id: 'settlement-1',
      });
      const body = {
        invoice_id: 'inv-1',
        amount: 500,
        payment_method: 'mpesa',
      } as any;
      const result = await controller.recordPayment(req, body);
      // FR-028 R1: the handler hands the server-derived caller and the body to
      // the ledger delegation; it never reaches the legacy payment writer.
      expect(mockSettlements.recordFinancialPayment).toHaveBeenCalledWith(
        { user: { sub: 'u1', tenant_id: 't1' } },
        body,
      );
      expect(mockFinancialService.recordPayment).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'settlement-1' });
    });
  });

  describe('initiateMpesaPayment', () => {
    it('refuses a missing server-side admission before reaching the service', () => {
      mockFinancialService.initiateMpesaPayment = jest.fn();
      expect(() =>
        controller.initiateMpesaPayment(
          { ...req, mpesaPromptAdmission: undefined },
          { invoice_id: 'inv-1', phone_number: '254712345678', amount: 100 },
        ),
      ).toThrow('This exact provider operation is not admitted');
      expect(mockFinancialService.initiateMpesaPayment).not.toHaveBeenCalled();
    });

    it('gates the legacy M-Pesa initiation route', () => {
      const guards =
        (Reflect.getMetadata(
          GUARDS_METADATA,
          FinancialController.prototype.initiateMpesaPayment,
        ) as Array<{ name?: string }> | undefined) ?? [];
      expect(guards.map((guard) => guard.name)).toContain(
        'MobileMoneyEntitlementGuard',
      );
    });

    it('should initiate M-Pesa STK push', async () => {
      mockFinancialService.initiateMpesaPayment = jest
        .fn()
        .mockResolvedValue({ checkoutRequestId: 'cr1' });
      await controller.initiateMpesaPayment(req, {
        invoice_id: 'inv-1',
        phone_number: '+254700000000',
        amount: 1000,
      } as any);
      expect(mockFinancialService.initiateMpesaPayment).toHaveBeenCalled();
    });

    it('passes only route-authorized roles to the family ownership check', async () => {
      mockFinancialService.initiateMpesaPayment = jest.fn();
      const mixedRoleParent = {
        user: { sub: 'parent-1', tenant_id: 't1' },
        userRoles: ['parent', 'nurse'],
        authorizedRoles: ['parent'],
        mpesaPromptAdmission: PROMPT_ADMISSION,
      } as any;

      await controller.initiateMpesaPayment(mixedRoleParent, {
        invoice_id: 'inv-1',
        phone_number: '+254700000000',
        amount: 1000,
      });

      expect(mockFinancialService.initiateMpesaPayment).toHaveBeenCalledWith(
        't1',
        'parent-1',
        expect.any(Object),
        ['parent'],
        PROMPT_ADMISSION,
      );
    });

    it('retains bursar scope when bursar actually authorized the route', async () => {
      mockFinancialService.initiateMpesaPayment = jest.fn();
      const bursar = {
        user: { sub: 'bursar-1', tenant_id: 't1' },
        userRoles: ['parent', 'bursar'],
        authorizedRoles: ['parent', 'bursar'],
        mpesaPromptAdmission: PROMPT_ADMISSION,
      } as any;

      await controller.initiateMpesaPayment(bursar, {
        invoice_id: 'inv-1',
        phone_number: '+254700000000',
        amount: 1000,
      });

      expect(mockFinancialService.initiateMpesaPayment).toHaveBeenCalledWith(
        't1',
        'bursar-1',
        expect.any(Object),
        ['parent', 'bursar'],
        PROMPT_ADMISSION,
      );
    });
  });

  describe('checkMpesaStatus', () => {
    it('should check M-Pesa status', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'completed' });
      await controller.checkMpesaStatus(req, 'cr1');
      // No userRoles on this req → resolveParentScope returns the sub (non-staff
      // default), so the family-scope arg is forwarded to the service.
      expect(mockFinancialService.checkMpesaStatus).toHaveBeenCalledWith(
        't1',
        'cr1',
        'u1',
        SCHOOL_SCOPE,
      );
    });

    it('forwards undefined family-scope for a STAFF (bursar) caller', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'completed' });
      const staffReq = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['bursar'],
      } as any;
      await controller.checkMpesaStatus(staffReq, 'cr1');
      expect(mockFinancialService.checkMpesaStatus).toHaveBeenCalledWith(
        't1',
        'cr1',
        undefined,
        undefined,
      );
    });

    it('forwards the sub as family-scope for a PARENT caller', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'completed' });
      const parentReq = {
        user: { sub: 'parent-1', tenant_id: 't1' },
        userRoles: ['parent'],
      } as any;
      await controller.checkMpesaStatus(parentReq, 'cr1');
      expect(mockFinancialService.checkMpesaStatus).toHaveBeenCalledWith(
        't1',
        'cr1',
        'parent-1',
        undefined,
      );
    });
  });

  describe('getFeeStats', () => {
    it('should return fee statistics', async () => {
      mockFinancialService.getFeeStats.mockResolvedValue({ total: 100000 });
      const result = await controller.getFeeStats(req);
      expect(result).toEqual({ total: 100000 });
    });
  });

  describe('findAllPayments', () => {
    it('should list payments', async () => {
      mockFinancialService.findAllPayments = jest.fn().mockResolvedValue([]);
      await controller.findAllPayments(req);
      expect(mockFinancialService.findAllPayments).toHaveBeenCalled();
    });
  });

  describe('findAllFeeStructures', () => {
    it('should call service', () => {
      mockFinancialService.findAllFeeStructures = jest
        .fn()
        .mockResolvedValue([]);
      controller.findAllFeeStructures({
        user: { sub: 'u1', tenant_id: 't1' },
      });
      expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalled();
    });
  });
  describe('updateFeeStructure', () => {
    it('forwards the CALLER tenant, never one from the request body', () => {
      mockFinancialService.updateFeeStructure = jest.fn().mockResolvedValue({});
      controller.updateFeeStructure(
        {
          user: { sub: 'u1', tenant_id: 't1' },
          organizationScope: SCHOOL_SCOPE,
        } as any,
        'fs1',
        { tenant_id: 'other-tenant', name: 'Term 2' } as any,
      );
      // Prisma bypasses RLS, so the tenant this argument carries is the only
      // isolation on the update. It must come from the JWT, not the payload.
      expect(mockFinancialService.updateFeeStructure).toHaveBeenCalledWith(
        't1',
        'fs1',
        expect.objectContaining({ name: 'Term 2' }),
        SCHOOL_SCOPE,
      );
    });

    it('rejects with 403 rather than using a wildcard or empty tenant when the JWT has none', () => {
      mockFinancialService.updateFeeStructure = jest.fn().mockResolvedValue({});
      expect(() =>
        controller.updateFeeStructure({ user: { sub: 'u1' } }, 'fs1', {}),
      ).toThrow(ForbiddenException);
      expect(mockFinancialService.updateFeeStructure).not.toHaveBeenCalled();
    });
  });
  describe('deleteFeeStructure', () => {
    it('forwards the caller tenant and the path id', () => {
      mockFinancialService.deleteFeeStructure = jest.fn().mockResolvedValue({});
      controller.deleteFeeStructure(
        {
          user: { sub: 'u1', tenant_id: 't1' },
          organizationScope: SCHOOL_SCOPE,
        } as any,
        'fs1',
      );
      expect(mockFinancialService.deleteFeeStructure).toHaveBeenCalledWith(
        't1',
        'fs1',
        SCHOOL_SCOPE,
      );
    });
  });
  describe('getReceipt', () => {
    it('clamps a PARENT caller to their own children (R55-01)', () => {
      mockFinancialService.getReceipt = jest.fn().mockResolvedValue({});
      controller.getReceipt(
        {
          user: { sub: 'u1', tenant_id: 't1' },
          userRoles: ['parent'],
          organizationScope: SCHOOL_SCOPE,
        } as any,
        'p1',
      );
      // :id is a PAYMENT id, so without the parent scope any parent could read
      // another family's receipt by enumerating ids.
      expect(mockFinancialService.getReceipt).toHaveBeenCalledWith(
        't1',
        'p1',
        'u1',
        SCHOOL_SCOPE,
      );
    });

    it('staff caller passes undefined parent scope (sees all)', () => {
      mockFinancialService.getReceipt = jest.fn().mockResolvedValue({});
      controller.getReceipt(
        {
          user: { sub: 'u1', tenant_id: 't1' },
          userRoles: ['bursar'],
          organizationScope: SCHOOL_SCOPE,
        } as any,
        'p1',
      );
      expect(mockFinancialService.getReceipt).toHaveBeenCalledWith(
        't1',
        'p1',
        undefined,
        SCHOOL_SCOPE,
      );
    });

    it('parent caller is scoped to their own sub (R55-01 IDOR fix)', () => {
      mockFinancialService.getReceipt = jest.fn().mockResolvedValue({});
      controller.getReceipt(
        {
          user: { sub: 'parent-1', tenant_id: 't1' },
          userRoles: ['parent'],
        } as any,
        'p1',
      );
      expect(mockFinancialService.getReceipt).toHaveBeenCalledWith(
        't1',
        'p1',
        'parent-1',
        undefined,
      );
    });
  });

  // =========================================================================
  // Branch coverage — createFeeStructure req.user?.sub check
  // =========================================================================
  describe('branch coverage — createFeeStructure without sub', () => {
    it('should throw NotFoundException when user.sub is undefined', () => {
      const reqNoSub = { user: {} } as any;
      expect(() =>
        controller.createFeeStructure(reqNoSub, {
          name: 'Fee',
          amount: 100,
        } as any),
      ).toThrow('User not found');
    });

    it('should throw when user is undefined', () => {
      const reqNoUser = {} as any;
      expect(() =>
        controller.createFeeStructure(reqNoUser, {
          name: 'Fee',
          amount: 100,
        } as any),
      ).toThrow();
    });
  });

  // =========================================================================
  // Branch coverage — findAllFeeStructures req.user?.sub check
  // =========================================================================
  describe('branch coverage — findAllFeeStructures without sub', () => {
    it('should throw NotFoundException when user.sub is undefined', () => {
      const reqNoSub = { user: {} } as any;
      expect(() => controller.findAllFeeStructures(reqNoSub)).toThrow(
        'User not found',
      );
    });
  });

  // =========================================================================
  // Branch coverage — recordPayment
  // =========================================================================
  describe('branch coverage — recordPayment', () => {
    it('passes the JWT caller and the body to the settlement delegation', async () => {
      mockSettlements.recordFinancialPayment.mockResolvedValue({
        id: 'settlement-1',
      });
      const body = {
        invoice_id: 'inv1',
        amount: 100,
        payment_method: 'cash',
      } as any;
      await controller.recordPayment(req, body);
      expect(mockSettlements.recordFinancialPayment).toHaveBeenCalledWith(
        { user: { sub: 'u1', tenant_id: 't1' } },
        body,
      );
      expect(mockFinancialService.recordPayment).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — findAllPayments
  // =========================================================================
  describe('branch coverage — findAllPayments', () => {
    it('should call service with JWT tenant and empty filters', async () => {
      mockFinancialService.findAllPayments = jest.fn().mockResolvedValue([]);
      await controller.findAllPayments(req);
      expect(mockFinancialService.findAllPayments).toHaveBeenCalledWith(
        't1',
        {},
        SCHOOL_SCOPE,
      );
    });
  });

  // =========================================================================
  // Branch coverage — getFeeStats
  // =========================================================================
  describe('branch coverage — getFeeStats', () => {
    it('should call service with the JWT tenant', async () => {
      mockFinancialService.getFeeStats = jest
        .fn()
        .mockResolvedValue({ total: 1000 });
      await controller.getFeeStats(req);
      expect(mockFinancialService.getFeeStats).toHaveBeenCalledWith(
        't1',
        SCHOOL_SCOPE,
      );
    });
  });

  // =========================================================================
  // Branch coverage — initiateMpesaPayment
  // =========================================================================
  describe('branch coverage — initiateMpesaPayment', () => {
    it('should call service', async () => {
      mockFinancialService.initiateMpesaPayment = jest
        .fn()
        .mockResolvedValue({ requestId: 'mpesa-1' });
      await controller.initiateMpesaPayment(req, {
        invoice_id: 'inv1',
        phone_number: '+254712345678',
        amount: 100,
      } as any);
      expect(mockFinancialService.initiateMpesaPayment).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.any(Object),
        expect.any(Array),
        PROMPT_ADMISSION,
      );
    });
  });

  // =========================================================================
  // Branch coverage — checkMpesaStatus tenant_id ?? sub
  // =========================================================================
  describe('branch coverage — checkMpesaStatus tenant scoping', () => {
    it('should use tenant_id when present', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'success' });
      await controller.checkMpesaStatus(req, 'checkout-1');
      expect(mockFinancialService.checkMpesaStatus).toHaveBeenCalledWith(
        't1',
        'checkout-1',
        'u1',
        SCHOOL_SCOPE,
      );
    });

    it('rejects with 403 (never falls back to the user id) when tenant_id is undefined', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'pending' });
      const reqNoTenant = { user: { sub: 'u1' } } as any;
      await expect(async () =>
        controller.checkMpesaStatus(reqNoTenant, 'checkout-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockFinancialService.checkMpesaStatus).not.toHaveBeenCalled();
    });

    it('rejects with 403 when tenant_id is an empty string', async () => {
      mockFinancialService.checkMpesaStatus = jest
        .fn()
        .mockResolvedValue({ status: 'pending' });
      const reqEmptyTenant = { user: { sub: 'u1', tenant_id: '' } } as any;
      await expect(async () =>
        controller.checkMpesaStatus(reqEmptyTenant, 'checkout-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockFinancialService.checkMpesaStatus).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of [
      ...Object.values(mockFinancialService),
      ...Object.values(mockSettlements),
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  it('createFeeStructure — user absent', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.createFeeStructure({} as any, {} as any),
      NotFoundException,
    );
  });

  it('findAllFeeStructures — user absent', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.findAllFeeStructures({} as any),
      NotFoundException,
    );
  });

  it('updateFeeStructure — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateFeeStructure(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        'param1',
        {} as any,
      ),
    );
  });

  it('deleteFeeStructure — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deleteFeeStructure(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        'param1',
      ),
    );
  });

  it('getFeeStats — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getFeeStats({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('recordPayment — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(
      () =>
        controller.recordPayment(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      UnauthorizedException,
    );
  });

  it('findAllPayments — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAllPayments(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
      ),
    );
  });

  it('getReceipt — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getReceipt(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        'param1',
      ),
    );
  });

  it('initiateMpesaPayment — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.initiateMpesaPayment(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        {} as any,
      ),
    );
  });

  it('checkMpesaStatus — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.checkMpesaStatus(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        'param1',
      ),
    );
  });

  // ========== NULL INPUT BRANCH COVERAGE ==========

  it('createFeeStructure null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.createFeeStructure({} as any, {} as any),
      NotFoundException,
    );
  });
  it('createFeeStructure user empty', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.createFeeStructure({ user: {} } as any, {} as any),
      NotFoundException,
    );
  });
  it('findAllFeeStructures null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.findAllFeeStructures({} as any),
      NotFoundException,
    );
  });
  it('findAllFeeStructures user empty', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.findAllFeeStructures({ user: {} } as any),
      NotFoundException,
    );
  });
  it('updateFeeStructure null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.updateFeeStructure({} as any, 'id1', {} as any),
      TypeError,
    );
  });
  it('updateFeeStructure user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateFeeStructure({ user: {} } as any, 'id1', {} as any),
    );
  });
  it('deleteFeeStructure null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.deleteFeeStructure({} as any, 'id1'),
      TypeError,
    );
  });
  it('deleteFeeStructure user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deleteFeeStructure({ user: {} } as any, 'id1'),
    );
  });
  it('getFeeStats null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.getFeeStats({} as any),
      TypeError,
    );
  });
  it('getFeeStats user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getFeeStats({ user: {} } as any),
    );
  });
  it('findAllPayments null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.findAllPayments({} as any),
      TypeError,
    );
  });
  it('findAllPayments user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAllPayments({ user: {} } as any),
    );
  });
  it('recordPayment null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.recordPayment({} as any, {} as any),
      UnauthorizedException,
    );
  });
  it('recordPayment user empty', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.recordPayment({ user: {} } as any, {} as any),
      UnauthorizedException,
    );
  });
  it('initiateMpesaPayment null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.initiateMpesaPayment({} as any, {} as any),
      TypeError,
    );
  });
  it('initiateMpesaPayment user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.initiateMpesaPayment({ user: {} } as any, {} as any),
    );
  });
  it('checkMpesaStatus null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.checkMpesaStatus({} as any, 'id1'),
      TypeError,
    );
  });
  it('checkMpesaStatus user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.checkMpesaStatus({ user: {} } as any, 'id1'),
    );
  });
  it('getReceipt null req', async () => {
    await expectRefusedWithoutServiceCall(
      () => controller.getReceipt({} as any, 'id1'),
      TypeError,
    );
  });
  it('getReceipt user empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getReceipt({ user: {} } as any, 'id1'),
    );
  });
});
