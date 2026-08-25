import { Test, TestingModule } from '@nestjs/testing';
import {
  ValidationPipe,
  ArgumentMetadata,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  FinancialInvoicesController,
  CreateInvoiceDto,
  UpdateInvoiceDto,
} from './financial-invoices.controller';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('FinancialInvoicesController', () => {
  let controller: FinancialInvoicesController;
  let financial: Record<string, jest.Mock>;

  const SCHOOL_SCOPE = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const req = (overrides: Record<string, unknown> = {}) =>
    ({
      user: { sub: 'user-1', tenant_id: 'tenant-1', ...overrides },
      userRoles: ['admin'],
      organizationScope: SCHOOL_SCOPE,
    }) as any;

  beforeEach(async () => {
    financial = {
      createInvoice: jest.fn(),
      findAllInvoices: jest.fn(),
      findOneInvoice: jest.fn(),
      updateInvoice: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialInvoicesController],
      providers: [{ provide: FinancialService, useValue: financial }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(FinancialInvoicesController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('createInvoice', () => {
    it('passes JWT tenant + caller and body', () => {
      financial.createInvoice.mockReturnValue({ id: 'inv-1' });
      const body = { student_id: 'stu-1', amount: 5000 } as any;
      const result = controller.createInvoice(req(), body);
      expect(financial.createInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        body,
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({ id: 'inv-1' });
    });

    it('forwards even with optional fields populated', () => {
      const body = {
        student_id: 'stu-1',
        amount: 5000,
        due_date: '2026-05-01',
        description: 'Term 2',
        fee_structure_id: 'fs-1',
      } as any;
      controller.createInvoice(req(), body);
      expect(financial.createInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        body,
        SCHOOL_SCOPE,
      );
    });
  });

  // R63: the student role must be granted on the two READ routes so a
  // logged-in student's "Pay fees" flow (Flutter) no longer 403s on its own
  // fees. The service family-scopes a non-staff caller to their OWN records.
  describe('student-role read access (R63)', () => {
    const reflector = new Reflector();

    it("GET /financial/invoices grants 'student'", () => {
      const roles = reflector.get<string[]>(
        ROLES_KEY,
        FinancialInvoicesController.prototype.findAllInvoices,
      );
      expect(roles).toContain('student');
      // existing roles preserved
      expect(roles).toEqual(
        expect.arrayContaining(['admin', 'bursar', 'principal', 'parent']),
      );
    });

    it("GET /financial/invoices/:id grants 'student'", () => {
      const roles = reflector.get<string[]>(
        ROLES_KEY,
        FinancialInvoicesController.prototype.findOneInvoice,
      );
      expect(roles).toContain('student');
    });

    it("createInvoice + updateInvoice still EXCLUDE 'student' (write stays staff-only)", () => {
      const createRoles = reflector.get<string[]>(
        ROLES_KEY,
        FinancialInvoicesController.prototype.createInvoice,
      );
      const updateRoles = reflector.get<string[]>(
        ROLES_KEY,
        FinancialInvoicesController.prototype.updateInvoice,
      );
      expect(createRoles).not.toContain('student');
      expect(createRoles).not.toContain('parent');
      expect(updateRoles).not.toContain('student');
      expect(updateRoles).not.toContain('parent');
    });

    it('student: list call forwards the caller sub as parentScopeUserId', () => {
      financial.findAllInvoices.mockReturnValue([]);
      const studentReq = {
        user: { sub: 'stu-1', tenant_id: 'tenant-1' },
        userRoles: ['student'],
        organizationScope: SCHOOL_SCOPE,
      } as any;
      controller.findAllInvoices(studentReq);
      expect(financial.findAllInvoices).toHaveBeenCalledWith(
        'tenant-1',
        { studentId: undefined, status: undefined },
        'stu-1',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('findAllInvoices', () => {
    it('staff: passes filters with no parent scope', () => {
      financial.findAllInvoices.mockReturnValue([]);
      controller.findAllInvoices(req(), 'stu-1', 'unpaid');
      expect(financial.findAllInvoices).toHaveBeenCalledWith(
        'tenant-1',
        { studentId: 'stu-1', status: 'unpaid' },
        undefined,
        SCHOOL_SCOPE,
      );
    });

    it('staff: passes undefined filters when not provided', () => {
      controller.findAllInvoices(req());
      expect(financial.findAllInvoices).toHaveBeenCalledWith(
        'tenant-1',
        { studentId: undefined, status: undefined },
        undefined,
        SCHOOL_SCOPE,
      );
    });

    it('parent: scopes to the caller (passes parentScopeUserId)', () => {
      financial.findAllInvoices.mockReturnValue([]);
      const parentReq = {
        user: { sub: 'parent-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
        organizationScope: SCHOOL_SCOPE,
      } as any;
      controller.findAllInvoices(parentReq);
      expect(financial.findAllInvoices).toHaveBeenCalledWith(
        'tenant-1',
        { studentId: undefined, status: undefined },
        'parent-1',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('findOneInvoice', () => {
    it('staff: passes user and id with no parent scope', () => {
      financial.findOneInvoice.mockReturnValue({ id: 'inv-1' });
      const result = controller.findOneInvoice(req(), 'inv-1');
      expect(financial.findOneInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
        undefined,
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({ id: 'inv-1' });
    });

    // R49-01: a parent must be scoped to their own children on the single
    // fetch too (the service returns null for a non-child invoice).
    it('parent: scopes to the caller (passes parentScopeUserId)', () => {
      financial.findOneInvoice.mockReturnValue({ id: 'inv-1' });
      const parentReq = {
        user: { sub: 'parent-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
        organizationScope: SCHOOL_SCOPE,
      } as any;
      controller.findOneInvoice(parentReq, 'inv-1');
      expect(financial.findOneInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
        'parent-1',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('updateInvoice', () => {
    it('passes user, id, and body', () => {
      financial.updateInvoice.mockReturnValue({ id: 'inv-1', status: 'paid' });
      // R18-03: the paid amount field is `amount_paid` (the real invoices
      // column), not the non-existent `paid_amount`.
      const body = { status: 'paid', amount_paid: 5000 } as any;
      const result = controller.updateInvoice(req(), 'inv-1', body);
      expect(financial.updateInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
        body,
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({ id: 'inv-1', status: 'paid' });
    });
  });

  // A malformed (non-uuid) :id must be rejected at the pipe with a clean 400
  // BEFORE it reaches Prisma (invoices.id is a Postgres uuid column, so a bad
  // value would otherwise throw P2023 → unhandled 500). Assert ParseUUIDPipe is
  // bound to the :id param of BOTH the student-reachable GET-by-id and the
  // bursar/admin PATCH.
  describe(':id ParseUUIDPipe binding (400 not 500 on malformed id)', () => {
    const uuidPipeBoundTo = (method: string): boolean => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        FinancialInvoicesController,
        method,
      ) as Record<string, { pipes?: unknown[] }>;
      return Object.values(args ?? {}).some((meta) =>
        (meta.pipes ?? []).some(
          (p) => p === ParseUUIDPipe || p instanceof ParseUUIDPipe,
        ),
      );
    };

    it('binds ParseUUIDPipe on GET /financial/invoices/:id', () => {
      expect(uuidPipeBoundTo('findOneInvoice')).toBe(true);
    });

    it('binds ParseUUIDPipe on PATCH /financial/invoices/:id', () => {
      expect(uuidPipeBoundTo('updateInvoice')).toBe(true);
    });

    it('ParseUUIDPipe rejects a malformed id with 400 (never reaches the service)', async () => {
      const pipe = new ParseUUIDPipe();
      await expect(
        pipe.transform('abc', { type: 'param', data: 'id' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(financial.findOneInvoice).not.toHaveBeenCalled();
    });
  });

  it('propagates service errors', async () => {
    financial.findOneInvoice.mockRejectedValue(new Error('not found'));
    await expect(controller.findOneInvoice(req(), 'inv-1')).rejects.toThrow(
      'not found',
    );
  });

  // R6-33: the inline UpdateInvoiceDto status must be constrained to the
  // canonical INVOICE_STATUSES — a free-text status would silently drop the
  // invoice out of every outstanding/reconciliation query.
  describe('UpdateInvoiceDto status validation', () => {
    it('accepts an operator-managed canonical status', async () => {
      const errors = await validate(
        plainToInstance(UpdateInvoiceDto, { status: 'overdue' }),
      );
      expect(errors).toHaveLength(0);
    });

    it.each(['paid', 'partial', 'refunded'])(
      'rejects client-authored payment-derived/terminal status %s',
      async (status) => {
        const errors = await validate(
          plainToInstance(UpdateInvoiceDto, { status }),
        );
        expect(errors[0]?.constraints).toHaveProperty('isIn');
      },
    );

    it('rejects a non-canonical free-text status', async () => {
      const errors = await validate(
        plainToInstance(UpdateInvoiceDto, { status: 'totally_made_up' }),
      );
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isIn');
    });

    it('allows an omitted status (optional)', async () => {
      const errors = await validate(
        plainToInstance(UpdateInvoiceDto, { notes: 'just a note' }),
      );
      expect(errors).toHaveLength(0);
    });

    // R18-03: the paid amount field is `amount_paid` (the real invoices
    // column). plainToInstance with excessProperties stripping would drop
    // `paid_amount` (the old, non-existent column) — assert the new field is
    // the one that survives onto the DTO instance.
    it('accepts amount_paid (the real invoices column)', async () => {
      // R122: money crosses JSON as an exact decimal STRING (@IsExactMoney), so
      // a transport parse can never round it through IEEE-754 before it reaches
      // the @db.Decimal column.
      const dto = plainToInstance(UpdateInvoiceDto, { amount_paid: '5000.00' });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.amount_paid).toBe('5000.00');
      expect(dto).not.toHaveProperty('paid_amount');
    });

    it('rejects a numeric amount_paid (money is a decimal string)', async () => {
      const errors = await validate(
        plainToInstance(UpdateInvoiceDto, { amount_paid: 5000 }),
      );
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isExactMoney');
    });

    it('rejects a negative amount_paid', async () => {
      const errors = await validate(
        plainToInstance(UpdateInvoiceDto, { amount_paid: '-1' }),
      );
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isExactMoney');
    });
  });

  // R21-02: POST /financial/invoices DTO <-> service contract over the REAL
  // HTTP path. The previous service read `data.items` (never in the DTO -> always
  // [] -> total_amount 0) and wrote a client `academic_year_id`/`term_id` (both
  // stripped by the global whitelist pipe -> undefined -> NOT-NULL FK 500). These
  // tests reproduce the body the service ACTUALLY receives after the pipe.
  describe('CreateInvoiceDto over the whitelist ValidationPipe', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta: ArgumentMetadata = {
      type: 'body',
      metatype: CreateInvoiceDto,
      data: '',
    };

    it('keeps the scalar amount + student_id but STRIPS any client items/academic_year_id/term_id', async () => {
      const body = (await pipe.transform(
        {
          student_id: '11111111-2222-4333-8444-555555555555',
          amount: '5000.00',
          due_date: '2026-06-01',
          description: 'Term 2',
          fee_structure_id: '22222222-3333-4444-8555-666666666666',
        },
        meta,
      )) as Record<string, unknown>;

      // The monetary input the service must consume survives.
      expect(body.amount).toBe('5000.00');
      expect(body.student_id).toBe('11111111-2222-4333-8444-555555555555');
      // The old service read these — none can ever arrive (proves the bug class).
      expect(body).not.toHaveProperty('items');
      expect(body).not.toHaveProperty('academic_year_id');
      expect(body).not.toHaveProperty('term_id');
    });

    it('rejects an undeclared field (forbidNonWhitelisted is active)', async () => {
      await expect(
        pipe.transform(
          {
            student_id: '11111111-2222-4333-8444-555555555555',
            amount: '5000.00',
            academic_year_id: '33333333-4444-4555-8666-777777777777', // undeclared
          },
          meta,
        ),
      ).rejects.toThrow();
    });

    it('rejects a missing amount (the required monetary input)', async () => {
      await expect(
        pipe.transform(
          { student_id: '11111111-2222-4333-8444-555555555555' },
          meta,
        ),
      ).rejects.toThrow();
    });

    it('forwards the whitelisted body verbatim to the service', async () => {
      const validated = (await pipe.transform(
        {
          student_id: '11111111-2222-4333-8444-555555555555',
          amount: '5000.00',
        },
        meta,
      )) as Record<string, unknown>;
      financial.createInvoice.mockReturnValue({ id: 'inv-dto' });

      controller.createInvoice(req(), validated as any);

      expect(financial.createInvoice).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        validated,
        SCHOOL_SCOPE,
      );
    });
  });
});
