import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertDocumentSchoolScope } from './document-school-scope.helper';
import {
  DOCUMENT_READ_ROLES,
  DOCUMENT_WRITE_ROLES,
} from './documents-write.roles';
import { double } from '../../test/support/test-double';

const DOC = {
  uploaded_by: 'u9',
  related_entity_type: 'student',
  related_entity_id: 'stu-a',
};

function client(
  rows: { role: string; organization_id: string | null }[],
  school: string | null | 'missing' = 'org-a',
  extra: Record<string, unknown> = {},
) {
  return double<Prisma.TransactionClient>({
    ...extra,
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          school === 'missing' ? null : { organization_id: school },
        ),
    },
  });
}

const run = (
  prisma: Prisma.TransactionClient,
  doc = DOC,
  caps: readonly string[] = DOCUMENT_READ_ROLES,
  actor = 'u1',
  access: 'read' | 'write' = 'read',
) => assertDocumentSchoolScope(prisma, 't1', actor, doc, caps, access);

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
      run(client(rows), DOC, DOCUMENT_WRITE_ROLES, 'u1', 'write'),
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

  it('keeps the uploader and unlabelled documents readable', async () => {
    const other = client([{ role: 'registrar', organization_id: 'org-b' }]);
    await expect(run(other, DOC, DOCUMENT_READ_ROLES, 'u9')).resolves.toBe(
      undefined,
    );
    await expect(
      run(other, { uploaded_by: 'u9', related_entity_type: null }),
    ).resolves.toBeUndefined();
  });

  describe('write access (CTO R-LL5 item 3)', () => {
    const W = DOCUMENT_WRITE_ROLES;
    const write = (
      prisma: Prisma.TransactionClient,
      doc: Parameters<typeof run>[1],
      actor = 'u1',
    ) => run(prisma, doc, W, actor, 'write');
    const none = { uploaded_by: 'u9' };
    const hod = (org: string | null) => [{ role: 'hod', organization_id: org }];

    it('refuses a school-scoped writer on an unlabelled document they did not upload', async () => {
      await expect(write(client(hod('org-a')), none)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(
        write(client(hod('org-b')), {
          uploaded_by: 'u9',
          related_entity_type: null,
          related_entity_id: null,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('still lets the uploader write their own unlabelled document', async () => {
      await expect(
        write(client(hod('org-b')), none, 'u9'),
      ).resolves.toBeUndefined();
    });

    it('lets a tenant-wide actor write an unlabelled document', async () => {
      await expect(write(client(hod(null)), none)).resolves.toBeUndefined();
    });

    it('refuses a school-scoped writer on a course (catalogue) document', async () => {
      const course = { ...DOC, related_entity_type: 'course' };
      const prisma = client(hod('org-a'), 'org-a', {
        courses: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-a' }) },
      });
      await expect(write(prisma, course)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      // ...while the same document stays readable to that caller.
      await expect(
        run(prisma, course, DOCUMENT_READ_ROLES),
      ).resolves.toBeUndefined();
    });

    it('treats a half-labelled row as unresolved on read and write', async () => {
      const half = { uploaded_by: 'u9', related_entity_type: 'student' };
      const reg = client([{ role: 'registrar', organization_id: 'org-a' }]);
      await expect(run(reg, half)).rejects.toBeInstanceOf(NotFoundException);
      await expect(write(reg, half)).rejects.toBeInstanceOf(NotFoundException);
      const noType = { uploaded_by: 'u9', related_entity_id: 'stu-a' };
      await expect(run(reg, noType)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('every related-record type resolves its own school', () => {
    const dept = (organization_id: string | null) => ({
      departments: { organization_id },
    });
    const registrarA = [{ role: 'registrar', organization_id: 'org-a' }];
    const full = (over: Record<string, unknown>) =>
      client(registrarA, 'org-a', over);
    const of = (type: string) => ({
      uploaded_by: 'u9',
      related_entity_type: type,
      related_entity_id: 'x1',
    });
    const one = (row: unknown) => ({
      findFirst: jest.fn().mockResolvedValue(row),
    });

    it.each([
      [
        'class',
        'classes',
        { organization_id: 'org-a' },
        { organization_id: 'org-b' },
      ],
      ['subject', 'subjects', dept('org-a'), dept('org-b')],
      [
        'assignment',
        'lms_assignments',
        { classes: { organization_id: 'org-a' }, subjects: null },
        { classes: { organization_id: 'org-b' }, subjects: dept('org-a') },
      ],
      [
        'assignment',
        'lms_assignments',
        { classes: null, subjects: dept('org-a') },
        { classes: null, subjects: dept('org-b') },
      ],
    ])(
      '%s (%s): passes its own school, refuses another',
      async (type, model, own, other) => {
        await expect(
          run(full({ [model]: one(own) }), of(type)),
        ).resolves.toBeUndefined();
        await expect(
          run(full({ [model]: one(other) }), of(type)),
        ).rejects.toBeInstanceOf(NotFoundException);
      },
    );

    it('refuses a class, subject or assignment with no resolvable school', async () => {
      const cases: [string, string, unknown][] = [
        ['class', 'classes', { organization_id: null }],
        ['subject', 'subjects', dept(null)],
        ['assignment', 'lms_assignments', { classes: null, subjects: null }],
      ];
      for (const [type, model, row] of cases) {
        await expect(
          run(full({ [model]: one(row) }), of(type)),
        ).rejects.toBeInstanceOf(NotFoundException);
      }
    });

    it('lets a school-scoped caller reach an existing course, and 404s a missing one', async () => {
      await expect(
        run(full({ courses: one({ id: 'x1' }) }), of('course')),
      ).resolves.toBeUndefined();
      await expect(
        run(full({ courses: one(null) }), of('course')),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses an unknown related_entity_type', async () => {
      await expect(run(full({}), of('invoice'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
