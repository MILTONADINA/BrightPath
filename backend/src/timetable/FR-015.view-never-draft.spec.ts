import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionViewService } from './timetable-version-view.service';
import {
  ACTOR,
  DRAFT,
  DRAFT_ROW,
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
 * FR-015 (BP-TIMETABLE-VIEW-001, BP-BLUEPRINT-0513-R03-AC-001): view is independent of
 * draft, publish and withdraw and returns only the currently authorized published or
 * superseding version; a draft is never returned as current to a learner or teacher.
 *
 * The version table below is an in-memory store that applies the service's own where
 * clause, so the assertions hold for what the predicates actually select.
 */

const SUPERSEDED = '00000000-0000-4000-8000-0000000000f5';
const SUCCESSOR = '00000000-0000-4000-8000-0000000000f6';
const STAFF = SLOT.staff_ids[0];

type VersionRow = Record<string, unknown> & {
  id: string;
  state: string;
  tenant_id: string;
  organization_id: string;
};

const TABLE: VersionRow[] = [
  {
    ...DRAFT_ROW,
    id: DRAFT,
    state: 'validated',
    tenant_id: TENANT,
    organization_id: ORG,
  },
  {
    ...PUBLISHED_ROW,
    id: SUPERSEDED,
    version_no: 1,
    state: 'superseded',
    tenant_id: TENANT,
    organization_id: ORG,
  },
  {
    ...PUBLISHED_ROW,
    id: VERSION,
    version_no: 2,
    state: 'withdrawn',
    tenant_id: TENANT,
    organization_id: ORG,
  },
  {
    ...PUBLISHED_ROW,
    id: SUCCESSOR,
    version_no: 3,
    state: 'published',
    tenant_id: TENANT,
    organization_id: ORG,
  },
];

function versionStore(args: { where: Record<string, unknown> }) {
  const w = args.where;
  const row = TABLE.find(
    (r) =>
      r.id === w.id &&
      r.tenant_id === w.tenant_id &&
      r.organization_id === w.organization_id &&
      (w.state === undefined || r.state === w.state),
  );
  return Promise.resolve(row ?? null);
}

async function build(pointerTo: string, scope: 'mine' | 'school' = 'mine') {
  const prisma = makePrisma();
  prisma.subjects = { findMany: jest.fn().mockResolvedValue([]) };
  prisma.facilities = { findMany: jest.fn().mockResolvedValue([]) };
  prisma.terms.findFirst.mockResolvedValue({
    id: PERIOD,
    start_date: new Date('2026-09-01T00:00:00Z'),
    end_date: new Date('2026-12-15T00:00:00Z'),
  });
  prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: pointerTo,
    pointer_version: 7,
  });
  prisma.timetable_versions.findFirst.mockImplementation(versionStore);
  prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
  prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionViewService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const service = module.get(TimetableVersionViewService);
  return {
    prisma,
    run: () => service.current(ACTOR, TENANT, SCOPE, { scope }),
  };
}

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      return (error.getResponse() as { code?: string }).code;
    }
    throw error;
  }
  return 'returned';
}

describe('FR-015 view returns only the current published or superseding version', () => {
  it('FR-015 the superseding version is returned to a teacher once the pointer has moved', async () => {
    const { run } = await build(SUCCESSOR);
    const view = await run();
    expect(view.version).toMatchObject({
      id: SUCCESSOR,
      version_no: 3,
      state: 'published',
    });
  });

  it('FR-015 the same answer for a learner-facing school scope', async () => {
    const { run } = await build(SUCCESSOR, 'school');
    expect((await run()).version.id).toBe(SUCCESSOR);
  });

  it.each([
    ['a kept validated draft', DRAFT],
    ['a withdrawn version whose draft is kept', VERSION],
    ['a superseded version', SUPERSEDED],
  ])(
    'FR-015 a pointer that names %s returns nothing current',
    async (_label, id) => {
      const { run, prisma } = await build(id);
      expect(await codeOf(run())).toBe(
        ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION,
      );
      expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
    },
  );

  it('FR-015 view never reads a version in any state other than published', async () => {
    const { run, prisma } = await build(SUCCESSOR);
    await run();
    expect(
      Array.from(prisma.timetable_versions.findFirst.mock.calls).length,
    ).toBeGreaterThan(0);
    for (const [args] of prisma.timetable_versions.findFirst.mock.calls) {
      expect(args.where.state).toBe('published');
    }
  });

  it('FR-015 slots are read for the resolved published version id only', async () => {
    const { run, prisma } = await build(SUCCESSOR);
    await run();
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: SUCCESSOR,
    });
  });

  it('FR-015 the draft row is untouched and still exists after the view (independent of draft)', async () => {
    const { run, prisma } = await build(DRAFT);
    await codeOf(run());
    expect(TABLE.find((r) => r.id === DRAFT)?.state).toBe('validated');
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });
});
