import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertDocumentSchoolScope } from './document-school-scope.helper';
import {
  DOCUMENT_READ_ROLES,
  DOCUMENT_WRITE_ROLES,
} from './documents-write.roles';

const DOC = {
  uploaded_by: 'u9',
  related_entity_type: 'student',
  related_entity_id: 'stu-a',
};

function client(
  rows: { role: string; organization_id: string | null }[],
  school: string | null | 'missing' = 'org-a',
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          school === 'missing' ? null : { organization_id: school },
        ),
    },
  } as unknown as Prisma.TransactionClient;
}

const run = (
  prisma: Prisma.TransactionClient,
  doc = DOC,
  caps: readonly string[] = DOCUMENT_READ_ROLES,
  actor = 'u1',
) => assertDocumentSchoolScope(prisma, 't1', actor, doc, caps);

describe('assertDocumentSchoolScope', () => {
  it('passes a role row filed under the owning school', async () => {
    await expect(
      run(client([{ role: 'registrar', organization_id: 'org-a' }])),
    ).resolves.toBeUndefined();
  });

  it('refuses a role row filed under another school', async () => {
    await expect(
      run(client([{ role: 'registrar', organization_id: 'org-b' }])),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('passes a tenant-wide role row without resolving the record', async () => {
    const prisma = client([{ role: 'admin', organization_id: null }]);
    await run(prisma);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('lets only a row that grants the capability donate its school', async () => {
    // TEACHER@org-a reads, but cannot write: HOD@org-b is the only write row.
    const rows = [
      { role: 'teacher', organization_id: 'org-a' },
      { role: 'hod', organization_id: 'org-b' },
    ];
    await expect(run(client(rows))).resolves.toBeUndefined();
    await expect(
      run(client(rows), DOC, DOCUMENT_WRITE_ROLES),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a caller with no row that grants the capability', async () => {
    await expect(
      run(client([{ role: 'student', organization_id: null }])),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a school-scoped caller when the record or its school is unresolved', async () => {
    const rows = [{ role: 'registrar', organization_id: 'org-a' }];
    await expect(run(client(rows, 'missing'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(run(client(rows, null))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('keeps the uploader and unlabelled documents reachable', async () => {
    const other = client([{ role: 'registrar', organization_id: 'org-b' }]);
    await expect(run(other, DOC, DOCUMENT_READ_ROLES, 'u9')).resolves.toBe(
      undefined,
    );
    await expect(
      run(other, { uploaded_by: 'u9', related_entity_type: null }),
    ).resolves.toBeUndefined();
  });
});
