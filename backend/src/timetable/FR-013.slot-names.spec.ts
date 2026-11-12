import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTimetableSlotNames,
  withTimetableSlotNames,
} from './timetable-version-slot-names.helper';
import { TimetableVersionViewService } from './timetable-version-view.service';
import {
  ACTOR,
  makePrisma,
  ORG,
  PERIOD,
  PUBLISHED_ROW,
  SCOPE,
  SLOT,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

/*
 * FR-013 / US-89.6: each slot of GET /timetables/current carries nullable
 * subject_name and room_name for screen-reader labels ("Mathematics, Room 4, 08:00 to
 * 08:40"). Names come from one batched read per table predicated on tenant AND school;
 * a name outside the caller's school is null, never the foreign name.
 */

const OTHER_TENANT = '00000000-0000-4000-8000-0000000000a2';
const OTHER_ORG = '00000000-0000-4000-8000-0000000000b2';
const MATHS = SLOT.subject_id;
const FOREIGN_SUBJECT = '00000000-0000-4000-8000-000000000602';
const TENANT_WIDE_SUBJECT = '00000000-0000-4000-8000-000000000603';
const ROOM_4 = SLOT.room_id;
const FOREIGN_ROOM = '00000000-0000-4000-8000-000000000702';
const UNSCHOOLED_ROOM = '00000000-0000-4000-8000-000000000703';

/* In-memory tables that hold rows of other schools and tenants. */
const SUBJECTS = [
  { id: MATHS, tenant_id: TENANT, name: 'Mathematics', dept_org: ORG },
  {
    id: FOREIGN_SUBJECT,
    tenant_id: TENANT,
    name: 'Secret',
    dept_org: OTHER_ORG,
  },
  {
    id: TENANT_WIDE_SUBJECT,
    tenant_id: TENANT,
    name: 'Assembly',
    dept_org: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000604',
    tenant_id: OTHER_TENANT,
    name: 'Elsewhere',
    dept_org: null,
  },
];
const FACILITIES = [
  { id: ROOM_4, tenant_id: TENANT, organization_id: ORG, name: 'Room 4' },
  {
    id: FOREIGN_ROOM,
    tenant_id: TENANT,
    organization_id: OTHER_ORG,
    name: 'Lab B',
  },
  {
    id: UNSCHOOLED_ROOM,
    tenant_id: TENANT,
    organization_id: null,
    name: 'Hall',
  },
];

type SubjectWhere = {
  id: { in: string[] };
  tenant_id: string;
  OR: (
    | { department_id: null }
    | { departments: { tenant_id: string; organization_id: string } }
  )[];
};
type FacilityWhere = {
  id: { in: string[] };
  tenant_id: string;
  organization_id: string;
};

function subjectQuery(args: { where: SubjectWhere }) {
  const deptBranch = args.where.OR.find((b) => 'departments' in b) as
    { departments: { organization_id: string } } | undefined;
  const allowsTenantWide = args.where.OR.some((b) => 'department_id' in b);
  return Promise.resolve(
    SUBJECTS.filter(
      (s) =>
        args.where.id.in.includes(s.id) &&
        s.tenant_id === args.where.tenant_id &&
        ((s.dept_org === null && allowsTenantWide) ||
          s.dept_org === deptBranch?.departments.organization_id),
    ).map(({ id, name }) => ({ id, name })),
  );
}

function facilityQuery(args: { where: FacilityWhere }) {
  return Promise.resolve(
    FACILITIES.filter(
      (f) =>
        args.where.id.in.includes(f.id) &&
        f.tenant_id === args.where.tenant_id &&
        f.organization_id === args.where.organization_id,
    ).map(({ id, name }) => ({ id, name })),
  );
}

function namesPrisma() {
  const prisma = makePrisma();
  prisma.subjects = { findMany: jest.fn(subjectQuery) };
  prisma.facilities = { findMany: jest.fn(facilityQuery) };
  return prisma;
}

async function buildView(slots: Record<string, unknown>[]) {
  const prisma = namesPrisma();
  prisma.terms.findFirst.mockImplementation(
    (args: { where: { is_current?: boolean } }) =>
      Promise.resolve(
        args.where.is_current
          ? { id: PERIOD }
          : {
              start_date: new Date('2026-09-01T00:00:00Z'),
              end_date: new Date('2026-12-15T00:00:00Z'),
            },
      ),
  );
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
    pointer_version: 2,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
  prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
  prisma.timetable_version_slots.findMany.mockResolvedValue(slots);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionViewService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionViewService) };
}

describe('FR-013 / US-89.6 current view slots carry school-scoped display names', () => {
  it('FR-013 labels a slot with its subject and room names for a screen reader', async () => {
    const { service } = await buildView([SLOT]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
    });
    const [slot] = view.slots;
    expect(slot).toMatchObject({
      subject_id: MATHS,
      subject_name: 'Mathematics',
      room_id: ROOM_4,
      room_name: 'Room 4',
      local_start: '08:00',
      local_end: '08:40',
    });
    const label = `${slot.subject_name}, ${slot.room_name}, ${slot.local_start} to ${slot.local_end}`;
    expect(label).toBe('Mathematics, Room 4, 08:00 to 08:40');
  });

  it('FR-013 a subject or room of another school comes back null, never the foreign name', async () => {
    const { service } = await buildView([
      {
        ...SLOT,
        slot_no: 2,
        subject_id: FOREIGN_SUBJECT,
        room_id: FOREIGN_ROOM,
      },
      { ...SLOT, slot_no: 3, room_id: UNSCHOOLED_ROOM },
    ]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
    });
    expect(view.slots[0]).toMatchObject({
      subject_name: null,
      room_name: null,
    });
    expect(view.slots[1]).toMatchObject({
      subject_name: 'Mathematics',
      room_name: null,
    });
    const body = JSON.stringify(view);
    expect(body).not.toContain('Secret');
    expect(body).not.toContain('Lab B');
    expect(body).not.toContain('Hall');
  });

  it('FR-013 a slot with no room has a null room name and no facility lookup', async () => {
    const { service, prisma } = await buildView([{ ...SLOT, room_id: null }]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
    });
    expect(view.slots[0]).toMatchObject({ room_id: null, room_name: null });
    expect(prisma.facilities.findMany).not.toHaveBeenCalled();
  });

  it('FR-013 resolves a whole page with one batched read per table, predicated on tenant and school', async () => {
    const page = Array.from({ length: 30 }, (_, i) => ({
      ...SLOT,
      slot_no: i + 1,
      subject_id: i % 2 ? MATHS : TENANT_WIDE_SUBJECT,
    }));
    const { service, prisma } = await buildView(page);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
      limit: 50,
    });
    expect(prisma.subjects.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.facilities.findMany).toHaveBeenCalledTimes(1);
    const subjectArgs = prisma.subjects.findMany.mock.calls[0][0];
    expect(subjectArgs.where.tenant_id).toBe(TENANT);
    expect(subjectArgs.where.id.in.sort()).toEqual(
      [MATHS, TENANT_WIDE_SUBJECT].sort(),
    );
    expect(subjectArgs.where.OR).toContainEqual({
      departments: { tenant_id: TENANT, organization_id: ORG },
    });
    expect(subjectArgs.take).toBe(2);
    expect(prisma.facilities.findMany.mock.calls[0][0]).toMatchObject({
      where: { id: { in: [ROOM_4] }, tenant_id: TENANT, organization_id: ORG },
      take: 1,
    });
    expect(view.slots.map((s) => s.subject_name)).toEqual(
      page.map((_, i) => (i % 2 ? 'Mathematics' : 'Assembly')),
    );
  });

  it('FR-013 an empty page reads no names', async () => {
    const prisma = namesPrisma();
    const names = await resolveTimetableSlotNames(
      prisma as unknown as PrismaService,
      TENANT,
      ORG,
      [],
    );
    expect(names.subjects.size).toBe(0);
    expect(names.rooms.size).toBe(0);
    expect(prisma.subjects.findMany).not.toHaveBeenCalled();
    expect(prisma.facilities.findMany).not.toHaveBeenCalled();
  });

  it('FR-013 the caller school, not the slot, decides: the same ids under another school resolve to null', async () => {
    const prisma = namesPrisma();
    const names = await resolveTimetableSlotNames(
      prisma as unknown as PrismaService,
      TENANT,
      OTHER_ORG,
      [{ subject_id: MATHS, room_id: ROOM_4 }],
    );
    expect(
      withTimetableSlotNames({ subject_id: MATHS, room_id: ROOM_4 }, names),
    ).toEqual({
      subject_id: MATHS,
      room_id: ROOM_4,
      subject_name: null,
      room_name: null,
    });
  });
});
