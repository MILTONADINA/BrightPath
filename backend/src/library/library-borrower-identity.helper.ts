import { PrismaService } from '../prisma/prisma.service';

export interface LibraryBorrowerIdentity {
  id: string;
  type: 'student' | 'staff';
  name: string;
  identifier: string;
  email: string | null;
  phone: string | null;
}

interface BorrowingRow {
  borrower_id: string;
  borrower_type: string;
  library_books: { organization_id: string } | null;
}

function uniqueIds(rows: readonly BorrowingRow[], type: 'student' | 'staff') {
  return [
    ...new Set(
      rows
        .filter((row) => row.borrower_type === type)
        .map((row) => row.borrower_id),
    ),
  ];
}

/**
 * Resolve the polymorphic library borrower without trusting borrower_id alone.
 * Every lookup is tenant-scoped and the identity must belong to the borrowing
 * book's organization before it is projected into the response.
 */
export async function attachLibraryBorrowerIdentities<T extends BorrowingRow>(
  prisma: PrismaService,
  tenantId: string,
  rows: readonly T[],
): Promise<Array<T & { borrower: LibraryBorrowerIdentity | null }>> {
  const studentIds = uniqueIds(rows, 'student');
  const staffIds = uniqueIds(rows, 'staff');
  const organizationIds = [
    ...new Set(
      rows.flatMap((row) =>
        row.library_books ? [row.library_books.organization_id] : [],
      ),
    ),
  ];

  const [students, staff] = await Promise.all([
    studentIds.length
      ? prisma.students.findMany({
          where: {
            tenant_id: tenantId,
            id: { in: studentIds },
            organization_id: { in: organizationIds },
            deleted_at: null,
          },
          take: studentIds.length,
          select: {
            id: true,
            organization_id: true,
            first_name: true,
            middle_name: true,
            last_name: true,
            admission_number: true,
            guardian_email: true,
            guardian_phone: true,
            profiles: { select: { email: true, phone: true } },
          },
        })
      : Promise.resolve([]),
    staffIds.length
      ? prisma.staff.findMany({
          where: {
            tenant_id: tenantId,
            id: { in: staffIds },
            organization_id: { in: organizationIds },
            deleted_at: null,
          },
          take: staffIds.length,
          select: {
            id: true,
            organization_id: true,
            staff_number: true,
            phone: true,
            profiles: { select: { full_name: true, email: true, phone: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const identities = new Map<string, LibraryBorrowerIdentity>();
  for (const student of students) {
    identities.set(`student:${student.id}:${student.organization_id}`, {
      id: student.id,
      type: 'student',
      name: [student.first_name, student.middle_name, student.last_name]
        .filter(Boolean)
        .join(' '),
      identifier: student.admission_number,
      email: student.profiles?.email ?? student.guardian_email ?? null,
      phone: student.profiles?.phone ?? student.guardian_phone ?? null,
    });
  }
  for (const employee of staff) {
    identities.set(`staff:${employee.id}:${employee.organization_id}`, {
      id: employee.id,
      type: 'staff',
      name: employee.profiles?.full_name ?? '',
      identifier: employee.staff_number,
      email: employee.profiles?.email ?? null,
      phone: employee.phone || employee.profiles?.phone || null,
    });
  }

  return rows.map((row) => ({
    ...row,
    borrower:
      row.library_books &&
      (row.borrower_type === 'student' || row.borrower_type === 'staff')
        ? (identities.get(
            `${row.borrower_type}:${row.borrower_id}:${row.library_books.organization_id}`,
          ) ?? null)
        : null,
  }));
}
