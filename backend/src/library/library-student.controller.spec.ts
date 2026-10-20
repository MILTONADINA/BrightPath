import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { double } from '../../test/support/test-double';
import {
  CancelReservationQueryDto,
  ListLibraryReservationsQueryDto,
} from './dto/library.dto';
import { ForbiddenException } from '@nestjs/common';
import { LibraryStudentController } from './library-student.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

// The routes take the plain Express request or the role-scoped one.
type TestRequest = Request & RoleScopedRequest;

describe('LibraryStudentController', () => {
  let controller: LibraryStudentController;

  const mockService = {
    findStudentBorrowings: jest.fn(),
    listTitles: jest.fn(),
    cancelReservation: jest.fn(),
    findReservations: jest.fn(),
  };

  const req = double<TestRequest>({
    user: { tenant_id: 't1', sub: 'u1' },
  });
  const noTenantReq = () => double<TestRequest>({ user: { sub: 'u1' } });
  const reqNoUser = () => double<TestRequest>({});

  it('rejects a missing actor before reading records', () => {
    const missingActor = double<TestRequest>({ user: { tenant_id: 't1' } });
    expect(() => controller.findStudentBorrowings('s1', missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(mockService.findStudentBorrowings).not.toHaveBeenCalled();
  });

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
        {},
      );
      expect(result).toEqual([{ id: 'b1' }]);
    });

    it('refuses with 403 when req.user has no tenant_id', () => {
      mockService.findStudentBorrowings.mockReturnValue([]);
      expect(() =>
        controller.findStudentBorrowings('s2', noTenantReq()),
      ).toThrow(ForbiddenException);
      expect(mockService.findStudentBorrowings).not.toHaveBeenCalled();
    });

    it('refuses with 403 when req.user is undefined', () => {
      mockService.findStudentBorrowings.mockReturnValue([]);
      expect(() => controller.findStudentBorrowings('s3', reqNoUser())).toThrow(
        ForbiddenException,
      );
      expect(mockService.findStudentBorrowings).not.toHaveBeenCalled();
    });
  });

  describe('catalogue browse and reservation routes', () => {
    it('forwards the verified principal and the query to the catalogue browse', async () => {
      mockService.listTitles.mockResolvedValue({ items: [], next: null });
      const query: any = { limit: 20, language: 'sw' };
      await expect(controller.listTitles(query, req)).resolves.toEqual({
        items: [],
        next: null,
      });
      expect(mockService.listTitles).toHaveBeenCalledWith(
        { tenantId: 't1', userId: 'u1' },
        query,
      );
    });

    it('cancels a reservation as the verified principal with the client intent', async () => {
      mockService.cancelReservation.mockResolvedValue({ id: 'r1' });
      await controller.cancelReservation('r1', { intent_id: 'intent-1' }, req);
      expect(mockService.cancelReservation).toHaveBeenCalledWith(
        { tenantId: 't1', userId: 'u1' },
        'r1',
        'intent-1',
      );
    });

    it('never reads the actor from the request body or query', async () => {
      mockService.cancelReservation.mockResolvedValue({ id: 'r1' });
      await controller.cancelReservation(
        'r1',
        Object.assign(new CancelReservationQueryDto(), {
          intent_id: 'intent-1',
          tenant_id: 'evil',
          user_id: 'evil',
        }),
        req,
      );
      expect(mockService.cancelReservation).toHaveBeenCalledWith(
        { tenantId: 't1', userId: 'u1' },
        'r1',
        'intent-1',
      );
    });

    it('lists reservations for the caller tenant with the validated cursor query', async () => {
      mockService.findReservations.mockResolvedValue({ data: [], meta: {} });
      const query: ListLibraryReservationsQueryDto = {
        studentId: 's1',
        limit: 10,
        cursor: 'c1',
      };
      await controller.findReservations(query, req);
      expect(mockService.findReservations).toHaveBeenCalledWith(
        't1',
        'u1',
        query,
      );
      await controller.findReservations({}, req);
      expect(mockService.findReservations).toHaveBeenLastCalledWith(
        't1',
        'u1',
        {},
      );
    });

    it('refuses with 403 when req.user is absent', () => {
      mockService.findReservations.mockResolvedValue({ data: [], meta: {} });
      expect(() => controller.findReservations({}, reqNoUser())).toThrow(
        ForbiddenException,
      );
      expect(mockService.findReservations).not.toHaveBeenCalled();
    });
  });
});
