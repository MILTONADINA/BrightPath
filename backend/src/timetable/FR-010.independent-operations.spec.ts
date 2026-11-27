import { Test } from '@nestjs/testing';
import {
  TIMETABLE_CAPABILITY,
  TIMETABLE_CATALOGUE_OPERATION_ID,
  TIMETABLE_OPERATION_EFFECT,
  type TimetableCapability,
} from '../common/capabilities/timetable.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { TIMETABLE_CAPABILITY_KEY } from './timetable-capability.guard';
import { TimetableVersionDraftController } from './timetable-version-draft.controller';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionViewController } from './timetable-version-view.controller';
import { TimetableVersionViewService } from './timetable-version-view.service';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  PERIOD,
  PUBLISHED_ROW,
  SCOPE,
  SLOT,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

/*
 * FR-010 (BP-TIMETABLE-DRAFT-001, BP-BLUEPRINT-0513-R01-AC-001): draft, publish, view
 * and withdraw are four independent operations with separate catalogue ids, actors and
 * effects; withdrawing a publication keeps its draft.
 */

const FACT = '00000000-0000-4000-8000-0000000000fa';

async function build() {
  const prisma = makePrisma();
  prisma.subjects = { findMany: jest.fn().mockResolvedValue([]) };
  prisma.facilities = { findMany: jest.fn().mockResolvedValue([]) };
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionPublishService,
      TimetableVersionWithdrawService,
      TimetableVersionViewService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    prisma,
    publish: module.get(TimetableVersionPublishService),
    withdraw: module.get(TimetableVersionWithdrawService),
    view: module.get(TimetableVersionViewService),
  };
}

/** The SQL text of every raw statement a service issued. */
const rawSql = (prisma: ReturnType<typeof makePrisma>) =>
  prisma.$queryRaw.mock.calls.map((call) =>
    (call[0] as TemplateStringsArray).join('?'),
  );

/** The capability the guard resolves for a handler (handler metadata wins over class). */
function capabilityOf(
  controller: { prototype: object },
  handler: string,
): TimetableCapability | undefined {
  const fn = (controller.prototype as Record<string, unknown>)[handler];
  return (
    Reflect.getMetadata(TIMETABLE_CAPABILITY_KEY, fn as object) ??
    Reflect.getMetadata(TIMETABLE_CAPABILITY_KEY, controller)
  );
}

function seedWithdraw(prisma: ReturnType<typeof makePrisma>) {
  prisma.$queryRaw.mockResolvedValue([{ id: FACT }]);
  prisma.timetable_withdrawals.findFirst.mockResolvedValue({
    id: FACT,
    version_id: VERSION,
    effective_at: new Date('2026-12-01T08:00:00Z'),
    notice_message: 'Moving to the new timetable',
    reason: 'term restructure',
  });
  prisma.timetable_versions.findFirst.mockImplementation(
    (args: { where: { id: string } }) =>
      Promise.resolve(
        args.where.id === VERSION
          ? { state: 'published', source_draft_id: DRAFT }
          : { id: DRAFT },
      ),
  );
}

describe('FR-010 four operations, four capabilities, four catalogue ids, four effects', () => {
  const routes: [string, TimetableCapability | undefined][] = [
    ['draft', capabilityOf(TimetableVersionDraftController, 'create')],
    ['publish', capabilityOf(TimetableVersionPublishController, 'publish')],
    ['view', capabilityOf(TimetableVersionViewController, 'current')],
    ['withdraw', capabilityOf(TimetableVersionWithdrawController, 'withdraw')],
  ];

  it('FR-010 each route resolves to its own operation capability', () => {
    expect(Object.fromEntries(routes)).toEqual({
      draft: TIMETABLE_CAPABILITY.DRAFT,
      publish: TIMETABLE_CAPABILITY.PUBLISH,
      view: TIMETABLE_CAPABILITY.VIEW,
      withdraw: TIMETABLE_CAPABILITY.WITHDRAW,
    });
  });

  it('FR-010 the routes map to four distinct catalogue ids and four distinct effects', () => {
    const caps = routes.map(([, c]) => c as TimetableCapability);
    expect(
      new Set(caps.map((c) => TIMETABLE_CATALOGUE_OPERATION_ID[c])).size,
    ).toBe(4);
    expect(new Set(caps.map((c) => TIMETABLE_OPERATION_EFFECT[c])).size).toBe(
      4,
    );
  });
});

describe('FR-010 effects stay disjoint when the services run', () => {
  it('FR-010 withdraw calls only the withdraw function and keeps the draft', async () => {
    const { withdraw, prisma } = await build();
    seedWithdraw(prisma);
    const fact = await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
      intent_id: INTENT,
      base_version: 1,
      effective_at: '2026-12-01T08:00:00Z',
      reason: 'term restructure',
    });
    const sql = rawSql(prisma);
    expect(sql).toHaveLength(1);
    expect(sql[0]).toContain('public.timetable_version_withdraw(');
    expect(sql[0]).not.toContain('timetable_version_publish');
    expect(fact.draft_retained).toBe(true);
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
    const draftRead = prisma.timetable_versions.findFirst.mock.calls.find(
      ([args]) => args.where.id === DRAFT,
    );
    expect(draftRead?.[0].where).toMatchObject({
      tenant_id: TENANT,
      state: { in: ['draft', 'validated'] },
    });
  });

  it('FR-010 publish calls only the publish function, never withdraw', async () => {
    const { publish, prisma } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_version: 1,
    });
    const sql = rawSql(prisma);
    expect(sql).toHaveLength(1);
    expect(sql[0]).toContain('public.timetable_version_publish(');
    expect(sql[0]).not.toContain('timetable_version_withdraw');
  });

  it('FR-010 view is read-only: no raw statement, no write, no transaction', async () => {
    const { view, prisma } = await build();
    prisma.terms.findFirst.mockResolvedValue({
      id: PERIOD,
      start_date: new Date('2026-09-01T00:00:00Z'),
      end_date: new Date('2026-12-15T00:00:00Z'),
    });
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: VERSION,
      pointer_version: 1,
    });
    prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
    prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT]);
    await view.current(ACTOR, TENANT, SCOPE, { scope: 'school' });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});
