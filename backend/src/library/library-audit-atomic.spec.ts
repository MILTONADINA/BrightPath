import { PrismaService } from '../prisma/prisma.service';
import {
  markLibraryFinePaid,
  markLibraryFineWaived,
} from './library-fine-transitions.helper';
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

  it('waiver audit uses the decision-maker, the fine id and no reason text', async () => {
    const tx = makeTx();
    const prisma = makePrisma(tx);

    await markLibraryFineWaived(
      prisma,
      'fine-1',
      'tenant-1',
      'confidential hardship detail',
      'librarian-1',
      tenantWide,
    );

    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    const { data } = tx.audit_logs.create.mock.calls[0][0];
    expect(data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'librarian-1',
        action: 'UPDATE',
        resource_type: 'LibraryFine',
        resource_id: 'fine-1',
        school_id: 'org-1',
        changes: { operation: 'waive', status: 'waived' },
        status: 'success',
      }),
    );
    expect(JSON.stringify(data)).not.toContain('confidential');
  });

  it('a failing audit insert rejects the fine payment instead of leaving it unaudited', async () => {
    const tx = makeTx({
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error('audit down')),
      },
    });
    const prisma = makePrisma(tx);

    await expect(
      markLibraryFinePaid(
        prisma,
        'fine-1',
        'tenant-1',
        tenantWide,
        'librarian-1',
      ),
    ).rejects.toThrow('audit down');
    expect(tx.library_borrowings.updateMany).toHaveBeenCalledTimes(1);
  });

  it('payment audit names the paying actor and the fine resource on the transaction client', async () => {
    const tx = makeTx();
    const prisma = makePrisma(tx);

    await markLibraryFinePaid(
      prisma,
      'fine-1',
      'tenant-1',
      tenantWide,
      'librarian-1',
    );

    expect(tx.audit_logs.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        user_id: 'librarian-1',
        resource_type: 'LibraryFine',
        resource_id: 'fine-1',
        changes: { operation: 'pay', status: 'paid' },
      }),
    );
  });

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
});
