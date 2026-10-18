import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { double } from '../../test/support/test-double';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryService } from './library.service';

describe('legacy library circulation requires a tenant', () => {
  const service = {
    borrowBook: jest.fn(),
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
  };
  const controller = new LibraryCirculationController(
    double<LibraryService>(service),
  );
  const borrow = {
    bookId: 'book-1',
    borrowerId: 'student-1',
    borrowerType: 'student' as const,
    dueDate: '2026-10-30',
  };

  beforeEach(() => jest.clearAllMocks());

  describe.each([
    ['absent user', {}],
    ['missing tenant', { user: { sub: 'u1' } }],
    ['null tenant', { user: { sub: 'u1', tenant_id: null } }],
    ['empty tenant', { user: { sub: 'u1', tenant_id: '' } }],
  ])('%s', (_label, request) => {
    const req = Object.assign(double<Request>({}), request);
    it.each([
      ['borrow', () => controller.borrowBook(borrow, req)],
      ['return', () => controller.returnBook('loan-1', req)],
      ['list', () => controller.findBorrowings(req)],
    ])('refuses %s with 403 before any service call', (_operation, invoke) => {
      expect(invoke).toThrow(ForbiddenException);
      expect(invoke).toThrow('Tenant context required');
      try {
        invoke();
      } catch (error) {
        expect(error).toBeInstanceOf(ForbiddenException);
        if (error instanceof ForbiddenException)
          expect(error.getStatus()).toBe(403);
      }
      for (const method of Object.values(service)) {
        expect(method).not.toHaveBeenCalled();
      }
    });
  });

  it('forwards a present tenant unchanged', () => {
    const req = double<Request>({ user: { sub: 'u1', tenant_id: 't1' } });
    controller.borrowBook(borrow, req);
    controller.returnBook('loan-1', req);
    controller.findBorrowings(req);
    expect(service.borrowBook).toHaveBeenCalledWith({
      ...borrow,
      tenantId: 't1',
      issuedBy: 'u1',
    });
    expect(service.returnBook).toHaveBeenCalledWith('loan-1', 't1', 'u1');
    expect(service.findBorrowings).toHaveBeenCalledWith(
      't1',
      'u1',
      expect.any(Object),
    );
  });
});
