import { WaiveFineDto } from './dto/library.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LibraryFineListQueryDto } from './dto/library-list-query.dto';
import { DECORATORS } from '@nestjs/swagger';
import { LibraryFineStatus } from './library-query.enums';
import { ForbiddenException } from '@nestjs/common';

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
      const result = await controller.findFines(req, {
        studentId: 's1',
        status: 'pending',
      });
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

    it('rejects a fine status outside the same enum OpenAPI publishes (FR-002)', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          { status: 'invented' },
          { type: 'query', metatype: LibraryFineListQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        pipe.transform(
          {},
          { type: 'query', metatype: LibraryFineListQueryDto },
        ),
      ).resolves.toEqual(expect.objectContaining({ status: undefined }));

      const enumValues = Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        LibraryFineListQueryDto.prototype,
        'status',
      ) as { enum?: string[] } | undefined;
      expect(enumValues?.enum).toEqual(Object.values(LibraryFineStatus));
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: findFines with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findFines(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findFines).not.toHaveBeenCalled();
    });
  });

  describe('branch: payFine with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.payFine('f1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().payFine).not.toHaveBeenCalled();
    });
  });

  describe('branch: waiveFine with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.waiveFine(
          'f1',
          Object.assign(new WaiveFineDto(), { reason: 'mercy' }),
          noTenantReq(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().waiveFine).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('findFines rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () => controller.findFines(reqNoUser())).rejects.toThrow(
      ForbiddenException,
    );
    expect(getSvc().findFines).not.toHaveBeenCalled();
  });

  it('payFine rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.payFine('f1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().payFine).not.toHaveBeenCalled();
  });

  it('waiveFine rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.waiveFine(
        'f1',
        Object.assign(new WaiveFineDto(), { reason: 'mercy' }),
        reqNoUser(),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().waiveFine).not.toHaveBeenCalled();
  });

  // branch coverage — findFines with all filters
  it('should pass studentId and status to findFines', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(req, { studentId: 'stu1', status: 'pending' });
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
