import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { double, emptyDouble } from '../../test/support/test-double';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryService } from './library.service';

/**
 * A missing tenant must be a 403 on every library controller route that reads
 * it: never coerced to '' and forwarded to a service-role Prisma query.
 */
// The routes take the plain Express request or the role-scoped one.
type TestRequest = Request & RoleScopedRequest;

describe('library controllers require a tenant', () => {
  const service = new Proxy(
    {},
    { get: () => jest.fn().mockResolvedValue({}) },
  ) as LibraryService;
  const books = new LibraryController(service);
  const circulation = new LibraryCirculationController(service);
  const fines = new LibraryFinesController(service);
  const student = new LibraryStudentController(service);

  const uuid = 'a0000000-0000-4000-8000-0000000000aa';
  const body = <T extends object>(): T => emptyDouble<T>();

  const routes = (req: TestRequest): Array<[string, () => unknown]> => [
    ['books.create', () => books.createBook(body(), req)],
    ['books.list', () => books.findAllBooks(req)],
    ['books.get', () => books.findBook(uuid, req)],
    ['books.update', () => books.updateBook(uuid, body(), req)],
    ['books.delete', () => books.deleteBook(uuid, req)],
    ['books.stats', () => books.getStats(req)],
    ['titles.create', () => books.createTitle(body(), req)],
    ['titles.revise', () => books.reviseTitle(uuid, body(), req)],
    ['copies.register', () => books.registerCopy(body(), req)],
    ['copies.retire', () => books.retireCopy(uuid, body(), req)],
    ['circulation.borrow', () => circulation.borrowBook(body(), req)],
    ['circulation.return', () => circulation.returnBook(uuid, req)],
    ['circulation.list', () => circulation.findBorrowings(req)],
    ['loans.commit', () => circulation.commitLoan(body(), req)],
    ['loans.return', () => circulation.recordReturn(uuid, body(), req)],
    ['licences.register', () => circulation.registerLicence(body(), req)],
    ['licences.change', () => circulation.changeLicence(uuid, body(), req)],
    ['fines.list', () => fines.findFines(req)],
    ['fines.assess', () => fines.assessFine(body(), req)],
    ['fines.appeal', () => fines.fileAppeal(uuid, body(), req)],
    ['fines.decide', () => fines.decideAppeal(uuid, body(), req)],
    ['losses.record', () => fines.recordLoss(body(), req)],
    ['losses.review', () => fines.reviewLoss(uuid, body(), req)],
    ['student.borrowings', () => student.findStudentBorrowings(uuid, req)],
    ['student.titles', () => student.listTitles({}, req)],
    ['student.reserve', () => student.reserve(body(), req)],
    [
      'student.cancel',
      () => student.cancelReservation(uuid, { intent_id: 'i' }, req),
    ],
    ['student.reservations', () => student.findReservations({}, req)],
  ];

  describe.each([
    ['absent user', {}],
    ['missing tenant', { user: { sub: 'u1' } }],
    ['null tenant', { user: { sub: 'u1', tenant_id: null } }],
    ['empty tenant', { user: { sub: 'u1', tenant_id: '' } }],
  ])('%s', (_label, request) => {
    const req = Object.assign(double<TestRequest>({}), request);
    it.each(routes(req))('%s is refused with 403', async (_route, invoke) => {
      let thrown: unknown;
      try {
        await invoke();
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ForbiddenException);
      expect((thrown as ForbiddenException).getStatus()).toBe(403);
      expect((thrown as ForbiddenException).message).toBe(
        'Tenant context required',
      );
    });
  });
});
