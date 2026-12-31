import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BoardingPlacementsController } from './boarding-placements.controller';
import { BoardingService } from './boarding.service';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';

/**
 * FR-013 (INV-SEC-005, INV-TRUTH-015): a boarding refusal logs its status,
 * typed code and route template only, through the boarding exception filter
 * that every boarding controller carries. The learner id and the free-text
 * reason in the request must never reach the log line. These cases run the
 * real route over HTTP, so the filter is the one that logs.
 */
describe('FR-013 refusal log (BP-BOARDING-PLACE-001)', () => {
  const TENANT = 'tenant-1';
  const SCHOOL = 'school-a';
  const LEARNER = '6f1c2b1e-0000-4000-8000-0000000000a1';
  const ROOM = '6f1c2b1e-0000-4000-8000-0000000000a2';
  const INTENT = '6f1c2b1e-0000-4000-8000-0000000000a3';
  const REASON = 'Lives with a relative in the far village, reason text';
  const ACTOR = '6f1c2b1e-0000-4000-8000-0000000000a4';

  // A transaction double for the real write: the room is in school A with 4
  // beds, the actor holds BOARDING_PLACE, and a policy is configured.
  function writeDouble() {
    const tx = {
      $queryRaw: jest.fn(async () => [
        { id: ROOM, dormitory_id: 'd1', organization_id: SCHOOL },
      ]),
      dormitory_rooms: {
        findFirst: jest.fn(async () => ({
          id: ROOM,
          dormitory_id: 'd1',
          capacity: 4,
          is_active: true,
          dormitories: { gender_restriction: null, organization_id: SCHOOL },
        })),
      },
      students: {
        findFirst: jest.fn(async () => ({
          gender: null,
          organization_id: SCHOOL,
        })),
      },
      boarding_placement_policy_versions: {
        findFirst: jest.fn(async () => ({
          version: 1,
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        })),
      },
      boarding_placement_assignments: {
        findFirst: jest.fn(async () => ({ id: 'g1' })),
      },
      bed_allocations: {
        findFirst: jest.fn(async () => null),
        count: jest.fn(async () => 0),
        create: jest.fn(async () => ({ id: 'a1' })),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma };
  }

  const body = {
    learner_id: LEARNER,
    room_id: ROOM,
    bed_number: '9',
    start_date: '2026-01-15',
    reason: REASON,
    review_note: null,
    intent_id: INTENT,
  };

  const authenticate: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { tenant_id: TENANT, sub: ACTOR };
      req.organizationScope = {
        tenantWide: false,
        organizationIds: [SCHOOL],
      };
      return true;
    },
  };

  let app: INestApplication;
  let warn: jest.SpyInstance;
  const allocateBed = jest.fn();

  beforeEach(async () => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const fake = writeDouble();
    allocateBed.mockImplementation(
      (data: Parameters<typeof allocateBedAtomic>[1]) =>
        allocateBedAtomic(fake.prisma as never, data, { id: 'y1' }),
    );
    const module = await Test.createTestingModule({
      controllers: [BoardingPlacementsController],
      providers: [{ provide: BoardingService, useValue: { allocateBed } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(PlacementRoomSchoolGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue(authenticate)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  const allWarnLines = (): string[] =>
    warn.mock.calls.map((c: unknown[]) => String(c[0]));
  const refusalLines = (): string[] =>
    allWarnLines().filter((l) => l.startsWith('boarding refusal'));

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('FR-013 refusal log: a refused placement logs status, code and route only, with no learner id or reason text', async () => {
    const res = await request(app.getHttpServer())
      .post('/boarding/placements')
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.code ?? res.body.error?.code).toBe('BED_INVALID');
    // Exactly one refusal line. The shared error envelope may add its own
    // registry_unknown_code alert line (common/filters/error-envelope.helper);
    // no warn line of any logger may carry the learner, room or reason text.
    const lines = refusalLines();
    expect(lines).toEqual([
      'boarding refusal status=400 code=BED_INVALID route=POST /boarding/placements',
    ]);
    for (const line of allWarnLines()) {
      expect(line).not.toContain(LEARNER);
      expect(line).not.toContain(ROOM);
      expect(line).not.toContain('far village');
    }
  });

  it('FR-013 refusal log: a denial raised by a guard or service is logged by the same filter, with its status and code', async () => {
    allocateBed.mockRejectedValueOnce(
      new ForbiddenException({
        code: 'BOARDING_CAPABILITY_REQUIRED',
        message: 'Capability required',
      }),
    );
    const res = await request(app.getHttpServer())
      .post('/boarding/placements')
      .send(body);

    expect(res.status).toBe(403);
    expect(refusalLines()).toEqual([
      'boarding refusal status=403 code=BOARDING_CAPABILITY_REQUIRED route=POST /boarding/placements',
    ]);
  });

  it('FR-013 refusal log: a successful placement writes no refusal line', async () => {
    const res = await request(app.getHttpServer())
      .post('/boarding/placements')
      .send({ ...body, bed_number: '4' });

    expect(res.status).toBeLessThan(400);
    expect(warn).not.toHaveBeenCalled();
  });
});
