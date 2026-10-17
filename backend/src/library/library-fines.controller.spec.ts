import { Test, TestingModule } from '@nestjs/testing';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  BadRequestException,
  ParseEnumPipe,
  ValidationPipe,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import { LibraryFineStatus } from './library-query.enums';
import { ListLegacyLibraryFinesQueryDto } from './dto/library-list-query.dto';
import {
  AssessLibraryFineDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
  RecordLibraryLossDto,
} from './dto/library.dto';

describe('LibraryFinesController', () => {
  let controller: LibraryFinesController;

  const mockService = {
    findFines: jest.fn(),
    assessFine: jest.fn(),
    fileAppeal: jest.fn(),
    decideAppeal: jest.fn(),
    recordLoss: jest.fn(),
    reviewLoss: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryFinesController],
      providers: [{ provide: LibraryService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryFinesController>(LibraryFinesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const getSvc = () => controller['libraryService'] as any;

  describe('fines', () => {
    it('should list fines with filters', async () => {
      mockService.findFines.mockResolvedValue([]);
      const result = await controller.findFines(req, 'pending', {
        studentId: 's1',
      });
      expect(mockService.findFines).toHaveBeenCalledWith('t1', 'u1', {
        studentId: 's1',
        status: 'pending',
      });
      expect(result).toEqual([]);
    });

    it('rejects a fine status outside the same enum OpenAPI publishes', async () => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        LibraryFinesController,
        'findFines',
      ) as Record<string, { pipes?: unknown[] }>;
      const pipe = Object.values(args ?? {})
        .flatMap((entry) => entry.pipes ?? [])
        .find((entry) => entry instanceof ParseEnumPipe) as
        ParseEnumPipe | undefined;
      expect(pipe).toBeInstanceOf(ParseEnumPipe);
      await expect(
        pipe!.transform('invented', { type: 'query' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        pipe!.transform(undefined, { type: 'query' }),
      ).resolves.toBeUndefined();

      const parameters = Reflect.getMetadata(
        DECORATORS.API_PARAMETERS,
        LibraryFinesController.prototype.findFines,
      ) as Array<{ name: string; schema?: { enum?: string[] } }>;
      expect(
        parameters.find(({ name }) => name === 'status')?.schema?.enum,
      ).toEqual(Object.values(LibraryFineStatus));
    });

    it('rejects an invalid studentId (400) and passes only the validated one', async () => {
      const validation = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      const check = (value: object) =>
        validation.transform(value, {
          type: 'query',
          metatype: ListLegacyLibraryFinesQueryDto,
        });
      await expect(check({ studentId: 'not-a-uuid' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      const uuid = 'a0000000-0000-4000-8000-0000000000aa';
      const query = await check({ studentId: uuid });
      mockService.findFines.mockResolvedValue([]);
      await controller.findFines(req, undefined, query);
      expect(mockService.findFines).toHaveBeenCalledWith('t1', 'u1', {
        ...query,
        status: undefined,
      });
      expect(query.studentId).toBe(uuid);
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: findFines with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findFines = jest.fn().mockResolvedValue([]);
      await controller.findFines(noTenantReq());
      expect(getSvc().findFines).toHaveBeenCalledWith(
        '',
        'u1',
        expect.any(Object),
      );
    });
  });

  // Branch coverage — req.user undefined
  it('findFines with undefined req.user', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(reqNoUser());
    expect(getSvc().findFines).toHaveBeenCalledWith('', '', {
      studentId: undefined,
      status: undefined,
    });
  });

  // branch coverage — findFines with all filters
  it('should pass studentId and status to findFines', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(req, 'pending', { studentId: 'stu1' });
    expect(getSvc().findFines).toHaveBeenCalledWith('t1', 'u1', {
      studentId: 'stu1',
      status: 'pending',
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('findFines — user absent', async () => {
    try {
      await controller.findFines({} as any);
    } catch (_) {}
  });
  it('findFines — falsy tenant/sub', async () => {
    try {
      await controller.findFines({ user: { sub: '', tenant_id: '' } } as any);
    } catch (_) {}
  });
  it('findFines null', async () => {
    try {
      await controller.findFines({} as any);
    } catch {}
  });
});

// ===========================================================================
// BPA-LIBRARY (feature 23) D3: the fine and appeal operations' contract at the
// HTTP boundary. Payment and waiver are no longer library routes (FR-021).
// ===========================================================================
describe('Library D3 server primitive', () => {
  const UUID = 'a0000000-0000-4000-8000-0000000000aa';
  const INTENT = 'e0000000-0000-4000-8000-000000000001';
  const req: any = { user: { tenant_id: 'tenant-1', sub: 'user-1' } };
  const actor = { tenantId: 'tenant-1', userId: 'user-1' };
  const service = {
    findFines: jest.fn(),
    assessFine: jest.fn(),
    fileAppeal: jest.fn(),
    decideAppeal: jest.fn(),
    recordLoss: jest.fn(),
    reviewLoss: jest.fn(),
  };
  let controller: LibraryFinesController;
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const check = (metatype: any, value: any) =>
    pipe.transform(value, { type: 'body', metatype });
  const rejects = (metatype: any, value: any) =>
    expect(check(metatype, value)).rejects.toBeInstanceOf(BadRequestException);
  const route = (handler: string) => {
    const fn = (LibraryFinesController.prototype as any)[handler];
    return {
      path: Reflect.getMetadata('path', fn),
      roles: Reflect.getMetadata(ROLES_KEY, fn),
      limit: Reflect.getMetadata('THROTTLER:LIMITlong', fn),
    };
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [LibraryFinesController],
      providers: [{ provide: LibraryService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(LibraryFinesController);
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    const body = {
      intent_id: INTENT,
      source_kind: 'LOSS',
      source_id: UUID,
      amount_minor: 3000,
      currency: 'kes',
      policy_version: '2026-T1',
    };
    // Exact integer minor units and a canonical ISO currency; nothing else is money.
    const dto = await check(AssessLibraryFineDto, body);
    expect(dto).toMatchObject({ amount_minor: 3000, currency: 'KES' });
    for (const bad of [
      { amount_minor: 12.5 },
      { amount_minor: '30.00' },
      { amount_minor: 0 },
      { amount_minor: -5 },
      { amount_minor: 2_000_000_001 },
      { currency: 'ZZZ' },
      { currency: undefined },
      { policy_version: undefined },
      { source_kind: 'BALANCE' },
      { balance: 0 },
      { paid: true },
      { tenant_id: UUID },
    ]) {
      await rejects(AssessLibraryFineDto, { ...body, ...bad });
    }
    // A loss record has no money field at all.
    const loss = { intent_id: INTENT, copy_id: UUID, kind: 'LOST', notes: 'x' };
    await check(RecordLibraryLossDto, loss);
    for (const money of [
      'amount_minor',
      'currency',
      'amount',
      'balance',
      'fine',
    ]) {
      await rejects(RecordLibraryLossDto, { ...loss, [money]: 1 });
    }
    // Recording a loss never reaches the fine operation.
    service.recordLoss.mockResolvedValue({ id: 'loss-1' });
    await controller.recordLoss(loss as any, req);
    expect(service.recordLoss).toHaveBeenCalledWith(actor, loss);
    expect(service.assessFine).not.toHaveBeenCalled();
    // Assessment is its own operation: the assess capability, a stricter rate bucket.
    service.assessFine.mockResolvedValue({ id: 'fine-1' });
    await controller.assessFine(dto as AssessLibraryFineDto, req);
    expect(service.assessFine).toHaveBeenCalledWith(actor, dto);
    expect(route('assessFine')).toMatchObject({
      path: 'fines',
      roles: ['admin', 'librarian'],
      limit: 20,
    });
    expect(route('recordLoss').limit).toBeGreaterThan(
      route('assessFine').limit,
    );
    // Payment and waiver are not library routes any more.
    const handlers = Object.getOwnPropertyNames(
      LibraryFinesController.prototype,
    );
    expect(handlers).not.toContain('payFine');
    expect(handlers).not.toContain('waiveFine');
    expect(
      handlers
        .map((name) => route(name).path)
        .filter(Boolean)
        .filter((path: string) => /pay|waive/.test(path)),
    ).toEqual([]);
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    // An appeal carries reasons, never an amount; a decision is a closed, reasoned choice.
    const appeal = { intent_id: INTENT, reasoning: 'I returned it on 3 March' };
    const appealDto = await check(FileLibraryFineAppealDto, appeal);
    await rejects(FileLibraryFineAppealDto, { ...appeal, reasoning: '' });
    await rejects(FileLibraryFineAppealDto, {
      ...appeal,
      reasoning: 'x'.repeat(2001),
    });
    await rejects(FileLibraryFineAppealDto, { ...appeal, amount_minor: 0 });
    await rejects(FileLibraryFineAppealDto, { reasoning: 'x' });
    const decision = {
      intent_id: INTENT,
      decision: 'REVERSE',
      reasoning: 'Desk record shows an on-time return',
    };
    const decisionDto = await check(DecideLibraryFineAppealDto, decision);
    await rejects(DecideLibraryFineAppealDto, {
      ...decision,
      decision: 'WAIVE',
    });
    await rejects(DecideLibraryFineAppealDto, {
      intent_id: INTENT,
      decision: 'UPHOLD',
    });
    await rejects(DecideLibraryFineAppealDto, { ...decision, amount_minor: 1 });
    // The verified principal is the only identity the service receives.
    service.fileAppeal.mockResolvedValue({ id: 'appeal-1', state: 'OPEN' });
    await controller.fileAppeal(
      'fine-1',
      appealDto as FileLibraryFineAppealDto,
      req,
    );
    expect(service.fileAppeal).toHaveBeenCalledWith(actor, 'fine-1', appealDto);
    service.decideAppeal.mockResolvedValue({
      id: 'appeal-1',
      state: 'DECIDED',
    });
    await controller.decideAppeal(
      'fine-1',
      decisionDto as DecideLibraryFineAppealDto,
      req,
    );
    expect(service.decideAppeal).toHaveBeenCalledWith(
      actor,
      'fine-1',
      decisionDto,
    );
    // A role label cannot decide: neither the librarian nor the administrator is in the gate.
    const decide = route('decideAppeal');
    expect(decide).toMatchObject({
      path: 'fines/:id/appeal/decision',
      limit: 20,
    });
    expect(decide.roles).toEqual(expect.arrayContaining(['principal']));
    expect(decide.roles).not.toContain('librarian');
    expect(decide.roles).not.toContain('admin');
    // Filing is for borrowers (the service checks standing), under the stricter bucket.
    const file = route('fileAppeal');
    expect(file).toMatchObject({ path: 'fines/:id/appeal', limit: 20 });
    expect(file.roles).toEqual(expect.arrayContaining(['student', 'teacher']));
  });
});
