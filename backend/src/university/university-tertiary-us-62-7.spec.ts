// Spec: features/feature-62-institution-model.md US-62.7 scenarios
// "Faculty drafts are idempotent, versioned and grant nothing" (BP-TERTIARY-FACULTY-VERSION-AC-001)
// "Department versions follow the structure model and preserve references" (BP-TERTIARY-DEPARTMENT-VERSION-AC-001)
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import {
  DEPARTMENT,
  FACULTY,
  GROUP_ROOT,
  SCHOOL_A,
  allowAllGrants,
  expectCode,
  facultyVersionRow,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

/** An in-memory faculty_versions table honouring the identity + intent keys. */
function facultyTable() {
  const prisma = tertiaryPrisma();
  const rows: ReturnType<typeof facultyVersionRow>[] = [];
  prisma.faculties.findFirst.mockResolvedValue({
    id: FACULTY,
    organization_id: SCHOOL_A,
  });
  prisma.faculty_versions.findFirst.mockImplementation(({ where, orderBy }) => {
    const match = rows.filter((r) =>
      Object.entries(where).every(
        ([k, v]) => (r as Record<string, unknown>)[k] === v,
      ),
    );
    if (orderBy) match.sort((a, b) => b.version_no - a.version_no);
    return Promise.resolve(match[0] ?? null);
  });
  prisma.faculty_versions.create.mockImplementation(({ data }) => {
    if (
      rows.some(
        (r) =>
          r.version_no === data.version_no || r.intent_id === data.intent_id,
      )
    )
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
    const row = facultyVersionRow({ ...data, id: intent(8000 + rows.length) });
    rows.push(row);
    return Promise.resolve(row);
  });
  return { prisma, rows };
}

describe('US-62.7 faculty and department structure as immutable versions', () => {
  it('a draft created and retried after response loss is ONE draft with stable identity and version', async () => {
    const { prisma, rows } = facultyTable();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    const dto = {
      intent_id: intent(1),
      faculty_name: 'Science',
      faculty_code: 'SCI',
    };
    const first = await service.createDraft(
      tertiaryContext([SCHOOL_A]),
      FACULTY,
      dto,
    );
    const retry = await service.createDraft(
      tertiaryContext([SCHOOL_A]),
      FACULTY,
      dto,
    );
    expect(retry).toEqual(first);
    expect(rows).toHaveLength(1);
    expect(first).toMatchObject({ stable_id: FACULTY, version_no: 1 });
  });

  it('two concurrent supersessions of one base produce one ordered version and one explicit conflict', async () => {
    const { prisma, rows } = facultyTable();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    const base = await service.createDraft(
      tertiaryContext([SCHOOL_A]),
      FACULTY,
      { intent_id: intent(1), faculty_name: 'Science', faculty_code: 'SCI' },
    );
    const winner = await service.createDraft(
      tertiaryContext([SCHOOL_A]),
      FACULTY,
      {
        intent_id: intent(2),
        base_version_id: base.id,
        faculty_name: 'Sciences',
        faculty_code: 'SCI',
      },
    );
    expect(winner.version_no).toBe(2);
    await expectCode(
      service.createDraft(tertiaryContext([SCHOOL_A]), FACULTY, {
        intent_id: intent(3),
        base_version_id: base.id,
        faculty_name: 'Natural Sciences',
        faculty_code: 'SCI',
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(rows.map((r) => r.version_no)).toEqual([1, 2]);
  });

  it('a group-root operational scope is refused', async () => {
    const { prisma } = facultyTable();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    await expect(
      service.createDraft(tertiaryContext([GROUP_ROOT]), FACULTY, {
        intent_id: intent(4),
        faculty_name: 'X',
        faculty_code: 'X',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a rename leaves published programme references and the dean untouched; publication is separate', async () => {
    const { prisma, rows } = facultyTable();
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
    );
    await service.createDraft(tertiaryContext([SCHOOL_A]), FACULTY, {
      intent_id: intent(5),
      faculty_name: 'Renamed',
      faculty_code: 'SCI',
    });
    expect(rows[0].publication_state).toBe('draft');
    expect(prisma.faculties.update).not.toHaveBeenCalled();
    expect(prisma.faculty_versions.updateMany).not.toHaveBeenCalled();
  });

  it('department: the flat model omits a faculty, invalid parents refuse before commit, and retry returns one draft', async () => {
    const prisma = tertiaryPrisma();
    prisma.academic_departments.findFirst.mockResolvedValue({
      id: DEPARTMENT,
      faculties: { organization_id: SCHOOL_A },
    });
    const created = {
      id: intent(8500),
      created_at: new Date(),
      publication_state: 'draft',
      published_at: null,
    };
    prisma.department_versions.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...created, ...data }),
    );
    const rules = {
      currentRule: jest
        .fn()
        .mockResolvedValue({
          model: 'flat',
          allowDepartmentNesting: false,
          ruleRef: 'r1',
        }),
    };
    const service = new UniversityDepartmentVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      rules,
    );
    const dto = {
      intent_id: intent(6),
      department_name: 'Computing',
      department_code: 'CS',
    };
    const draft = await service.createDraft(
      tertiaryContext([SCHOOL_A]),
      DEPARTMENT,
      dto,
    );
    expect(draft).toMatchObject({
      structure_model: 'flat',
      faculty_version_id: null,
      authority_effect: 'none',
    });

    prisma.department_versions.findFirst.mockResolvedValueOnce({
      ...created,
      ...prisma.department_versions.create.mock.calls[0][0].data,
    });
    await expect(
      service.createDraft(tertiaryContext([SCHOOL_A]), DEPARTMENT, dto),
    ).resolves.toMatchObject({ id: intent(8500) });
    expect(prisma.department_versions.create).toHaveBeenCalledTimes(1);

    await expect(
      service.createDraft(tertiaryContext([SCHOOL_A]), DEPARTMENT, {
        ...dto,
        intent_id: intent(7),
        parent_department_version_id: intent(8600),
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'nesting_not_allowed' },
      }),
    });
    expect(prisma.department_versions.create).toHaveBeenCalledTimes(1);
  });
});
