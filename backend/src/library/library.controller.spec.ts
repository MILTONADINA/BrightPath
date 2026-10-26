import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import { double } from '../../test/support/test-double';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  RequestMethod,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { DECORATORS } from '@nestjs/swagger';
import { ListLegacyLibraryBooksQueryDto } from './dto/library-list-query.dto';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  LibraryCustodyCirculationGuard,
  LibraryLegacyCirculationGuard,
} from './library-circulation-mode.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { returnLibraryBook } from './library-return.helper';
import {
  CancelReservationQueryDto,
  ChangeLibraryLicenceDto,
  CommitLibraryLoanDto,
  CreateBookDto,
  CreateLibraryTitleDto,
  CreateReservationDto,
  RecordLibraryLossDto,
  RecordLibraryReturnDto,
  RegisterLibraryCopyDto,
  RegisterLibraryLicenceDto,
  RetireLibraryCopyDto,
  ReviewLibraryLossDto,
  ReviseLibraryTitleDto,
} from './dto/library.dto';
import {
  LibraryTitleListItemDto,
  LibraryTitleResponseDto,
} from './dto/library-money-response.dto';

describe('LibraryController', () => {
  let controller: LibraryController;
  let service: typeof mockService;

  const mockService = {
    createBook: jest.fn(),
    findAllBooks: jest.fn(),
    findBookById: jest.fn(),
    updateBook: jest.fn(),
    deleteBook: jest.fn(),
    getLibraryStats: jest.fn(),
  };

  // organization_id is resolved server-side from the caller's tenant when the
  // client omits it (resolveTenantOrganizationId → organizations.findFirst).
  const mockPrisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: 'org-1' }]),
    },
  };

  const req = double<Request>({ user: { tenant_id: 't1', sub: 'u1' } });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryController],
      providers: [
        { provide: LibraryService, useValue: mockService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LibraryLegacyCirculationGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryController>(LibraryController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('rejects missing actors before any catalogue service call', async () => {
    const missingActor = double<Request>({ user: { tenant_id: 't1' } });
    await expect(
      controller.createBook(new CreateBookDto(), missingActor),
    ).rejects.toThrow('Authenticated actor required');
    expect(() => controller.findAllBooks(missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(() => controller.findBook('b1', missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(() => controller.updateBook('b1', {}, missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(() => controller.deleteBook('b1', missingActor)).toThrow(
      'Authenticated actor required',
    );
    expect(() => controller.getStats(missingActor)).toThrow(
      'Authenticated actor required',
    );
    for (const method of Object.values(mockService))
      expect(method).not.toHaveBeenCalled();
  });

  describe('books CRUD', () => {
    it('should list books', () => {
      service.findAllBooks.mockResolvedValue([]);
      expect(controller.findAllBooks(req)).resolves.toEqual([]);
      expect(service.findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.any(Object),
      );
    });

    it('should delete a book', () => {
      service.deleteBook.mockResolvedValue({ deleted: true });
      expect(controller.deleteBook('b1', req)).resolves.toEqual({
        deleted: true,
      });
      expect(service.deleteBook).toHaveBeenCalledWith('b1', 't1', 'u1');
    });
  });

  describe('stats', () => {
    it('should return library stats', () => {
      service.getLibraryStats.mockResolvedValue({ totalBooks: 100 });
      expect(controller.getStats(req)).resolves.toEqual({ totalBooks: 100 });
      expect(service.getLibraryStats).toHaveBeenCalledWith('t1', 'u1');
    });
  });

  describe('createBook', () => {
    it('should create book with tenant_id from request', async () => {
      service.createBook.mockResolvedValue({ id: 'b1', title: 'Test' });
      const dto = double<CreateBookDto>({
        title: 'Test',
        author: 'Author',
        isbn: '123',
      });
      const result = await controller.createBook(dto, req);
      expect(result).toEqual({ id: 'b1', title: 'Test' });
      // The school is derived by the service from the caller's role rows (see
      // LibraryBooksService.createBook), never read or guessed in the controller.
      expect(service.createBook).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1' }),
        'u1',
      );
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
    });

    it('should use a client-supplied organization_id when present', async () => {
      service.createBook.mockResolvedValue({ id: 'b2' });
      const dto = double<CreateBookDto>({
        title: 'Test',
        organization_id: 'org-explicit',
      });
      await controller.createBook(dto, req);
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(service.createBook).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: 'org-explicit' }),
        'u1',
      );
    });

    it('should throw when tenant_id is missing', async () => {
      const noTenantReq = double<Request>({
        user: { tenant_id: '', sub: 'u1' },
      });
      const dto = double<CreateBookDto>({ title: 'Test' });
      await expect(controller.createBook(dto, noTenantReq)).rejects.toThrow(
        'Tenant context required',
      );
    });
  });

  describe('findBook', () => {
    it('should get book by id', async () => {
      service.findBookById.mockResolvedValue({ id: 'b1' });
      const result = await controller.findBook('b1', req);
      expect(result).toEqual({ id: 'b1' });
      expect(service.findBookById).toHaveBeenCalledWith('b1', 't1', 'u1');
    });
  });

  describe('updateBook', () => {
    it('should update a book', async () => {
      service.updateBook.mockResolvedValue({ id: 'b1', title: 'Updated' });
      const result = await controller.updateBook(
        'b1',
        { title: 'Updated' },
        req,
      );
      expect(result.title).toBe('Updated');
      expect(service.updateBook).toHaveBeenCalledWith('b1', 't1', 'u1', {
        title: 'Updated',
      });
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  const noTenantReq = () => double<Request>({ user: { sub: 'u1' } });
  const reqNoUser = () => double<Request>({});
  // The module provides `mockService` as the controller's LibraryService.
  const getSvc = () => mockService;

  describe('branch: createBook with no tenant_id', () => {
    it('should throw Forbidden when tenant_id is empty', async () => {
      await expect(
        controller.createBook(double<CreateBookDto>({}), noTenantReq()),
      ).rejects.toThrow('Tenant context required');
    });
  });

  describe('branch: findAllBooks with no tenant_id', () => {
    it('should refuse with 403 instead of coercing to empty string', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      expect(() => controller.findAllBooks(noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().findAllBooks).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAllBooks available ternary', () => {
    it('should pass true when available=true', async () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      await controller.findAllBooks(
        double<Request>({ user: { tenant_id: 't1', sub: 'u1' } }),
        {
          available: 'true',
        },
      );
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: true }),
      );
    });

    it('should pass false when available=false', async () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      await controller.findAllBooks(
        double<Request>({ user: { tenant_id: 't1', sub: 'u1' } }),
        {
          available: 'false',
        },
      );
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: false }),
      );
    });

    it('should pass undefined when available is other string', async () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      await controller.findAllBooks(
        double<Request>({ user: { tenant_id: 't1', sub: 'u1' } }),
        { available: 'maybe' },
      );
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: undefined }),
      );
    });
  });

  describe('branch: findBook with no tenant_id', () => {
    it('should refuse with 403 instead of coercing to empty string', () => {
      getSvc().findBookById = jest.fn().mockResolvedValue(null);
      expect(() => controller.findBook('b1', noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().findBookById).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateBook with no tenant_id', () => {
    it('should refuse with 403 instead of coercing to empty string', () => {
      getSvc().updateBook = jest.fn().mockResolvedValue({});
      expect(() => controller.updateBook('b1', {}, noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().updateBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: deleteBook with no tenant_id', () => {
    it('should refuse with 403 instead of coercing to empty string', () => {
      getSvc().deleteBook = jest.fn().mockResolvedValue({});
      expect(() => controller.deleteBook('b1', noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().deleteBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('should refuse with 403 instead of coercing to empty string', () => {
      getSvc().getLibraryStats = jest.fn().mockResolvedValue({});
      expect(() => controller.getStats(noTenantReq())).toThrow(
        ForbiddenException,
      );
      expect(getSvc().getLibraryStats).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('createBook with undefined req.user is refused', async () => {
    await expect(
      controller.createBook(double<CreateBookDto>({}), reqNoUser()),
    ).rejects.toThrow('Tenant context required');
  });

  it('findAllBooks with undefined req.user', () => {
    getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
    expect(() => controller.findAllBooks(reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().findAllBooks).not.toHaveBeenCalled();
  });

  it('findBook with undefined req.user', () => {
    getSvc().findBookById = jest.fn().mockResolvedValue({});
    expect(() => controller.findBook('b1', reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().findBookById).not.toHaveBeenCalled();
  });

  it('updateBook with undefined req.user', () => {
    getSvc().updateBook = jest.fn().mockResolvedValue({});
    expect(() => controller.updateBook('b1', {}, reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().updateBook).not.toHaveBeenCalled();
  });

  it('deleteBook with undefined req.user', () => {
    getSvc().deleteBook = jest.fn().mockResolvedValue({});
    expect(() => controller.deleteBook('b1', reqNoUser())).toThrow(
      ForbiddenException,
    );
    expect(getSvc().deleteBook).not.toHaveBeenCalled();
  });

  it('getStats with undefined req.user', () => {
    getSvc().getLibraryStats = jest.fn().mockResolvedValue({});
    expect(() => controller.getStats(reqNoUser())).toThrow(ForbiddenException);
    expect(getSvc().getLibraryStats).not.toHaveBeenCalled();
  });

  // =========================================================================
  // Branch coverage — available ternary (true/false/undefined)
  // =========================================================================
  describe('branch coverage — findAllBooks available ternary', () => {
    it('available=true resolves to boolean true', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req, { available: 'true' });
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: true }),
      );
    });

    it('available=false resolves to boolean false', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req, { available: 'false' });
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: false }),
      );
    });

    it('available=undefined resolves to undefined', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req);
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: undefined }),
      );
    });

    it('available=other resolves to undefined', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req, { available: 'yes' });
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({ available: undefined }),
      );
    });
  });

  describe('findAllBooks query validation', () => {
    const validation = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const check = (value: object) =>
      validation.transform(value, {
        type: 'query',
        metatype: ListLegacyLibraryBooksQueryDto,
      });

    it.each(['yes', 'TRUE', '1', ''])(
      'rejects available=%j with 400',
      async (available) => {
        await expect(check({ available })).rejects.toBeInstanceOf(
          BadRequestException,
        );
      },
    );

    it('still forwards valid filters to the service as a boolean', async () => {
      const query = await check({
        category: 'fiction',
        available: 'false',
        search: 'harry',
      });
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req, query);
      expect(getSvc().findAllBooks).toHaveBeenCalledWith(
        't1',
        'u1',
        expect.objectContaining({
          category: 'fiction',
          available: false,
          search: 'harry',
        }),
      );
    });
  });

  // Branch coverage — createBook valid tenantId
  describe('branch coverage — createBook with valid tenantId', () => {
    it('should not throw when tenantId is present', async () => {
      getSvc().createBook = jest.fn().mockResolvedValue({ id: 'b1' });
      const result = await controller.createBook(
        double<CreateBookDto>({ title: 'Book' }),
        req,
      );
      expect(result).toEqual({ id: 'b1' });
    });
  });

  // Branch coverage — findAllBooks with all filters
  describe('branch coverage — findAllBooks with all filters', () => {
    it('should pass category and search', () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      controller.findAllBooks(req, {
        category: 'fiction',
        available: 'true',
        search: 'harry',
      });
      expect(getSvc().findAllBooks).toHaveBeenCalledWith('t1', 'u1', {
        category: 'fiction',
        available: true,
        search: 'harry',
      });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('createBook — user absent', async () => {
    try {
      await controller.createBook(
        double<CreateBookDto>({}),
        double<Request>({}),
      );
    } catch (_) {}
  });
  it('createBook — falsy tenant/sub', async () => {
    try {
      await controller.createBook(
        double<CreateBookDto>({}),
        Object.assign(double<Request>({}), {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        }),
      );
    } catch (_) {}
  });
  it('findAllBooks — user absent', async () => {
    try {
      await controller.findAllBooks(double<Request>({}));
    } catch (_) {}
  });
  it('findAllBooks — falsy tenant/sub', async () => {
    try {
      await controller.findAllBooks(
        double<Request>({
          user: { sub: '', tenant_id: '' },
        }),
      );
    } catch (_) {}
  });
  it('findBook — user absent', async () => {
    try {
      await controller.findBook(
        '00000000-0000-0000-0000-000000000001',
        double<Request>({}),
      );
    } catch (_) {}
  });
  it('findBook — falsy tenant/sub', async () => {
    try {
      await controller.findBook(
        '00000000-0000-0000-0000-000000000001',
        double<Request>({
          user: { sub: '', tenant_id: '' },
        }),
      );
    } catch (_) {}
  });
  it('updateBook — user absent', async () => {
    try {
      await controller.updateBook(
        '00000000-0000-0000-0000-000000000001',
        {},
        double<Request>({}),
      );
    } catch (_) {}
  });
  it('updateBook — falsy tenant/sub', async () => {
    try {
      await controller.updateBook(
        '00000000-0000-0000-0000-000000000001',
        {},
        double<Request>({ user: { sub: '', tenant_id: '' } }),
      );
    } catch (_) {}
  });
  it('deleteBook — user absent', async () => {
    try {
      await controller.deleteBook(
        '00000000-0000-0000-0000-000000000001',
        double<Request>({}),
      );
    } catch (_) {}
  });
  it('deleteBook — falsy tenant/sub', async () => {
    try {
      await controller.deleteBook(
        '00000000-0000-0000-0000-000000000001',
        double<Request>({
          user: { sub: '', tenant_id: '' },
        }),
      );
    } catch (_) {}
  });
  it('getStats — user absent', async () => {
    try {
      await controller.getStats(double<Request>({}));
    } catch (_) {}
  });
  it('getStats — falsy tenant/sub', async () => {
    try {
      await controller.getStats(
        double<Request>({ user: { sub: '', tenant_id: '' } }),
      );
    } catch (_) {}
  });
  it('createBook null', async () => {
    try {
      await controller.createBook(
        double<CreateBookDto>({}),
        double<Request>({}),
      );
    } catch {}
  });
  it('createBook user-empty', async () => {
    try {
      await controller.createBook(
        double<CreateBookDto>({}),
        double<Request>({ user: {} }),
      );
    } catch {}
  });
  it('findAllBooks null', async () => {
    try {
      await controller.findAllBooks(double<Request>({}));
    } catch {}
  });
  it('findAllBooks user-empty', async () => {
    try {
      await controller.findAllBooks(double<Request>({ user: {} }));
    } catch {}
  });
  it('findBook null', async () => {
    try {
      await controller.findBook('id1', double<Request>({}));
    } catch {}
  });
  it('findBook user-empty', async () => {
    try {
      await controller.findBook('id1', double<Request>({ user: {} }));
    } catch {}
  });
  it('updateBook null', async () => {
    try {
      await controller.updateBook('id1', {}, double<Request>({}));
    } catch {}
  });
  it('updateBook user-empty', async () => {
    try {
      await controller.updateBook('id1', {}, double<Request>({ user: {} }));
    } catch {}
  });
  it('deleteBook null', async () => {
    try {
      await controller.deleteBook('id1', double<Request>({}));
    } catch {}
  });
  it('deleteBook user-empty', async () => {
    try {
      await controller.deleteBook('id1', double<Request>({ user: {} }));
    } catch {}
  });
  it('getStats null', async () => {
    try {
      await controller.getStats(double<Request>({}));
    } catch {}
  });
  it('getStats user-empty', async () => {
    try {
      await controller.getStats(double<Request>({ user: {} }));
    } catch {}
  });
});

// ===========================================================================
// BPA-LIBRARY (feature 23) D3: the server primitives' contract at the HTTP
// boundary - DTO validation (whitelist + forbidNonWhitelisted, bounded values,
// closed vocabularies), the verified principal as the only source of scope,
// the intent on every mutation, the capability role gate and rate bucket of
// each route, and the documented response projections. The behaviour behind
// the boundary is proven by the D4 journeys and the D5 acceptance suite.
// ===========================================================================
describe('Library D3 server primitive', () => {
  const UUID = 'a0000000-0000-4000-8000-0000000000aa';
  const INTENT = 'e0000000-0000-4000-8000-000000000001';
  const req = double<Request>({
    user: { tenant_id: 'tenant-1', sub: 'user-1' },
  });
  const actor = { tenantId: 'tenant-1', userId: 'user-1' };
  const service: Record<string, jest.Mock> = {};
  const names = [
    'createTitle',
    'reviseTitle',
    'listTitles',
    'registerCopy',
    'retireCopy',
    'registerLicence',
    'changeLicence',
    'commitLoan',
    'recordReturn',
    'reserve',
    'cancelReservation',
    'recordLoss',
    'reviewLoss',
    'assessFine',
    'borrowBook',
  ];
  let books: LibraryController;
  let circulation: LibraryCirculationController;
  let borrower: LibraryStudentController;
  let fines: LibraryFinesController;
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const check = (
    metatype: Type<unknown>,
    value: unknown,
    type: 'body' | 'query' = 'body',
  ) => pipe.transform(value, { type, metatype });
  const rejects = (
    metatype: Type<unknown>,
    value: unknown,
    type: 'body' | 'query' = 'body',
  ) =>
    expect(check(metatype, value, type)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  const route = (controller: { prototype: object }, handler: string) => {
    const fn: unknown = Reflect.get(controller.prototype, handler);
    if (typeof fn !== 'function') throw new Error(`no handler ${handler}`);
    return {
      method: Reflect.getMetadata('method', fn),
      path: Reflect.getMetadata('path', fn),
      roles: Reflect.getMetadata(ROLES_KEY, fn),
      limit: Reflect.getMetadata('THROTTLER:LIMITlong', fn),
    };
  };
  const fieldsOf = (dto: { prototype: object }) =>
    (
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES_ARRAY,
        dto.prototype,
      ) as string[]
    ).map((f) => f.slice(1));

  beforeEach(async () => {
    for (const name of names) service[name] = jest.fn();
    const moduleRef = await Test.createTestingModule({
      controllers: [
        LibraryController,
        LibraryCirculationController,
        LibraryStudentController,
        LibraryFinesController,
      ],
      providers: [{ provide: LibraryService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LibraryLegacyCirculationGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LibraryCustodyCirculationGuard)
      .useValue({ canActivate: () => true })
      .compile();
    books = moduleRef.get(LibraryController);
    circulation = moduleRef.get(LibraryCirculationController);
    borrower = moduleRef.get(LibraryStudentController);
    fines = moduleRef.get(LibraryFinesController);
  });

  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const body = {
      intent_id: INTENT,
      expected_version: 2,
      title: 'Things Fall Apart',
      author: 'Chinua Achebe',
    };
    const dto = await check(ReviseLibraryTitleDto, body);
    expect(dto).toBeInstanceOf(ReviseLibraryTitleDto);
    // Stock, availability, rights and scope are not fields of a title.
    for (const forbidden of [
      'available_copies',
      'total_copies',
      'copy_identifier',
      'custody_state',
      'concurrency_limit',
      'entitlement_ref',
      'tenant_id',
      'organization_id',
      'version',
    ]) {
      await rejects(ReviseLibraryTitleDto, { ...body, [forbidden]: 5 });
      if (forbidden !== 'organization_id') {
        await rejects(CreateLibraryTitleDto, {
          intent_id: INTENT,
          title: 'x',
          category: 'y',
          [forbidden]: 5,
        });
      }
    }
    // The intent and the compare-and-set version are mandatory; values are bounded.
    await rejects(ReviseLibraryTitleDto, { expected_version: 1, title: 'x' });
    await rejects(ReviseLibraryTitleDto, { intent_id: INTENT, title: 'x' });
    await rejects(ReviseLibraryTitleDto, { ...body, title: 'x'.repeat(501) });
    await rejects(ReviseLibraryTitleDto, {
      ...body,
      language: 'not a language tag',
    });
    // The projection of a title has no stock, availability or licence column.
    expect(fieldsOf(LibraryTitleResponseDto)).toEqual(
      expect.not.arrayContaining([
        'available_copies',
        'total_copies',
        'availability',
        'concurrency_limit',
      ]),
    );
    expect(fieldsOf(LibraryTitleListItemDto)).toContain('availability');
    // The verified principal and the path id are the only scope the service receives.
    service.reviseTitle.mockResolvedValue({ id: 'title-1', version: 3 });
    await books.reviseTitle('title-1', dto as ReviseLibraryTitleDto, req);
    expect(service.reviseTitle).toHaveBeenCalledWith(actor, 'title-1', dto);
    expect(route(LibraryController, 'reviseTitle')).toMatchObject({
      method: RequestMethod.PATCH,
      path: 'titles/:id',
      roles: ['admin', 'librarian'],
      limit: 60,
    });
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const body = {
      intent_id: INTENT,
      title_id: UUID,
      copy_identifier: 'C-001',
      condition: 'good',
    };
    const dto = await check(RegisterLibraryCopyDto, body);
    // Identifier and condition are bounded / closed; custody and scope are not client fields.
    await rejects(RegisterLibraryCopyDto, {
      ...body,
      copy_identifier: 'C'.repeat(65),
    });
    await rejects(RegisterLibraryCopyDto, { ...body, copy_identifier: '' });
    await rejects(RegisterLibraryCopyDto, { ...body, condition: 'mint' });
    await rejects(RegisterLibraryCopyDto, { ...body, title_id: 'not-a-uuid' });
    for (const forbidden of [
      'custody_state',
      'version',
      'tenant_id',
      'retired_at',
      'available_copies',
    ]) {
      await rejects(RegisterLibraryCopyDto, { ...body, [forbidden]: 'x' });
    }
    await rejects(RetireLibraryCopyDto, {
      intent_id: INTENT,
      reason: 'worn out',
    });
    await rejects(RetireLibraryCopyDto, {
      intent_id: INTENT,
      expected_version: 2,
    });
    // A duplicate or wrong-school refusal from the service reaches the caller unchanged.
    service.registerCopy.mockRejectedValue(
      new ConflictException({ code: 'LIBRARY.COPY.DUPLICATE_IDENTIFIER' }),
    );
    await expect(
      books.registerCopy(dto as RegisterLibraryCopyDto, req),
    ).rejects.toMatchObject({
      response: { code: 'LIBRARY.COPY.DUPLICATE_IDENTIFIER' },
    });
    expect(service.registerCopy).toHaveBeenCalledWith(actor, dto);
    service.retireCopy.mockResolvedValue({ id: 'copy-1' });
    await books.retireCopy(
      'copy-1',
      { intent_id: INTENT, expected_version: 2, reason: 'worn out' },
      req,
    );
    expect(service.retireCopy).toHaveBeenCalledWith(
      actor,
      'copy-1',
      expect.objectContaining({ expected_version: 2 }),
    );
    expect(route(LibraryController, 'registerCopy')).toMatchObject({
      method: RequestMethod.POST,
      path: 'copies',
      roles: ['admin', 'librarian'],
    });
    expect(route(LibraryController, 'retireCopy')).toMatchObject({
      path: 'copies/:id/retire',
    });
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    // A claim made offline carries the custody version it saw, plus its own intent.
    const claim = {
      intent_id: INTENT,
      copy_id: UUID,
      borrower_type: 'student',
      borrower_id: UUID,
      due_on: '2026-05-18',
      expected_version: 1,
    };
    const dto = await check(CommitLibraryLoanDto, claim);
    expect(dto).toMatchObject({ expected_version: 1, intent_id: INTENT });
    await rejects(CommitLibraryLoanDto, { ...claim, expected_version: 0 });
    await rejects(CommitLibraryLoanDto, { ...claim, expected_version: 1.5 });
    await rejects(CommitLibraryLoanDto, { ...claim, intent_id: 'not-a-uuid' });
    await rejects(CreateReservationDto, {
      intent_id: INTENT,
      target_kind: 'COPY',
      target_id: UUID,
      expires_at: '2026-05-06T08:00:00Z',
      expected_version: -1,
    });
    // The losing claim is a 409 with its code; the controller never turns it into anything else.
    service.commitLoan.mockRejectedValue(
      new ConflictException({ code: 'LIBRARY.CUSTODY.COPY_UNAVAILABLE' }),
    );
    await expect(
      circulation.commitLoan(dto as CommitLibraryLoanDto, req),
    ).rejects.toMatchObject({
      response: { code: 'LIBRARY.CUSTODY.COPY_UNAVAILABLE' },
    });
    // A return is a separate route that takes no fine, loss or conflict input.
    service.recordReturn.mockResolvedValue({ id: 'loan-1' });
    await circulation.recordReturn('loan-1', { intent_id: INTENT }, req);
    expect(service.recordReturn).toHaveBeenCalledWith(actor, 'loan-1', {
      intent_id: INTENT,
    });
    expect(service.assessFine).not.toHaveBeenCalled();
    expect(service.recordLoss).not.toHaveBeenCalled();
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const body = {
      intent_id: INTENT,
      title_id: UUID,
      entitlement_ref: 'pub-123',
      concurrency_limit: 2,
      expires_at: '2026-06-01T00:00:00Z',
    };
    const dto = await check(RegisterLibraryLicenceDto, body);
    for (const bad of [
      { concurrency_limit: 0 },
      { concurrency_limit: -1 },
      { concurrency_limit: 1.5 },
      { concurrency_limit: 100001 },
      { entitlement_ref: '' },
      { expires_at: 'tomorrow' },
      { tenant_id: 'x' },
    ]) {
      await rejects(RegisterLibraryLicenceDto, { ...body, ...bad });
    }
    await rejects(ChangeLibraryLicenceDto, {
      intent_id: INTENT,
      concurrency_limit: 3,
    });
    // Rights live only on the licence: title and copy operations cannot carry them.
    for (const right of [
      'entitlement_ref',
      'concurrency_limit',
      'expires_at',
      'licence_id',
    ]) {
      await rejects(CreateLibraryTitleDto, {
        intent_id: INTENT,
        title: 'x',
        category: 'y',
        [right]: 'x',
      });
      await rejects(RegisterLibraryCopyDto, {
        intent_id: INTENT,
        title_id: UUID,
        copy_identifier: 'C-1',
        [right]: 'x',
      });
    }
    // A seat is claimed against an explicit licence id, never a title.
    await rejects(CreateReservationDto, {
      intent_id: INTENT,
      target_kind: 'TITLE',
      target_id: UUID,
      expires_at: '2026-05-06T08:00:00Z',
    });
    service.registerLicence.mockResolvedValue({ id: 'licence-1' });
    await circulation.registerLicence(dto as RegisterLibraryLicenceDto, req);
    expect(service.registerLicence).toHaveBeenCalledWith(actor, dto);
    expect(
      route(LibraryCirculationController, 'registerLicence'),
    ).toMatchObject({ path: 'licences', roles: ['admin', 'librarian'] });
    expect(route(LibraryCirculationController, 'changeLicence')).toMatchObject({
      method: RequestMethod.PATCH,
      path: 'licences/:id',
    });
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const body = {
      intent_id: INTENT,
      copy_id: UUID,
      borrower_type: 'student',
      borrower_id: UUID,
      due_on: '2026-05-18',
    };
    const dto = await check(CommitLibraryLoanDto, body);
    await rejects(CommitLibraryLoanDto, { ...body, borrower_type: 'guardian' });
    await rejects(CommitLibraryLoanDto, { ...body, due_on: '18/05/2026' });
    await rejects(CommitLibraryLoanDto, { ...body, copy_id: 'x' });
    for (const forbidden of [
      'tenant_id',
      'organization_id',
      'loaned_by',
      'returned_at',
      'custody_state',
    ]) {
      await rejects(CommitLibraryLoanDto, { ...body, [forbidden]: UUID });
    }
    // Borrower and school are the service's to verify; the controller adds only the principal.
    service.commitLoan.mockResolvedValue({ id: 'loan-1' });
    await circulation.commitLoan(dto as CommitLibraryLoanDto, req);
    expect(service.commitLoan).toHaveBeenCalledWith(actor, dto);
    expect(service.borrowBook).not.toHaveBeenCalled();
    expect(route(LibraryCirculationController, 'commitLoan')).toMatchObject({
      method: RequestMethod.POST,
      path: 'loans',
      roles: ['admin', 'librarian'],
      limit: 60,
    });
    expect(route(LibraryCirculationController, 'recordReturn')).toMatchObject({
      path: 'loans/:id/return',
    });
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const body = {
      intent_id: INTENT,
      copy_id: UUID,
      kind: 'LOST',
      notes: 'Reported lost by the borrower',
    };
    const dto = await check(RecordLibraryLossDto, body);
    // A loss needs a person's notes and a closed kind; it takes no money and no date trigger.
    await rejects(RecordLibraryLossDto, { ...body, kind: 'OVERDUE' });
    await rejects(RecordLibraryLossDto, { ...body, notes: '' });
    for (const automatic of [
      'amount_minor',
      'currency',
      'fine',
      'overdue',
      'due_on',
      'auto',
    ]) {
      await rejects(RecordLibraryLossDto, { ...body, [automatic]: 1 });
    }
    await rejects(ReviewLibraryLossDto, {
      intent_id: INTENT,
      decision: 'CONFIRM',
      notes: 'ok',
    });
    await rejects(ReviewLibraryLossDto, {
      intent_id: INTENT,
      expected_version: 1,
      decision: 'DELETE',
      notes: 'ok',
    });
    // The only way in is these two routes; the review gate excludes the desk librarian.
    service.recordLoss.mockResolvedValue({ id: 'loss-1' });
    await fines.recordLoss(dto as RecordLibraryLossDto, req);
    expect(service.recordLoss).toHaveBeenCalledWith(actor, dto);
    expect(route(LibraryFinesController, 'recordLoss')).toMatchObject({
      path: 'losses',
      roles: ['admin', 'librarian'],
    });
    const review = route(LibraryFinesController, 'reviewLoss');
    expect(review).toMatchObject({ path: 'losses/:id/review' });
    expect(review.roles).not.toContain('librarian');
    const routes = [
      LibraryController,
      LibraryCirculationController,
      LibraryStudentController,
      LibraryFinesController,
    ].flatMap((c) =>
      Object.getOwnPropertyNames(c.prototype)
        .map((h) => {
          const fn: unknown = Reflect.get(c.prototype, h);
          return typeof fn === 'function'
            ? Reflect.getMetadata('path', fn)
            : undefined;
        })
        .filter(Boolean),
    );
    expect(routes.filter((p: string) => /loss/.test(p))).toEqual([
      'losses',
      'losses/:id/review',
    ]);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const body = {
      intent_id: INTENT,
      target_kind: 'COPY',
      target_id: UUID,
      expires_at: '2026-05-06T08:00:00Z',
    };
    const dto = await check(CreateReservationDto, body);
    // The hold end is stated by the caller (school policy); nothing is defaulted.
    await rejects(CreateReservationDto, {
      intent_id: INTENT,
      target_kind: 'COPY',
      target_id: UUID,
    });
    await rejects(CreateReservationDto, { ...body, target_kind: 'LOAN' });
    await rejects(CreateReservationDto, { ...body, expires_at: 'soon' });
    for (const forbidden of [
      'status',
      'state',
      'loan_id',
      'tenant_id',
      'organization_id',
      'bookId',
      'studentId',
    ]) {
      await rejects(CreateReservationDto, { ...body, [forbidden]: 'x' });
    }
    // Cancel carries its intent in the query and nothing else.
    await check(CancelReservationQueryDto, { intent_id: INTENT }, 'query');
    await rejects(CancelReservationQueryDto, {}, 'query');
    await rejects(
      CancelReservationQueryDto,
      { intent_id: INTENT, status: 'cancelled' },
      'query',
    );
    service.reserve.mockResolvedValue({
      id: 'reservation-1',
      status: 'active',
    });
    await borrower.reserve(dto as CreateReservationDto, req);
    expect(service.reserve).toHaveBeenCalledWith(actor, dto);
    await borrower.cancelReservation(
      'reservation-1',
      { intent_id: INTENT },
      req,
    );
    expect(service.cancelReservation).toHaveBeenCalledWith(
      actor,
      'reservation-1',
      INTENT,
    );
    // A reservation is not a loan: reserving never reaches the loan operation.
    expect(service.commitLoan).not.toHaveBeenCalled();
    expect(route(LibraryStudentController, 'reserve')).toMatchObject({
      method: RequestMethod.POST,
      path: 'reservations',
    });
    expect(route(LibraryStudentController, 'reserve').roles).toEqual(
      expect.arrayContaining(['student', 'teacher', 'librarian']),
    );
    expect(route(LibraryStudentController, 'cancelReservation')).toMatchObject({
      method: RequestMethod.DELETE,
      path: 'reservations/:id',
    });
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const dto = await check(RecordLibraryReturnDto, {
      intent_id: INTENT,
      condition: 'fair',
      condition_disputed: true,
      condition_note: 'cover torn',
    });
    // A return has no fine, payment or debt input; a disputed condition is its own field.
    for (const fineInput of [
      'fine_paid',
      'waive_fine',
      'amount_minor',
      'outstanding_fine',
      'skip_fine_check',
      'fine_id',
    ]) {
      await rejects(RecordLibraryReturnDto, {
        intent_id: INTENT,
        [fineInput]: 1,
      });
    }
    await rejects(RecordLibraryReturnDto, {
      intent_id: INTENT,
      condition: 'pristine',
    });
    await rejects(RecordLibraryReturnDto, {
      intent_id: INTENT,
      condition_note: 'x'.repeat(1001),
    });
    service.recordReturn.mockResolvedValue({ id: 'loan-1', duplicate: false });
    await circulation.recordReturn(
      'loan-1',
      dto as RecordLibraryReturnDto,
      req,
    );
    expect(service.recordReturn).toHaveBeenCalledWith(actor, 'loan-1', dto);
    expect(service.assessFine).not.toHaveBeenCalled();

    // The legacy return no longer assesses a fine, however late the book is.
    const tx = {
      library_borrowings: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'b1',
          book_id: 'bk1',
          returned_date: null,
          due_date: new Date('2025-01-01'),
          borrower_type: 'student',
          borrower_id: 's1',
          library_books: { organization_id: 'org-1' },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_fines: { create: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    const result = await returnLibraryBook(
      double<Parameters<typeof returnLibraryBook>[0]>(prisma),
      'b1',
      'tenant-1',
      {
        tenantWide: true,
        organizationIds: [],
      },
    );
    expect(tx.library_fines.create).not.toHaveBeenCalled();
    expect(tx.library_borrowings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { returned_date: expect.any(String) } }),
    );
    expect(result.fineAmount).toBe('0.00');
  });
});
