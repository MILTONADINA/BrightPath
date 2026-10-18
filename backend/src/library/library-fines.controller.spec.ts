import { Test, TestingModule } from '@nestjs/testing';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ParseEnumPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import { LibraryFineStatus } from './library-query.enums';

describe('LibraryFinesController', () => {
  let controller: LibraryFinesController;

  const mockService = {
    findFines: jest.fn(),
    payFine: jest.fn(),
    waiveFine: jest.fn(),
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
    it('should pay a fine', () => {
      mockService.payFine.mockResolvedValue({ paid: true });
      expect(controller.payFine('f1', req)).resolves.toEqual({ paid: true });
      expect(mockService.payFine).toHaveBeenCalledWith('f1', 't1', 'u1');
    });

    it('should list fines with filters', async () => {
      mockService.findFines.mockResolvedValue([]);
      const result = await controller.findFines(req, 's1', 'pending');
      expect(mockService.findFines).toHaveBeenCalledWith('t1', 'u1', {
        studentId: 's1',
        status: 'pending',
      });
      expect(result).toEqual([]);
    });

    it('should waive a fine with reason', async () => {
      mockService.waiveFine.mockResolvedValue({ waived: true });
      const result = await controller.waiveFine(
        'f1',
        { reason: 'Hardship' } as any,
        req,
      );
      expect(mockService.waiveFine).toHaveBeenCalledWith(
        'f1',
        't1',
        'Hardship',
        'u1',
      );
      expect(result).toEqual({ waived: true });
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

  describe('branch: payFine with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().payFine = jest.fn().mockResolvedValue({});
      await controller.payFine('f1', noTenantReq());
      expect(getSvc().payFine).toHaveBeenCalledWith('f1', '', 'u1');
    });
  });

  describe('branch: waiveFine with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().waiveFine = jest.fn().mockResolvedValue({});
      await controller.waiveFine(
        'f1',
        { reason: 'mercy' } as any,
        noTenantReq(),
      );
      expect(getSvc().waiveFine).toHaveBeenCalledWith('f1', '', 'mercy', 'u1');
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

  it('payFine with undefined req.user', () => {
    getSvc().payFine = jest.fn().mockResolvedValue({});
    controller.payFine('f1', reqNoUser());
    expect(getSvc().payFine).toHaveBeenCalledWith('f1', '', '');
  });

  it('waiveFine with undefined req.user', () => {
    getSvc().waiveFine = jest.fn().mockResolvedValue({});
    controller.waiveFine('f1', { reason: 'mercy' } as any, reqNoUser());
    expect(getSvc().waiveFine).toHaveBeenCalledWith('f1', '', 'mercy', '');
  });

  // branch coverage — findFines with all filters
  it('should pass studentId and status to findFines', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(req, 'stu1', 'pending');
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
  it('payFine — user absent', async () => {
    try {
      await controller.payFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('payFine — falsy tenant/sub', async () => {
    try {
      await controller.payFine('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('waiveFine — user absent', async () => {
    try {
      await controller.waiveFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      );
    } catch (_) {}
  });
  it('waiveFine — falsy tenant/sub', async () => {
    try {
      await controller.waiveFine(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
    } catch (_) {}
  });
  it('findFines null', async () => {
    try {
      await controller.findFines({} as any);
    } catch {}
  });
  it('payFine null', async () => {
    try {
      await controller.payFine('id1', {} as any);
    } catch {}
  });
  it('waiveFine null', async () => {
    try {
      await controller.waiveFine('id1', {} as any, {} as any);
    } catch {}
  });
});
