// Spec: features/feature-62-institution-model.md FR-017 (BP-TERTIARY-DEPARTMENT-VERSION-001).
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import {
  NoAcademicStructureRules,
  type AcademicStructureRule,
} from './university-tertiary-ports';
import {
  DEPARTMENT,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);
const FACULTY_V = intent(7001);
const PARENT_V = intent(7002);

const rules = (rule: AcademicStructureRule | null) => ({
  currentRule: jest.fn().mockResolvedValue(rule),
});
const flat: AcademicStructureRule = {
  model: 'flat',
  allowDepartmentNesting: false,
  ruleRef: 'rule-flat-v1',
};
const parented: AcademicStructureRule = {
  model: 'parented',
  allowDepartmentNesting: true,
  ruleRef: 'rule-parented-v3',
};

function setup(rule: AcademicStructureRule | null) {
  const prisma = tertiaryPrisma();
  prisma.academic_departments.findFirst.mockResolvedValue({
    id: DEPARTMENT,
    faculties: { organization_id: SCHOOL_A },
  });
  prisma.department_versions.create.mockImplementation(({ data }) =>
    Promise.resolve({
      id: intent(7100),
      created_at: new Date(),
      publication_state: 'draft',
      published_at: null,
      ...data,
    }),
  );
  const service = new UniversityDepartmentVersionsService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    rules(rule),
  );
  return { prisma, service };
}

const body = (overrides = {}) => ({
  intent_id: intent(1),
  department_name: 'Computing',
  department_code: 'CS',
  ...overrides,
});

describe('FR-017 department versions follow the institution structure rule', () => {
  it('without an academic-structure rule version the operation stays refused (deny by default)', async () => {
    const prisma = tertiaryPrisma();
    prisma.academic_departments.findFirst.mockResolvedValue({
      id: DEPARTMENT,
      faculties: { organization_id: SCHOOL_A },
    });
    const service = new UniversityDepartmentVersionsService(
      prisma as unknown as PrismaService,
      allowAllGrants(),
      new NoAcademicStructureRules(),
    );
    await expectCode(
      service.createDraft(ctx, DEPARTMENT, body()),
      'TERTIARY.STRUCTURE.RULE_MISSING',
    );
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
  });

  it('a flat model may omit a faculty and records the rule it was created under', async () => {
    const { prisma, service } = setup(flat);
    const view = await service.createDraft(ctx, DEPARTMENT, body());
    expect(prisma.department_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        structure_model: 'flat',
        structure_rule_ref: 'rule-flat-v1',
        faculty_version_id: null,
        tenant_id: TENANT,
      }),
    });
    expect(view.authority_effect).toBe('none');
  });

  it('a parented model refuses a department without its faculty version', async () => {
    const { prisma, service } = setup(parented);
    await expectCode(
      service.createDraft(ctx, DEPARTMENT, body()),
      'TERTIARY.STRUCTURE.INVALID',
    );
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
  });

  it('a faculty version of another school is refused before commit', async () => {
    const { prisma, service } = setup(parented);
    // the leaf-predicated faculty_versions lookup finds nothing in school A
    await expect(
      service.createDraft(
        ctx,
        DEPARTMENT,
        body({ faculty_version_id: FACULTY_V }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'cross_school_parent' },
      }),
    });
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
  });

  it('a stale faculty parent (not the current published version) is refused', async () => {
    const { prisma, service } = setup(parented);
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce({ id: FACULTY_V, stable_id: 'fac' })
      .mockResolvedValueOnce({ id: intent(7009) });
    await expect(
      service.createDraft(
        ctx,
        DEPARTMENT,
        body({ faculty_version_id: FACULTY_V }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'stale_parent' },
      }),
    });
  });

  it('nesting is refused where the rule disallows it', async () => {
    const { service } = setup(flat);
    await expect(
      service.createDraft(
        ctx,
        DEPARTMENT,
        body({ parent_department_version_id: PARENT_V }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'nesting_not_allowed' },
      }),
    });
  });

  it('a department cannot be nested under itself, and a trigger-detected cycle is a refusal', async () => {
    const { prisma, service } = setup(parented);
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce({ id: FACULTY_V, stable_id: 'fac' })
      .mockResolvedValueOnce({ id: FACULTY_V });
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(null) // replay
      .mockResolvedValueOnce(null) // head
      .mockResolvedValueOnce({ id: PARENT_V, stable_id: DEPARTMENT });
    await expect(
      service.createDraft(
        ctx,
        DEPARTMENT,
        body({
          faculty_version_id: FACULTY_V,
          parent_department_version_id: PARENT_V,
        }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ details: { reason: 'cycle' } }),
    });

    const second = setup(flat);
    second.prisma.department_versions.create.mockRejectedValue(
      new Error('new row violates check constraint (23514) cycle'),
    );
    await expect(
      second.service.createDraft(ctx, DEPARTMENT, body()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ details: { reason: 'cycle' } }),
    });
  });

  it('a move is a new linked version; the legacy department row is never rewritten', async () => {
    const { prisma, service } = setup(flat);
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: intent(7100), version_no: 1 });
    await service.createDraft(
      ctx,
      DEPARTMENT,
      body({
        intent_id: intent(2),
        base_version_id: intent(7100),
        department_name: 'Computer Science',
      }),
    );
    expect(prisma.department_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version_no: 2,
        supersedes_id: intent(7100),
      }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'department.version.moved' }),
    });
    expect(prisma.academic_departments.update).not.toHaveBeenCalled();
  });
});
