import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BoardingPlacementsController } from './boarding-placements.controller';
import { BoardingService } from './boarding.service';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

/**
 * FR-013 (INV-SEC-005, INV-TRUTH-015): a boarding refusal logs its status,
 * typed code and route only. The learner id and the free-text reason in the
 * request must never reach the log line. The refusal here is a real one: the
 * placement write refuses bed 9 in a 4-bed room (BED_INVALID).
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
    return { prisma, tx };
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

  const req = {
    user: { tenant_id: TENANT, sub: ACTOR },
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  } as unknown as Request;

  let controller: BoardingPlacementsController;
  let warn: jest.SpyInstance;

  beforeEach(async () => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const fake = writeDouble();
    const service = {
      allocateBed: (data: Parameters<typeof allocateBedAtomic>[1]) =>
        allocateBedAtomic(fake.prisma as never, data, { id: 'y1' }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingPlacementsController],
      providers: [{ provide: BoardingService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingPlacementsController);
  });

  afterEach(() => jest.restoreAllMocks());

  it('FR-013 refusal log: a refused placement logs status, code and route only, with no learner id or reason text', async () => {
    await expect(
      controller.placeLearner(body as never, req as never),
    ).rejects.toThrow('Bed is not a bed of this room');

    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0][0] as string;
    expect(line).toBe(
      'boarding refusal status=400 code=BED_INVALID route=POST /boarding/placements',
    );
    expect(line).not.toContain(LEARNER);
    expect(line).not.toContain(ROOM);
    expect(line).not.toContain('far village');
  });

  it('FR-013 refusal log: a successful placement writes no refusal line', async () => {
    const okBody = { ...body, bed_number: '4' };
    await controller.placeLearner(okBody as never, req as never);

    expect(warn).not.toHaveBeenCalled();
  });
});
