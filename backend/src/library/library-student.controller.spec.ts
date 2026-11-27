import { Test, TestingModule } from '@nestjs/testing';
import { LibraryStudentController } from './library-student.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ForbiddenException } from '@nestjs/common';

describe('LibraryStudentController', () => {
  let controller: LibraryStudentController;

  const mockService = {
    findStudentBorrowings: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryStudentController],
      providers: [{ provide: LibraryService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryStudentController>(LibraryStudentController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findStudentBorrowings', () => {
    it('scopes the borrowings query to the path studentId and the caller tenant', () => {
      mockService.findStudentBorrowings.mockReturnValue([{ id: 'b1' }]);
      const result = controller.findStudentBorrowings('s1', req);
      expect(mockService.findStudentBorrowings).toHaveBeenCalledWith(
        't1',
        'u1',
        's1',
        [],
      );
      expect(result).toEqual([{ id: 'b1' }]);
    });

    it('rejects with 403 and never calls the service when req.user has no tenant_id', async () => {
      await expect(async () =>
        controller.findStudentBorrowings('s2', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockService.findStudentBorrowings).not.toHaveBeenCalled();
    });

    it('rejects with 403 and never calls the service when req.user is undefined', async () => {
      await expect(async () =>
        controller.findStudentBorrowings('s3', reqNoUser()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockService.findStudentBorrowings).not.toHaveBeenCalled();
    });
  });
});
