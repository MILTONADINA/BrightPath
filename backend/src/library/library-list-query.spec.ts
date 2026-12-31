import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  LibraryBookListQueryDto,
  LibraryBorrowingListQueryDto,
  LibraryFineListQueryDto,
  LibraryStudentListQueryDto,
} from './dto/library-list-query.dto';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryFinesController } from './library-fines.controller';

/**
 * FR-002 (BP-GLOBAL-AC-002): the existing library list routes validate their
 * query strings through the same ValidationPipe options the app installs
 * (app-setup.ts: whitelist, forbidNonWhitelisted, transform), so invalid,
 * oversized or unknown query input is rejected before any Prisma read.
 */
const appPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function queryPipe<T>(metatype: new () => T, raw: Record<string, unknown>) {
  return appPipe.transform(raw, { type: 'query', metatype });
}

describe('feature 23 FR-002 BP-GLOBAL-AC-002 library list query DTOs', () => {
  it('accepts a bounded book filter and passes it through', async () => {
    const q = await queryPipe(LibraryBookListQueryDto, {
      category: 'textbook',
      available: 'true',
      search: 'algebra',
    });
    expect(q).toBeInstanceOf(LibraryBookListQueryDto);
    expect(q.category).toBe('textbook');
  });

  it('rejects an oversized book search and an unknown query key', async () => {
    await expect(
      queryPipe(LibraryBookListQueryDto, { search: 'a'.repeat(201) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      queryPipe(LibraryBookListQueryDto, { limit: '5000' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a non-enumerated availability value', async () => {
    await expect(
      queryPipe(LibraryBookListQueryDto, { available: 'maybe' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects non-UUID and out-of-vocabulary borrowing filters', async () => {
    await expect(
      queryPipe(LibraryBorrowingListQueryDto, { borrowerId: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      queryPipe(LibraryBorrowingListQueryDto, { borrowerType: 'parent' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      queryPipe(LibraryBorrowingListQueryDto, { status: 'lost' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a non-UUID student filter on reservation and fine lists', async () => {
    await expect(
      queryPipe(LibraryStudentListQueryDto, { studentId: '1; DROP TABLE' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      queryPipe(LibraryFineListQueryDto, { status: 'settled' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('wires the validated DTO into the real book list route', async () => {
    const service = { findAllBooks: jest.fn().mockResolvedValue([]) };
    const controller = new LibraryController(service as never, {} as never);
    const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;
    const query = await queryPipe(LibraryBookListQueryDto, {
      available: 'false',
      category: 'fiction',
    });
    await controller.findAllBooks(req, query);
    expect(service.findAllBooks).toHaveBeenCalledWith('t1', 'u1', {
      category: 'fiction',
      available: false,
      search: undefined,
    });
  });

  it('wires the validated DTO into the real borrowing and reservation routes', async () => {
    const libraryService = {
      findBorrowings: jest.fn().mockResolvedValue([]),
      findReservations: jest.fn().mockResolvedValue([]),
    };
    const controller = new LibraryCirculationController(
      libraryService as never,
      {} as never,
    );
    const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;
    const borrowQuery = await queryPipe(LibraryBorrowingListQueryDto, {
      borrowerId: '11111111-2222-4333-8444-555555555555',
      status: 'overdue',
    });
    await controller.findBorrowings(req, borrowQuery);
    expect(libraryService.findBorrowings).toHaveBeenCalledWith(
      't1',
      'u1',
      expect.objectContaining({
        borrowerId: '11111111-2222-4333-8444-555555555555',
        status: 'overdue',
      }),
    );
    const reservationQuery = await queryPipe(LibraryStudentListQueryDto, {});
    await controller.findReservations(req, reservationQuery);
    expect(libraryService.findReservations).toHaveBeenCalledWith(
      't1',
      'u1',
      undefined,
    );
  });

  it('wires the validated DTO into the real fines route', async () => {
    const service = { findFines: jest.fn().mockResolvedValue([]) };
    const controller = new LibraryFinesController(service as never);
    const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;
    const query = await queryPipe(LibraryFineListQueryDto, { status: 'paid' });
    await controller.findFines(req, query);
    expect(service.findFines).toHaveBeenCalledWith('t1', 'u1', {
      studentId: undefined,
      status: 'paid',
    });
  });
});
