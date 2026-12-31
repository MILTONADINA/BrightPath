import { PrismaService } from '../prisma/prisma.service';
import { returnLibraryBook } from './library-return.helper';
import { createAuditedLibraryLoan } from './library-audit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * FR-004 / BP-AUDIT-WRITE-001 + BP-AUDIT-ATOMICITY-001: every protected library
 * mutation writes its audit row on the same transaction client as the effect,
 * and the audit carries opaque identifiers and operation/status values only.
 * A failing audit insert must propagate so the transaction rolls back.
 */
describe('FR-004 library mutations write their audit in the same transaction', () => {
  const tenantWide: ActorOrganizationScope = {
    tenantWide: true,
    organizationIds: [],
  } as ActorOrganizationScope;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- referenced as a type below
  function makeTx(overrides: Record<string, unknown> = {}) {
    return {
      library_fines: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'fine-1',
          borrowing_id: 'loan-1',
          library_borrowings: { library_books: { organization_id: 'org-1' } },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_borrowings: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      ...overrides,
    };
  }

  function makePrisma(tx: ReturnType<typeof makeTx>) {
    return {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (callback: (c: unknown) => unknown) =>
        callback(tx),
      ),
      library_fines: tx.library_fines,
    } as unknown as PrismaService;
  }

  it('a loan and its LibraryBorrowing audit are created by one call on the transaction client', async () => {
    const createLoan = jest.fn().mockResolvedValue({ id: 'loan-9' });
    const auditCreate = jest.fn().mockResolvedValue({});
    const tx = {
      library_borrowings: { create: createLoan },
      audit_logs: { create: auditCreate },
    };

    const loan = await createAuditedLibraryLoan(
      tx,
      {
        book_id: 'book-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        borrowed_date: new Date('2026-11-10'),
        due_date: new Date('2026-11-17'),
        tenant_id: 'tenant-1',
        issued_by: 'librarian-1',
      },
      'org-1',
    );

    expect(loan).toEqual({ id: 'loan-9' });
    expect(auditCreate.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'librarian-1',
        action: 'CREATE',
        resource_type: 'LibraryBorrowing',
        resource_id: 'loan-9',
        school_id: 'org-1',
        changes: { operation: 'loan' },
      }),
    );
    expect(JSON.stringify(auditCreate.mock.calls[0][0])).not.toContain(
      'student-1',
    );
  });

  it('a return writes one audit row carrying the disputed flag and no fine data', async () => {
    const audit = jest.fn().mockResolvedValue({});
    const tx = {
      library_borrowings: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'bor-1',
          book_id: 'b-1',
          returned_date: null,
          due_date: new Date('2026-01-01'),
          library_books: { id: 'b-1', organization_id: 'org-1' },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      library_return_facts: { create: jest.fn().mockResolvedValue({}) },
      audit_logs: { create: audit },
    };
    const prisma = makePrisma(tx as unknown as ReturnType<typeof makeTx>);

    await returnLibraryBook(
      prisma,
      'bor-1',
      'tenant-1',
      tenantWide,
      'librarian-1',
      true,
    );

    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'librarian-1',
        resource_type: 'LibraryBorrowing',
        resource_id: 'bor-1',
        school_id: 'org-1',
        changes: { operation: 'return', conditionDisputed: true },
      }),
    );
    expect(JSON.stringify(audit.mock.calls[0][0])).not.toMatch(/fine/i);
  });

  it('feature 23 BP-AUDIT-WRITE-001 FR-004 a return and its audit commit together, a failing audit insert rolls the return back, and the audit holds only opaque identifiers', async () => {
    const committed: string[] = [];
    const buildTx = (auditCreate: jest.Mock) => {
      const staged: string[] = [];
      return {
        staged,
        tx: {
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'bor-9',
              book_id: 'b-9',
              returned_date: null,
              due_date: new Date('2026-01-01'),
              borrower_id: 'student-secret-name',
              library_books: { id: 'b-9', organization_id: 'org-1' },
            }),
            updateMany: jest.fn(async () => {
              staged.push('borrowing.closed');
              return { count: 1 };
            }),
          },
          library_return_facts: {
            create: jest.fn(async () => {
              staged.push('return.fact');
              return {};
            }),
          },
          audit_logs: { create: auditCreate },
        },
      };
    };
    const run = (auditCreate: jest.Mock) => {
      const { tx, staged } = buildTx(auditCreate);
      const prisma = {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        // A transaction commits its staged writes only when the callback resolves.
        $transaction: jest.fn(async (callback: (c: unknown) => unknown) => {
          const result = await callback(tx);
          committed.push(...staged);
          return result;
        }),
      } as unknown as PrismaService;
      return returnLibraryBook(
        prisma,
        'bor-9',
        'tenant-1',
        tenantWide,
        'librarian-1',
        true,
      );
    };

    const failing = jest.fn().mockRejectedValue(new Error('audit store down'));
    await expect(run(failing)).rejects.toThrow('audit store down');
    expect(failing).toHaveBeenCalledTimes(1);
    expect(committed).toEqual([]);

    const ok = jest.fn().mockResolvedValue({});
    await run(ok);
    expect(committed).toEqual(['borrowing.closed', 'return.fact']);
    expect(ok).toHaveBeenCalledTimes(1);
    const payload = ok.mock.calls[0][0].data;
    expect(payload).toEqual(
      expect.objectContaining({
        resource_id: 'bor-9',
        school_id: 'org-1',
        status: 'success',
        changes: { operation: 'return', conditionDisputed: true },
      }),
    );
    expect(JSON.stringify(payload)).not.toContain('student-secret-name');
  });
});
