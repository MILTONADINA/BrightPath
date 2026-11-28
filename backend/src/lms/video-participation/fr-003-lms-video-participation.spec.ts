/**
 * Feature 72 FR-003 / US-72.3 behaviour spec for GET /lms/lessons/:id/participation.
 * Written per the 2026-11-10 owner order; NOT run until the platform is coded.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LmsVideoParticipationService } from './lms-video-participation.service';
import { LmsVideoParticipationController } from './lms-video-participation.controller';
import { decodeParticipationCursor } from './lms-video-participation.helper';
import {
  LMS_VIDEO_CAPABILITY_KEY,
  type LmsVideoActor,
  admitLmsVideoCapability,
} from '../../integrations/lms-video-provider.helper';
import { LMS_VIDEO_PROVIDER_OPERATIONS } from '../../common/capabilities/lms-video-provider.capabilities';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '55555555-5555-4555-8555-555555555555';
const LESSON = '33333333-3333-4333-8333-333333333333';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const actor = (organizationId = SCHOOL): LmsVideoActor => ({
  userId: ACTOR,
  tenantId: TENANT,
  organizationId,
  operation: LMS_VIDEO_PROVIDER_OPERATIONS.PARTICIPATION_READ,
});

function rows(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    participant_user_id: '77777777-7777-4777-8777-777777777777',
    event_kind: i % 2 === 0 ? 'join' : 'leave',
    occurred_at: new Date(Date.UTC(2026, 10, 12, 8, i)),
    correlation_state: 'accepted',
  }));
}

function build(evidence = rows(3)) {
  const attendance = {
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  };
  const prisma = {
    lms_lessons: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.id === LESSON &&
          where.tenant_id === TENANT &&
          where.organization_id === SCHOOL
            ? { id: LESSON }
            : null,
      ),
    },
    lms_provider_sessions: { findMany: jest.fn(async () => [{ id: SESSION }]) },
    lms_participation_evidence: {
      findMany: jest.fn(async ({ take }: { take: number }) =>
        evidence.slice(0, take),
      ),
    },
    attendance_records: attendance,
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  const service = new LmsVideoParticipationService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, audit, attendance };
}

async function status(p: Promise<unknown>): Promise<number> {
  try {
    await p;
  } catch (err) {
    if (err instanceof HttpException) return err.getStatus();
    throw err;
  }
  return 200;
}

describe('LmsVideoParticipation FR-003', () => {
  it('FR-003: the route requires the exact PARTICIPATION_READ capability', () => {
    const meta = new Reflector().get(
      LMS_VIDEO_CAPABILITY_KEY,
      LmsVideoParticipationController.prototype.list,
    );
    expect(meta).toBe(LMS_VIDEO_PROVIDER_OPERATIONS.PARTICIPATION_READ);
  });

  it('FR-003: with no grant (OWNER-GRANT-001 undecided) a staff role is still refused', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: SCHOOL },
        ]),
      },
    };
    const req = { user: { sub: ACTOR, tenant_id: TENANT }, query: {} };
    expect(
      await status(
        admitLmsVideoCapability(
          prisma as never,
          req as never,
          LMS_VIDEO_PROVIDER_OPERATIONS.PARTICIPATION_READ,
        ),
      ),
    ).toBe(403);
  });

  it('FR-003: a lesson outside the admitted school answers 404 and reads no evidence', async () => {
    const t = build();
    expect(await status(t.service.list(actor(OTHER_SCHOOL), LESSON, {}))).toBe(
      404,
    );
    expect(t.prisma.lms_participation_evidence.findMany).not.toHaveBeenCalled();
  });

  it('FR-003: every query predicates tenant, school and lesson', async () => {
    const t = build();
    await t.service.list(actor(), LESSON, {});
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    expect(t.prisma.lms_provider_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...scope, lesson_id: LESSON } }),
    );
    expect(t.prisma.lms_participation_evidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ...scope,
          session_id: { in: [SESSION] },
        }),
      }),
    );
  });

  it('FR-003: projection is minimized and the read audits a READ row', async () => {
    const t = build();
    const page = await t.service.list(actor(), LESSON, {});
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'correlation_state',
      'event_kind',
      'id',
      'occurred_at',
      'participant_user_id',
    ]);
    expect(t.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'READ', schoolId: SCHOOL }),
    );
  });

  it('FR-003: keyset pages are capped at 100 and return a cursor only when more rows exist', async () => {
    const t = build(rows(150));
    const page = await t.service.list(actor(), LESSON, { limit: 500 });
    expect(page.items).toHaveLength(100);
    expect(t.prisma.lms_participation_evidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
    expect(decodeParticipationCursor(page.next_cursor as string)?.id).toBe(
      page.items[99].id,
    );

    const last = await build(rows(2)).service.list(actor(), LESSON, {});
    expect(last.next_cursor).toBeNull();
  });

  it('FR-003: a tampered cursor is a 400, never a full scan', async () => {
    const t = build();
    expect(
      await status(t.service.list(actor(), LESSON, { after: 'bm90LWpzb24' })),
    ).toBe(400);
  });
});

describe('LmsVideoParticipation US-72.3', () => {
  it('US-72.3: reading participation evidence never marks attendance', async () => {
    const t = build();
    const page = await t.service.list(actor(), LESSON, {});
    expect(page.attendance_effect).toBe('none');
    for (const fn of Object.values(t.attendance))
      expect(fn).not.toHaveBeenCalled();
  });
});

describe('LmsVideoParticipation FR-003 read audit counts what it releases (INV-TRUTH-004)', () => {
  it('FR-003: the READ audit records the rows released on this page, not the look-ahead row, and the cursor says more exist', async () => {
    const t = build(rows(150));
    const page = await t.service.list(actor(), LESSON, { limit: 100 });
    expect(page.items).toHaveLength(100);
    expect(page.next_cursor).not.toBeNull();
    expect(t.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        changes: { count: 100 },
      }),
    );
  });
});
