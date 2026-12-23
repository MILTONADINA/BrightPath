import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LibraryBooksService } from './library-books.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBookDto } from './dto/library.dto';

/**
 * FR-011 / BP-LIBRARY-CATALOGUE-001 and BP-LIBRARY-CATALOGUE-AC-001: a title
 * edit writes bibliographic fields only. It creates or changes no copy count,
 * reservation or loan row, so existing references keep pointing at the same
 * title id.
 */
describe('FR-011 BP-LIBRARY-CATALOGUE-AC-001 title edit is bibliographic only', () => {
  let service: LibraryBooksService;
  let prisma: {
    library_books: { update: jest.Mock };
    library_borrowings: { update: jest.Mock; create: jest.Mock };
    library_reservations: { updateMany: jest.Mock; create: jest.Mock };
    user_roles: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      library_books: {
        update: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: 'title-1', ...data }),
          ),
      },
      library_borrowings: { update: jest.fn(), create: jest.fn() },
      library_reservations: { updateMany: jest.fn(), create: jest.fn() },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ organization_id: 'org-1' }]),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<LibraryBooksService>(LibraryBooksService);
  });

  it('edits the title of a book with an active loan and reservation without touching copies, loans or reservations', async () => {
    const result = await service.updateBook('title-1', 'tenant-1', 'actor-1', {
      title: 'Revised Title',
      author: 'Revised Author',
    });

    expect(result).toEqual(
      expect.objectContaining({ id: 'title-1', title: 'Revised Title' }),
    );
    expect(prisma.library_books.update).toHaveBeenCalledTimes(1);
    const { where, data } = prisma.library_books.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'title-1', tenant_id: 'tenant-1' });
    expect(data).not.toHaveProperty('total_copies');
    expect(data).not.toHaveProperty('available_copies');
    expect(data).not.toHaveProperty('tenant_id');
    expect(data).not.toHaveProperty('organization_id');
    expect(prisma.library_borrowings.update).not.toHaveBeenCalled();
    expect(prisma.library_borrowings.create).not.toHaveBeenCalled();
    expect(prisma.library_reservations.create).not.toHaveBeenCalled();
    expect(prisma.library_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a copy counter write at the service boundary with no row change', async () => {
    await expect(
      service.updateBook('title-1', 'tenant-1', 'actor-1', {
        total_copies: 50,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateBook('title-1', 'tenant-1', 'actor-1', {
        available_copies: 50,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.library_books.update).not.toHaveBeenCalled();
  });

  it('rejects copy counters at the request DTO boundary (forbidNonWhitelisted)', async () => {
    const dto = plainToInstance(UpdateBookDto, {
      title: 'Revised Title',
      total_copies: 50,
      available_copies: 50,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const properties = errors.map((e) => e.property).sort();
    expect(properties).toEqual(['available_copies', 'total_copies']);
  });
});
