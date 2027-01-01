/** INV-AUTHZ-358: nobody records themselves as a research supervisor. */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ResearchProjectsService } from './research-projects.service';

const ACTOR = 'a0000000-0000-4000-8000-0000000000aa';
const OWN_STAFF = 'b0000000-0000-4000-8000-0000000000bb';
const OTHER_STAFF = 'c0000000-0000-4000-8000-0000000000cc';
const THIRD_STAFF = 'd0000000-0000-4000-8000-0000000000dd';
/** A staff row under another user id that links the caller by profile_id. */
const LINKED_STAFF = 'b1000000-0000-4000-8000-0000000000b1';
const ANOTHER = 'e0000000-0000-4000-8000-0000000000ee';
const LINKS: Record<string, { user_id: string; profile_id: string | null }> = {
  [OWN_STAFF]: { user_id: ACTOR, profile_id: null },
  [OTHER_STAFF]: { user_id: ANOTHER, profile_id: ANOTHER },
  [THIRD_STAFF]: {
    user_id: 'f0000000-0000-4000-8000-0000000000ff',
    profile_id: null,
  },
  [LINKED_STAFF]: {
    user_id: '91000000-0000-4000-8000-000000000091',
    profile_id: ACTOR,
  },
};
const REFUSED = { code: 'ACCESS.GRANT.SELF_ESCALATION', status: 403 };

const project = (over: Record<string, unknown> = {}) => ({
  id: 'rp-1',
  student_program_enrollment_id: 'enr-1',
  supervisor_id: OTHER_STAFF,
  co_supervisor_id: null,
  student_program_enrollments: { programs: { organization_id: 'org-1' } },
  ...over,
});

async function build(held = project()) {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    student_program_enrollments: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          id: where.id,
          students: { organization_id: 'org-1' },
          programs: { organization_id: 'org-1' },
        }),
      ),
    },
    // A uuid column matches an id in any letter case.
    staff: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) => {
        const id = where.id.toLowerCase();
        return Promise.resolve(LINKS[id] ? { id, ...LINKS[id] } : null);
      }),
    },
    academic_programs: {
      findFirst: jest.fn().mockResolvedValue({ id: 'academic-1' }),
    },
    research_projects: {
      findFirst: jest.fn().mockResolvedValue(held),
      create: jest.fn().mockResolvedValue({ id: 'rp-1' }),
      update: jest.fn().mockResolvedValue({ id: 'rp-1' }),
    },
  };
  const module = await Test.createTestingModule({
    providers: [
      ResearchProjectsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { service: module.get(ResearchProjectsService), prisma };
}

const body = (over: { supervisor_id?: string; co_supervisor_id?: string }) => ({
  title: 'Thesis',
  research_type: 'thesis',
  academic_program_id: 'academic-1',
  student_program_enrollment_id: 'enr-1',
  supervisor_id: OTHER_STAFF,
  ...over,
});

describe('INV-AUTHZ-358 research supervisor self-appointment', () => {
  it.each([
    ['supervisor', ACTOR, { supervisor_id: OWN_STAFF }],
    ['co-supervisor', ACTOR, { co_supervisor_id: OWN_STAFF }],
    [
      'supervisor, by the staff profile link',
      ACTOR,
      { supervisor_id: LINKED_STAFF },
    ],
    [
      'supervisor, the id in capitals',
      ACTOR,
      {
        supervisor_id: OWN_STAFF.toUpperCase(),
      },
    ],
    [
      'supervisor, the session in capitals',
      ACTOR.toUpperCase(),
      {
        supervisor_id: OWN_STAFF,
      },
    ],
  ])(
    'refuses a create that names the caller as %s',
    async (_n, actor, over) => {
      const { service, prisma } = await build();
      await expect(service.create(actor, body(over))).rejects.toMatchObject(
        REFUSED,
      );
      expect(prisma.research_projects.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['as supervisor', { supervisor_id: OWN_STAFF }],
    ['as co-supervisor', { co_supervisor_id: OWN_STAFF }],
    ['as supervisor in capitals', { supervisor_id: OWN_STAFF.toUpperCase() }],
  ])('refuses an update that records the caller %s', async (_n, over) => {
    const { service, prisma } = await build();
    await expect(service.update('rp-1', ACTOR, over)).rejects.toMatchObject(
      REFUSED,
    );
    expect(prisma.research_projects.update).not.toHaveBeenCalled();
  });

  it('reads the appointee inside the caller tenant', async () => {
    const { service, prisma } = await build();
    await service.create(ACTOR, body({}));
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { id: OTHER_STAFF, tenant_id: 't-1' },
      select: { user_id: true, profile_id: true },
    });
  });

  it('accepts another person on create and on update', async () => {
    const { service, prisma } = await build();
    await service.create(ACTOR, body({ co_supervisor_id: THIRD_STAFF }));
    await service.update('rp-1', ACTOR, { supervisor_id: THIRD_STAFF });
    expect(prisma.research_projects.create).toHaveBeenCalledTimes(1);
    expect(prisma.research_projects.update).toHaveBeenCalledTimes(1);
  });

  // An existing row that already names the caller: an edit that repeats it is
  // not a new appointment, and nothing rewrites or removes it.
  it.each([
    ['without naming anyone', { title: 'New title' }],
    ['repeating the stored supervisor', { supervisor_id: OWN_STAFF }],
    ['repeating it in capitals', { supervisor_id: OWN_STAFF.toUpperCase() }],
  ])('leaves a self-appointed row as stored %s', async (_n, over) => {
    const { service, prisma } = await build(
      project({ supervisor_id: OWN_STAFF }),
    );
    await service.update('rp-1', ACTOR, over);
    const [[{ data }]] = prisma.research_projects.update.mock.calls;
    expect(data.supervisor_id).toBe(
      'supervisor_id' in over ? over.supervisor_id : undefined,
    );
    expect(data.co_supervisor_id).toBeUndefined();
  });

  it.each([
    ['supervisor', { supervisor_id: OWN_STAFF }],
    ['co-supervisor', { co_supervisor_id: OWN_STAFF }],
  ])(
    'refuses to move a project the caller is %s of to another student',
    async (_n, held) => {
      const { service, prisma } = await build(project(held));
      await expect(
        service.update('rp-1', ACTOR, {
          student_program_enrollment_id: 'enr-2',
        }),
      ).rejects.toMatchObject(REFUSED);
      expect(prisma.research_projects.update).not.toHaveBeenCalled();
    },
  );

  it('moves a project whose supervisor is someone else', async () => {
    const { service, prisma } = await build();
    await service.update('rp-1', ACTOR, {
      student_program_enrollment_id: 'enr-2',
    });
    expect(prisma.research_projects.update).toHaveBeenCalledTimes(1);
  });
});
