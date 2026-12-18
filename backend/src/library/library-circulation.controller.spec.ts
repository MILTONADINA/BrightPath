import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { requestFixture } from '../../test/request-fixture';
import { CreateReservationDto } from './dto/library.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryReturnController } from './library-return.controller';
import { LibraryService } from './library.service';
import { LibraryCirculationService } from './library-circulation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  LibraryBorrowingListQueryDto,
  LibraryStudentListQueryDto,
} from './dto/library-list-query.dto';
import { DECORATORS } from '@nestjs/swagger';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
} from './library-query.enums';
import { ForbiddenException } from '@nestjs/common';

describe('LibraryCirculationController', () => {
  let controller: LibraryCirculationController;
  let returnController: LibraryReturnController;

  const mockService = {
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
    findReservations: jest.fn(),
  };

  // R46-01: reservation create/cancel now route through the circulation
  // service directly so the caller's `sub` reaches the object-level authz.
  const mockCirculation = {
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryCirculationController, LibraryReturnController],
      providers: [
        { provide: LibraryService, useValue: mockService },
        { provide: LibraryCirculationService, useValue: mockCirculation },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryCirculationController>(
      LibraryCirculationController,
    );
    returnController = module.get<LibraryReturnController>(
      LibraryReturnController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const getSvc = () => controller['libraryService'] as any;
  const getCirc = () => controller['circulationService'] as any;

  describe('borrowings', () => {
    it('should return a book', () => {
      mockService.returnBook.mockResolvedValue({ returned: true });
      expect(returnController.returnBook('br1', req)).resolves.toEqual({
        returned: true,
      });
      expect(mockService.returnBook).toHaveBeenCalledWith(
        'br1',
        't1',
        'u1',
        undefined,
      );
    });

    // US-23.6 / BP-LIBRARY-RETURN-001: the disputed-condition flag is a
    // validated body field forwarded to the service; it is not a fine input.
    it('forwards a disputed condition flag from the validated body (US-23.6)', async () => {
      mockService.returnBook.mockResolvedValue({ returned: true });
      await returnController.returnBook('br1', req, {
        conditionDisputed: true,
      });
      expect(mockService.returnBook).toHaveBeenCalledWith(
        'br1',
        't1',
        'u1',
        true,
      );
    });
  });

  describe('findBorrowings', () => {
    it('should list borrowings with filters', async () => {
      mockService.findBorrowings.mockResolvedValue([]);
      const result = await controller.findBorrowings(req, {
        borrowerId: 'borrower1',
        status: 'borrowed',
      });
      expect(mockService.findBorrowings).toHaveBeenCalledWith('t1', 'u1', {
        borrowerId: 'borrower1',
        bookId: undefined,
        borrowerType: undefined,
        status: 'borrowed',
      });
      expect(result).toEqual([]);
    });

    it('rejects borrowerType/status values outside the published enums (FR-002)', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          { borrowerType: 'invented' },
          { type: 'query', metatype: LibraryBorrowingListQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        pipe.transform(
          { status: 'invented' },
          { type: 'query', metatype: LibraryBorrowingListQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('publishes the same borrowerType/status enums enforced at runtime', () => {
      const enumOf = (name: string) =>
        (
          Reflect.getMetadata(
            DECORATORS.API_MODEL_PROPERTIES,
            LibraryBorrowingListQueryDto.prototype,
            name,
          ) as { enum?: string[] } | undefined
        )?.enum;
      expect(enumOf('borrowerType')).toEqual(
        Object.values(LibraryBorrowerType),
      );
      expect(enumOf('status')).toEqual(Object.values(LibraryBorrowingStatus));
    });
  });

  describe('reservations', () => {
    it('should create a reservation through the circulation service', async () => {
      mockCirculation.createReservation.mockResolvedValue({ id: 'r1' });
      const dto: any = { bookId: 'b1', studentId: 's1' };
      await expect(controller.createReservation(dto, req)).resolves.toEqual({
        id: 'r1',
      });
      // R46-01: the caller sub must be forwarded for object-level authz.
      expect(mockCirculation.createReservation).toHaveBeenCalledWith({
        bookId: 'b1',
        studentId: 's1',
        tenantId: 't1',
        userId: 'u1',
      });
    });

    it('should cancel a reservation forwarding the caller sub', async () => {
      mockCirculation.cancelReservation.mockResolvedValue({ cancelled: true });
      const result = await controller.cancelReservation('r1', req);
      expect(result).toEqual({ cancelled: true });
      // R46-01: (id, tenantId, userId) — userId enables ownership enforcement.
      expect(mockCirculation.cancelReservation).toHaveBeenCalledWith(
        'r1',
        't1',
        'u1',
      );
    });

    it('should list reservations with studentId', async () => {
      mockService.findReservations.mockResolvedValue([]);
      const result = await controller.findReservations(
        requestFixture({ user: { tenant_id: 't1', sub: 'u1' } }),
        { studentId: 's1' },
      );
      expect(result).toEqual([]);
      expect(mockService.findReservations).toHaveBeenCalledWith(
        't1',
        'u1',
        's1',
      );
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================

  describe('branch: returnBook with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        returnController.returnBook('bor1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().returnBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: findBorrowings with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findBorrowings(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findBorrowings).not.toHaveBeenCalled();
    });
  });

  describe('branch: createReservation with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.createReservation(
          Object.assign(new CreateReservationDto(), {
            bookId: 'b1',
            studentId: 's1',
          }),
          noTenantReq(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getCirc().createReservation).not.toHaveBeenCalled();
    });
  });

  describe('branch: cancelReservation with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.cancelReservation('r1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getCirc().cancelReservation).not.toHaveBeenCalled();
    });
  });

  describe('branch: findReservations with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findReservations(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findReservations).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined

  it('returnBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      returnController.returnBook('bor1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().returnBook).not.toHaveBeenCalled();
  });

  it('findBorrowings rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findBorrowings(reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findBorrowings).not.toHaveBeenCalled();
  });

  it('createReservation rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.createReservation(
        Object.assign(new CreateReservationDto(), {
          bookId: 'b1',
          studentId: 's1',
        }),
        reqNoUser(),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getCirc().createReservation).not.toHaveBeenCalled();
  });

  it('cancelReservation rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.cancelReservation('res1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getCirc().cancelReservation).not.toHaveBeenCalled();
  });

  it('findReservations rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findReservations(reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findReservations).not.toHaveBeenCalled();
  });

  // branch coverage — findBorrowings with all filters
  it('should pass all filters for findBorrowings', () => {
    getSvc().findBorrowings = jest.fn().mockResolvedValue([]);
    controller.findBorrowings(req, {
      borrowerId: 'borrower1',
      bookId: 'book1',
      borrowerType: 'staff',
      status: 'borrowed',
    });
    expect(getSvc().findBorrowings).toHaveBeenCalledWith('t1', 'u1', {
      borrowerId: 'borrower1',
      bookId: 'book1',
      borrowerType: 'staff',
      status: 'borrowed',
    });
  });

  // branch coverage — findReservations with studentId
  it('should pass studentId when provided', () => {
    getSvc().findReservations = jest.fn().mockResolvedValue([]);
    controller.findReservations(req, { studentId: 'stu1' });
    expect(getSvc().findReservations).toHaveBeenCalledWith('t1', 'u1', 'stu1');
  });

  // ========== MISSING IDENTITY: FAIL CLOSED ==========

  // Every route reads tenant and actor from the verified JWT. A request without
  // them is refused before the service runs (Prisma is service_role: a
  // tenantless call would be an unscoped query).
  const ID = '00000000-0000-0000-0000-000000000001';
  type IdentityRoute = [
    name: string,
    owner: Record<string, unknown>,
    method: string,
    call: (r: Request) => unknown,
    refusal: new (...args: never[]) => Error,
  ];
  const identityRoutes = (): IdentityRoute[] => [
    [
      'returnBook',
      mockService,
      'returnBook',
      (r) => returnController.returnBook(ID, r),
      ForbiddenException,
    ],
    [
      'findBorrowings',
      mockService,
      'findBorrowings',
      (r) => controller.findBorrowings(r, new LibraryBorrowingListQueryDto()),
      ForbiddenException,
    ],
    [
      'createReservation',
      mockCirculation,
      'createReservation',
      (r) => controller.createReservation(new CreateReservationDto(), r),
      ForbiddenException,
    ],
    [
      'cancelReservation',
      mockCirculation,
      'cancelReservation',
      (r) => controller.cancelReservation(ID, r),
      ForbiddenException,
    ],
    [
      'findReservations',
      mockService,
      'findReservations',
      (r) => controller.findReservations(r, new LibraryStudentListQueryDto()),
      ForbiddenException,
    ],
  ];
  const CLAIMLESS: [string, () => Request][] = [
    ['user absent', () => requestFixture()],
    ['user empty', () => requestFixture({ user: {} })],
    [
      'falsy tenant/sub',
      () => requestFixture({ user: { sub: '', tenant_id: '' } }),
    ],
  ];

  describe.each(CLAIMLESS)('request with %s', (_shape, build) => {
    it.each(identityRoutes().map((route) => [route[0], route] as const))(
      '%s is refused and never reaches the service',
      async (_name, [, owner, method, call, refusal]) => {
        jest.clearAllMocks();
        await expect(
          Promise.resolve().then(() => call(build())),
        ).rejects.toThrow(refusal);
        expect(owner[method]).not.toHaveBeenCalled();
      },
    );
  });

  it.each(
    identityRoutes()
      .filter((route) =>
        [
          'returnBook',
          'findBorrowings',
          'createReservation',
          'cancelReservation',
          'findReservations',
        ].includes(route[0]),
      )
      .map((route) => [route[0], route] as const),
  )(
    '%s is refused with 401 when the tenant is present but the actor is not',
    async (_name, [, owner, method, call]) => {
      jest.clearAllMocks();
      const r = requestFixture({ user: { tenant_id: 'tenant-1', sub: '' } });
      await expect(Promise.resolve().then(() => call(r))).rejects.toThrow(
        UnauthorizedException,
      );
      expect(owner[method]).not.toHaveBeenCalled();
    },
  );
});
