import { attachLibraryBorrowerIdentities } from './library-borrower-identity.helper';

describe('attachLibraryBorrowerIdentities', () => {
  const prisma = {
    students: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.students.findMany.mockResolvedValue([]);
    prisma.staff.findMany.mockResolvedValue([]);
  });

  it('projects tenant-scoped student and staff identity without exposing UUID stand-ins', async () => {
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-1',
        organization_id: 'org-1',
        first_name: 'Amina',
        middle_name: null,
        last_name: 'Otieno',
        admission_number: 'ADM-7',
        guardian_email: 'guardian@example.test',
        guardian_phone: '+254700000001',
        profiles: null,
      },
    ]);
    prisma.staff.findMany.mockResolvedValue([
      {
        id: 'staff-1',
        organization_id: 'org-1',
        staff_number: 'ST-2',
        phone: '+254700000002',
        profiles: {
          full_name: 'Mr Kamau',
          email: 'kamau@example.test',
          phone: null,
        },
      },
    ]);

    const rows = await attachLibraryBorrowerIdentities(prisma, 'tenant-1', [
      {
        borrower_id: 'student-1',
        borrower_type: 'student',
        library_books: { organization_id: 'org-1' },
      },
      {
        borrower_id: 'staff-1',
        borrower_type: 'staff',
        library_books: { organization_id: 'org-1' },
      },
    ]);

    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          id: { in: ['student-1'] },
          organization_id: { in: ['org-1'] },
          deleted_at: null,
        },
      }),
    );
    expect(rows[0].borrower).toEqual(
      expect.objectContaining({
        name: 'Amina Otieno',
        identifier: 'ADM-7',
        email: 'guardian@example.test',
      }),
    );
    expect(rows[1].borrower).toEqual(
      expect.objectContaining({
        name: 'Mr Kamau',
        identifier: 'ST-2',
        phone: '+254700000002',
      }),
    );
  });

  it('does not attach an identity from another organization or for an unknown type', async () => {
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-1',
        organization_id: 'org-2',
        first_name: 'Wrong',
        middle_name: null,
        last_name: 'School',
        admission_number: 'X',
        guardian_email: null,
        guardian_phone: null,
        profiles: null,
      },
    ]);

    const rows = await attachLibraryBorrowerIdentities(prisma, 'tenant-1', [
      {
        borrower_id: 'student-1',
        borrower_type: 'student',
        library_books: { organization_id: 'org-1' },
      },
      {
        borrower_id: 'other-1',
        borrower_type: 'guardian',
        library_books: { organization_id: 'org-1' },
      },
    ]);

    expect(rows.map((row) => row.borrower)).toEqual([null, null]);
    expect(prisma.staff.findMany).not.toHaveBeenCalled();
  });

  it('scopes the staff lookup to the borrowing books organizations at query level', async () => {
    await attachLibraryBorrowerIdentities(prisma, 'tenant-1', [
      {
        borrower_id: 'staff-1',
        borrower_type: 'staff',
        library_books: { organization_id: 'org-1' },
      },
    ]);

    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
        }),
      }),
    );
  });
});
