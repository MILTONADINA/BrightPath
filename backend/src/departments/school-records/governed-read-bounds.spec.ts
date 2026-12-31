/**
 * INV-TRUTH-004 at the governed record readers: every read is bounded, and a
 * row on a later page still counts. These reads decide what is in force and
 * which legacy row wins (feature 62 SR-004, SR-005, SR-006), so a silent cut
 * would revive a superseded record or duplicate a legacy one.
 */
import { PayloadTooLargeException } from '@nestjs/common';
import { governedAssignments } from '../../hod/subject-assignments/subject-assignment.readers';
import { governedSubjectStaffIds } from '../../hod/subject-assignments/subject-assignment.readers';
import { governedDefinitions } from '../../institution/services/milestone-definitions/milestone-definition.readers';
import { governedMemberships } from './department-membership.readers';
import { everyRow } from './every-row.helper';
import { fakeDb } from './school-record-fake-db.spec-helper';
import { inForceRecords } from './school-record-in-force.helper';
import { W, uuid } from './school-record-world.spec-helper';

const PAGE = 1000;
const PAST = new Date('2026-01-01T00:00:00.000Z');
/** Ids sort by number, so `FIRST` is on page one and `LAST` is beyond it. */
const FIRST = 100_000;
const LAST = 999_999;

type Fake = ReturnType<typeof fakeDb>;

/** Published versions, each `[id number, record key, extra columns]`. */
function publish(
  tables: Fake['tables'],
  family: string,
  versions: Array<[number, string, object?]>,
) {
  tables.school_record_versions = versions.map(([n, record_key, extra]) => ({
    id: uuid(n),
    tenant_id: W.tenant,
    organization_id: W.schoolA,
    family,
    record_key,
    version_no: 1,
    ends: false,
    effective_from: PAST,
    ...extra,
  }));
  tables.school_record_publications = versions.map(([n]) => ({
    version_id: uuid(n),
    published_at: PAST,
  }));
}

/** One page of other records, so anything numbered `LAST` is read second. */
const filler = (extra?: object): Array<[number, string, object?]> =>
  Array.from({ length: PAGE }, (_, i) => [
    200_000 + i,
    uuid(400_000 + i),
    extra,
  ]);

const activeStaff = (id: string) => ({
  id,
  tenant_id: W.tenant,
  organization_id: W.schoolA,
  deleted_at: null,
});

describe('governed readers stay complete over more than one page', () => {
  it('takes the newest version of a key even when it is on a later page', async () => {
    const { prisma, tables } = fakeDb();
    publish(tables, 'staff_department', [
      [FIRST, 'target', { ends: false }],
      ...filler({ ends: false }),
      [LAST, 'target', { version_no: 2, ends: true }],
    ]);
    const read = jest.spyOn(prisma.school_record_versions, 'findMany');
    const rows = await inForceRecords(prisma, {
      tenantId: W.tenant,
      family: 'staff_department',
    });
    expect(rows).toHaveLength(PAGE + 1);
    expect(rows.find((r) => r.record_key === 'target')).toMatchObject({
      version_no: 2,
      ends: true,
    });
    expect(read.mock.calls.map(([args]) => args?.take)).toEqual([PAGE, PAGE]);
  });

  it('lets a legacy membership on a later page win over the governed one', async () => {
    const { prisma, tables } = fakeDb();
    publish(tables, 'staff_department', [
      [
        FIRST,
        `${W.member}:${W.deptA}`,
        { staff_id: W.member, department_id: W.deptA },
      ],
    ]);
    tables.staff = [activeStaff(W.member)];
    const legacy = (n: number, department_id: string) => ({
      id: uuid(n),
      tenant_id: W.tenant,
      staff_id: W.member,
      department_id,
    });
    tables.staff_departments = [
      ...Array.from({ length: PAGE }, (_, i) =>
        legacy(300_000 + i, uuid(500_000 + i)),
      ),
      legacy(LAST, W.deptA),
    ];
    const read = jest.spyOn(prisma.staff_departments, 'findMany');
    await expect(
      governedMemberships(prisma, { tenantId: W.tenant }),
    ).resolves.toEqual([]);
    expect(read.mock.calls.map(([args]) => args?.take)).toEqual([PAGE, PAGE]);
  });

  it('lets a legacy assignment on a later page win over the governed one', async () => {
    const { prisma, tables } = fakeDb();
    publish(tables, 'staff_subject_assignment', [
      [
        FIRST,
        `${W.member}:${W.subject}:-:-`,
        { staff_id: W.member, subject_id: W.subject },
      ],
    ]);
    tables.staff = [activeStaff(W.member)];
    const legacy = (n: number, subject_id: string) => ({
      id: uuid(n),
      tenant_id: W.tenant,
      staff_id: W.member,
      subject_id,
      class_id: null,
      academic_year_id: null,
    });
    tables.staff_subject_assignments = [
      ...Array.from({ length: PAGE }, (_, i) =>
        legacy(300_000 + i, uuid(500_000 + i)),
      ),
      legacy(LAST, W.subject),
    ];
    const read = jest.spyOn(prisma.staff_subject_assignments, 'findMany');
    await expect(governedAssignments(prisma, W.tenant)).resolves.toEqual([]);
    expect(read.mock.calls.map(([args]) => args?.take)).toEqual([PAGE, PAGE]);
  });

  it('keeps a milestone governed when its series is on a later page', async () => {
    const { prisma, tables } = fakeDb();
    publish(tables, 'developmental_milestone', [
      ...filler(),
      [LAST, W.milestoneLegacy],
    ]);
    const read = jest.spyOn(prisma.school_record_versions, 'findMany');
    const { ids, current } = await governedDefinitions(prisma, W.tenant);
    expect(ids).toHaveLength(PAGE + 1);
    expect(ids).toContain(W.milestoneLegacy);
    expect(current.has(W.milestoneLegacy)).toBe(true);
    expect(read.mock.calls.map(([args]) => args?.take)).toEqual(
      Array(4).fill(PAGE),
    );
  });

  it('refuses a read past the materialisation ceiling instead of cutting it', async () => {
    const full = Array.from({ length: PAGE }, (_, i) => ({ id: uuid(i) }));
    let pages = 0;
    // 201 full pages are 201,000 rows, over the shared 200,000-row ceiling.
    await expect(
      everyRow('Endless read', () =>
        Promise.resolve(pages++ < 201 ? full : []),
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(pages).toBe(201);
  });

  it('bounds each read by id to the number of ids asked for', async () => {
    const { prisma, tables } = fakeDb();
    const people = [W.member, W.drafter];
    publish(
      tables,
      'staff_subject_assignment',
      people.map((staff_id, i) => [
        FIRST + i,
        `${staff_id}:${W.subject}:-:-`,
        { staff_id, subject_id: W.subject },
      ]),
    );
    tables.staff = people.map(activeStaff);
    tables.subjects = [
      { id: W.subject, tenant_id: W.tenant, department_id: W.deptA },
    ];
    const staff = jest.spyOn(prisma.staff, 'findMany');
    const subjects = jest.spyOn(prisma.subjects, 'findMany');
    await expect(
      governedSubjectStaffIds(prisma, W.tenant, W.deptA),
    ).resolves.toEqual(expect.arrayContaining(people));
    expect(staff.mock.calls.map(([args]) => args?.take)).toEqual([2]);
    expect(subjects.mock.calls.map(([args]) => args?.take)).toEqual([2]);
  });

  it('bounds the staff read of the governed memberships to its ids', async () => {
    const { prisma, tables } = fakeDb();
    const people = [W.member, W.drafter];
    publish(
      tables,
      'staff_department',
      people.map((staff_id, i) => [
        FIRST + i,
        `${staff_id}:${W.deptA}`,
        { staff_id, department_id: W.deptA },
      ]),
    );
    tables.staff = people.map(activeStaff);
    const staff = jest.spyOn(prisma.staff, 'findMany');
    await expect(
      governedMemberships(prisma, { tenantId: W.tenant }),
    ).resolves.toHaveLength(2);
    expect(staff.mock.calls.map(([args]) => args?.take)).toEqual([2]);
  });
});
