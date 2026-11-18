import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { returnLibraryBook } from './library-return.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-021 (BP-LIBRARY-FINE-ASSESS-001 / legacy fine retirement): the legacy fine
 * routes stay denied until a fine policy is released (LB-07), and no return
 * creates a fine. Re-pointing fines onto the finance ledger is FR-015 and is not
 * proven here.
 */
const TENANT = 'tenant-fr021';
const SCHOOL = 'org-fr021';
const LOAN = 'loan-fr021';
const COPY = 'copy-fr021';

describe('FR-021 the legacy fine routes are denied and a return creates no fine', () => {
  it('FR-021 the fines controller runs the release gate first on every route and denies with 404 LIBRARY_NOT_RELEASED', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      LibraryFinesController,
    ) as unknown[];

    expect(guards[0]).toBe(LibraryReleaseGuard);
    expect(guards).toEqual([...LIBRARY_ROUTE_GUARDS]);

    let thrown: unknown;
    try {
      new LibraryReleaseGuard().canActivate();
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(NotFoundException);
    expect((thrown as NotFoundException).getResponse()).toEqual({
      statusCode: 404,
      code: 'LIBRARY_NOT_RELEASED',
      message: 'Not found',
    });
  });

  it('FR-021 a return of an overdue copy loan writes no fine row and returns no fine amount', async () => {
    const loan: Record<string, unknown> = {
      id: LOAN,
      tenant_id: TENANT,
      book_id: null,
      copy_id: COPY,
      returned_date: null,
      due_date: new Date('2026-10-01'),
      fine_amount: null,
    };
    const copy: Record<string, unknown> = {
      id: COPY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      condition: 'good',
      status: 'available',
      custody_version: 2,
    };
    const created: unknown[] = [];
    // The transaction has no library_fines delegate: a return that tried to
    // create a fine would throw instead of passing.
    const tx = {
      library_borrowings: {
        findFirst: jest.fn(async () => ({
          ...loan,
          library_books: null,
          library_copies: copy,
        })),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            Object.assign(loan, data);
            return { count: 1 };
          },
        ),
      },
      library_copies: {
        findFirst: jest.fn(async () => ({ ...copy })),
        updateMany: jest.fn(async () => {
          copy.custody_version = 3;
          return { count: 1 };
        }),
      },
      library_copy_custody: { create: jest.fn(async () => ({})) },
      library_return_facts: {
        create: jest.fn(async ({ data }: { data: unknown }) => {
          created.push(data);
          return data;
        }),
        findFirst: jest.fn(async () => null),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    const result = await returnLibraryBook(
      prisma as unknown as PrismaService,
      LOAN,
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL] },
      'user-fr021',
    );

    expect(result).not.toHaveProperty('fine_amount');
    expect(result).not.toHaveProperty('fine');
    expect(created).toHaveLength(1);
    expect(created[0]).not.toHaveProperty('fine_amount');
  });
});
