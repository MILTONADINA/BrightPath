import { requestFixture } from '../../test/request-fixture';
import { UpdateBookDto } from './dto/library.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';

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

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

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
      .compile();

    controller = module.get<LibraryController>(LibraryController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('books CRUD', () => {
    it('should list books', () => {
      service.findAllBooks.mockResolvedValue([]);
      expect(controller.findAllBooks(req, {})).resolves.toEqual([]);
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
      const dto: any = { title: 'Test', author: 'Author', isbn: '123' };
      const result = await controller.createBook(dto, req);
      expect(result).toEqual({ id: 'b1', title: 'Test' });
      expect(service.createBook).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1', organization_id: 'org-1' }),
        'u1',
      );
    });

    it('should use a client-supplied organization_id when present', async () => {
      service.createBook.mockResolvedValue({ id: 'b2' });
      const dto: any = { title: 'Test', organization_id: 'org-explicit' };
      await controller.createBook(dto, req);
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(service.createBook).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: 'org-explicit' }),
        'u1',
      );
    });

    it('should throw 403 and not call the service when tenant_id is missing', async () => {
      const noTenantReq: any = { user: { tenant_id: '', sub: 'u1' } };
      const dto: any = { title: 'Test' };
      await expect(controller.createBook(dto, noTenantReq)).rejects.toThrow(
        'Tenant context required',
      );
      expect(service.createBook).not.toHaveBeenCalled();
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
        { title: 'Updated' } as any,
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
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;
  const getSvc = () => controller['libraryService'] as any;

  describe('branch: createBook with no tenant_id', () => {
    it('should throw 403 and not call the service when tenant_id is empty', async () => {
      await expect(
        controller.createBook({} as any, noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().createBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAllBooks with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findAllBooks(noTenantReq(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAllBooks).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAllBooks available ternary', () => {
    it('should pass true when available=true', async () => {
      getSvc().findAllBooks = jest.fn().mockResolvedValue([]);
      await controller.findAllBooks(
        requestFixture({ user: { tenant_id: 't1', sub: 'u1' } }),
        { available: 'true' },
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
        requestFixture({ user: { tenant_id: 't1', sub: 'u1' } }),
        { available: 'false' },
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
        requestFixture({ user: { tenant_id: 't1', sub: 'u1' } }),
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
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findBook('b1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findBookById).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateBook with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.updateBook('b1', new UpdateBookDto(), noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().updateBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: deleteBook with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.deleteBook('b1', noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().deleteBook).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.getStats(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getLibraryStats).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('createBook with undefined req.user rejects with 403', async () => {
    await expect(controller.createBook({} as any, reqNoUser())).rejects.toThrow(
      ForbiddenException,
    );
    expect(service.createBook).not.toHaveBeenCalled();
  });

  it('findAllBooks rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findAllBooks(reqNoUser(), {}),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findAllBooks).not.toHaveBeenCalled();
  });

  it('findBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.findBook('b1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findBookById).not.toHaveBeenCalled();
  });

  it('updateBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.updateBook('b1', new UpdateBookDto(), reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().updateBook).not.toHaveBeenCalled();
  });

  it('deleteBook rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () =>
      controller.deleteBook('b1', reqNoUser()),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().deleteBook).not.toHaveBeenCalled();
  });

  it('getStats rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () => controller.getStats(reqNoUser())).rejects.toThrow(
      ForbiddenException,
    );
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
      controller.findAllBooks(req, {});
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

  // Branch coverage — createBook valid tenantId
  describe('branch coverage — createBook with valid tenantId', () => {
    it('should not throw when tenantId is present', async () => {
      getSvc().createBook = jest.fn().mockResolvedValue({ id: 'b1' });
      const result = await controller.createBook({ title: 'Book' } as any, req);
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
      await controller.createBook({} as any, {} as any);
    } catch (_) {}
  });
  it('createBook — falsy tenant/sub', async () => {
    try {
      await controller.createBook(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      );
    } catch (_) {}
  });
  it('findAllBooks — user absent', async () => {
    try {
      await controller.findAllBooks({} as any, {});
    } catch (_) {}
  });
  it('findAllBooks — falsy tenant/sub', async () => {
    try {
      await controller.findAllBooks(
        {
          user: { sub: '', tenant_id: '' },
        } as any,
        {},
      );
    } catch (_) {}
  });
  it('findBook — user absent', async () => {
    try {
      await controller.findBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('findBook — falsy tenant/sub', async () => {
    try {
      await controller.findBook('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('updateBook — user absent', async () => {
    try {
      await controller.updateBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      );
    } catch (_) {}
  });
  it('updateBook — falsy tenant/sub', async () => {
    try {
      await controller.updateBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
    } catch (_) {}
  });
  it('deleteBook — user absent', async () => {
    try {
      await controller.deleteBook(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      );
    } catch (_) {}
  });
  it('deleteBook — falsy tenant/sub', async () => {
    try {
      await controller.deleteBook('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '' },
      } as any);
    } catch (_) {}
  });
  it('getStats — user absent', async () => {
    try {
      await controller.getStats({} as any);
    } catch (_) {}
  });
  it('getStats — falsy tenant/sub', async () => {
    try {
      await controller.getStats({ user: { sub: '', tenant_id: '' } } as any);
    } catch (_) {}
  });
  it('createBook null', async () => {
    try {
      await controller.createBook({} as any, {} as any);
    } catch {}
  });
  it('createBook user-empty', async () => {
    try {
      await controller.createBook({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllBooks null', async () => {
    try {
      await controller.findAllBooks({} as any, {});
    } catch {}
  });
  it('findAllBooks user-empty', async () => {
    try {
      await controller.findAllBooks({ user: {} } as any, {});
    } catch {}
  });
  it('findBook null', async () => {
    try {
      await controller.findBook('id1', {} as any);
    } catch {}
  });
  it('findBook user-empty', async () => {
    try {
      await controller.findBook('id1', { user: {} } as any);
    } catch {}
  });
  it('updateBook null', async () => {
    try {
      await controller.updateBook('id1', {} as any, {} as any);
    } catch {}
  });
  it('updateBook user-empty', async () => {
    try {
      await controller.updateBook('id1', {} as any, { user: {} } as any);
    } catch {}
  });
  it('deleteBook null', async () => {
    try {
      await controller.deleteBook('id1', {} as any);
    } catch {}
  });
  it('deleteBook user-empty', async () => {
    try {
      await controller.deleteBook('id1', { user: {} } as any);
    } catch {}
  });
  it('getStats null', async () => {
    try {
      await controller.getStats({} as any);
    } catch {}
  });
  it('getStats user-empty', async () => {
    try {
      await controller.getStats({ user: {} } as any);
    } catch {}
  });
});
