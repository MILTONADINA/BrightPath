/**
 * INV-TENANCY-013: a learner batch may target only a class section of the
 * batch's own school. A section belongs to a school only through its class
 * (class_sections.class_id -> classes.organization_id). A tenant-wide grade
 * level (organization_id NULL) must not let a sibling school's section through,
 * and a section with no class belongs to no school.
 */
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import {
  GRADE,
  OTHER_SCHOOL,
  SCHOOL,
  SECTION,
  TENANT,
  YEAR,
  itemContext,
  itemTx,
  rosterItem,
  validationPrisma,
} from './learner-batch.spec-helper';
import { LEARNER_BATCH_ITEM_CODES } from './learner-batch.constants';

const SIBLING_SECTION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLASSLESS_SECTION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** Every section uses the same tenant-wide grade; only the class's school differs. */
const SECTIONS = [
  {
    id: SECTION,
    grade_level_id: GRADE,
    class: { tenant_id: TENANT, organization_id: SCHOOL },
  },
  {
    id: SIBLING_SECTION,
    grade_level_id: GRADE,
    class: { tenant_id: TENANT, organization_id: OTHER_SCHOOL },
  },
  { id: CLASSLESS_SECTION, grade_level_id: GRADE, class: null },
];

interface SectionWhere {
  id: { in: string[] };
  tenant_id: string;
  classes?: { tenant_id?: string; organization_id?: string };
}

/** A class_sections double that honours the id and `classes` predicates it is given. */
function sectionTable() {
  return jest.fn(async ({ where }: { where: SectionWhere }) =>
    SECTIONS.filter((s) => {
      if (!where.id.in.includes(s.id) || where.tenant_id !== TENANT)
        return false;
      const wanted = where.classes;
      if (!wanted) return true;
      if (!s.class) return false;
      return (
        (wanted.tenant_id === undefined ||
          wanted.tenant_id === s.class.tenant_id) &&
        (wanted.organization_id === undefined ||
          wanted.organization_id === s.class.organization_id)
      );
    }).map(({ id, grade_level_id }) => ({ id, grade_level_id })),
  );
}

const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  academicYearId: YEAR,
};

describe('INV-TENANCY-013 learner batch target section must belong to the batch school', () => {
  it('INV-TENANCY-013 validation admits a section whose class is in the batch school', async () => {
    const prisma = validationPrisma();
    prisma.class_sections.findMany = sectionTable();
    const [finding] = await validateLearnerBatchItems(prisma as never, scope, [
      rosterItem(1),
    ]);
    expect(finding.validation_code).not.toBe(
      LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
    );
  });

  it('INV-TENANCY-013 validation rejects a sibling-school section reached through a tenant-wide grade', async () => {
    const prisma = validationPrisma();
    prisma.class_sections.findMany = sectionTable();
    const [finding] = await validateLearnerBatchItems(prisma as never, scope, [
      rosterItem(1, { class_section_id: SIBLING_SECTION }),
    ]);
    expect(finding.validation_code).toBe(
      LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
    );
    expect(finding.outcome).toBe('rejected');
  });

  it('INV-TENANCY-013 validation rejects a section that has no class (it belongs to no school)', async () => {
    const prisma = validationPrisma();
    prisma.class_sections.findMany = sectionTable();
    const [finding] = await validateLearnerBatchItems(prisma as never, scope, [
      rosterItem(1, { class_section_id: CLASSLESS_SECTION }),
    ]);
    expect(finding.validation_code).toBe(
      LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
    );
  });

  it('INV-TENANCY-013 the commit-time section lock joins the class and binds the batch school', async () => {
    const tx = itemTx();
    await commitLearnerBatchItem(tx as never, itemContext(), 0);
    const lock = (
      tx.$queryRaw.mock.calls as Array<
        [{ strings: string[]; values: unknown[] }]
      >
    ).find(([query]) =>
      query.strings.join('?').includes('FROM public.class_sections'),
    );
    expect(lock).toBeDefined();
    const [query] = lock!;
    const sql = query.strings.join('?').replace(/\s+/g, ' ');
    expect(sql).toContain('JOIN public.classes c ON c.id = cs.class_id');
    expect(sql).toContain('FOR UPDATE OF cs');
    /** The value bound immediately after the SQL fragment ending with `column = `. */
    const boundTo = (column: string) => {
      const i = query.strings.findIndex((part) =>
        part.replace(/\s+/g, ' ').trimEnd().endsWith(`${column} =`),
      );
      expect(i).toBeGreaterThanOrEqual(0);
      return query.values[i];
    };
    expect(boundTo('c.organization_id')).toBe(SCHOOL);
    expect(boundTo('c.tenant_id')).toBe(TENANT);
    expect(boundTo('cs.tenant_id')).toBe(TENANT);
    expect(boundTo('cs.id')).toBe(SECTION);
  });

  it('INV-TENANCY-013 a sibling-school section (no row from the school-joined lock) is rejected at commit', async () => {
    const tx = itemTx();
    tx.$queryRaw.mockResolvedValue([]);
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('rejected');
  });
});
