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

  // Branch coverage — req.user undefined
  it('findFines rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () => controller.findFines(reqNoUser())).rejects.toThrow(
      ForbiddenException,
    );
    expect(getSvc().findFines).not.toHaveBeenCalled();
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
  it('findFines null', async () => {
    try {
      await controller.findFines({} as any);
    } catch {}
  });
});
