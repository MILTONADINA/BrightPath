import { Test, TestingModule } from '@nestjs/testing';
import { StaffByUserService } from './staff-by-user.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  WL_CODES,
  evaluateCardRead,
  evaluateQrScan,
} from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  O1,
  S1,
  S2,
  actor,
  createWorld,
  refused,
} from '../../test/support/work-and-leave-memory-db';

describe('StaffByUserService', () => {
  let service: StaffByUserService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffByUserService,
        {
          provide: PrismaService,
          useValue: {
            staff: {
              findFirst: jest.fn(),
              findMany: jest.fn().mockResolvedValue([]),
            },
            subject_assignments: {
              findMany: jest
                .fn()
                .mockResolvedValue([{ teacher_user_id: 'u-teach' }]),
            },
          },
        },
      ],
    }).compile();

    service = module.get(StaffByUserService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns null when userId is empty without a DB lookup', async () => {
    expect(await service.findByUserId('', 't-1')).toBeNull();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when caller tenant is empty without a DB lookup', async () => {
    expect(await service.findByUserId('u-1', '')).toBeNull();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('returns the staff record scoped by tenant and matching user_id/profile_id', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    const result = await service.findByUserId('u-1', 't-1');
    expect(result).toEqual({ id: 'staff-1' });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 't-1',
        deleted_at: null,
        users: { is: { tenant_id: 't-1' } },
        OR: [{ user_id: 'u-1' }, { profile_id: 'u-1' }],
      }),
      select: expect.objectContaining({
        id: true,
        staff_number: true,
        designation: true,
        profiles: { select: { id: true, full_name: true, email: true } },
      }),
    });
  });

  it('PII clamp: never selects salary / national_id / bank / tax_pin', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    await service.findByUserId('u-1', 't-1');
    const arg = prisma.staff.findFirst.mock.calls[0][0];
    // The whole-row `include` leak is gone; a clamped `select` is used.
    expect(arg.include).toBeUndefined();
    expect(arg.select).toBeDefined();
    for (const sensitive of [
      'salary',
      'national_id',
      'bank_name',
      'bank_account_number',
      'bank_branch',
      'tax_pin',
      'nssf_number',
      'nhif_number',
      'date_of_birth',
      'address',
      'emergency_contact_name',
      'emergency_contact_phone',
      'phone_secondary',
    ]) {
      expect(arg.select[sensitive]).toBeUndefined();
    }
    // The relation projection must also stay minimal (no full profiles row).
    expect(arg.select.profiles).toEqual({
      select: { id: true, full_name: true, email: true },
    });
  });

  it('returns null when no staff record is found', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await service.findByUserId('u-1', 't-1')).toBeNull();
  });

  describe('listTeachers', () => {
    it('returns [] when tenant is empty without a DB lookup', async () => {
      expect(await service.listTeachers('')).toEqual([]);
      expect(prisma.staff.findMany).not.toHaveBeenCalled();
    });

    it('qualifies teaching staff through tenant-scoped subject assignments', async () => {
      prisma.staff.findMany.mockResolvedValue([]);
      await service.listTeachers('t-1');
      expect(prisma.subject_assignments.findMany).not.toHaveBeenCalled();
      const arg = prisma.staff.findMany.mock.calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          tenant_id: 't-1',
          deleted_at: null,
          users: {
            is: {
              tenant_id: 't-1',
              subject_assignments: { some: { tenant_id: 't-1' } },
            },
          },
        }),
      );
      expect(arg.where.AND).toBeDefined();
      expect(arg.take).toBe(100);
    });

    it('returns [] when no staff have subject assignments', async () => {
      expect(await service.listTeachers('t-1')).toEqual([]);
      expect(prisma.staff.findMany).toHaveBeenCalled();
    });

    it('INV-TRUTH-004 caps final teachers rather than duplicate assignments', async () => {
      prisma.subject_assignments.findMany.mockResolvedValue(
        Array.from({ length: 500 }, () => ({ teacher_user_id: 'u-1' })),
      );
      prisma.staff.findMany.mockImplementation(async (args) =>
        args.where.users
          ? [
              {
                user_id: 'u-after-cap',
                profile_id: null,
                profiles: { full_name: 'Late Teacher' },
              },
            ]
          : [],
      );

      const result = await service.listTeachers('t-1');

      expect(result).toEqual([
        { id: 'u-after-cap', full_name: 'Late Teacher' },
      ]);
    });

    it('maps id to the AUTH USER id (user_id), not the staff record id', async () => {
      prisma.staff.findMany.mockResolvedValue([
        {
          user_id: 'user-9',
          profile_id: 'prof-9',
          profiles: { full_name: 'Ada Teacher' },
        },
      ]);
      const result = await service.listTeachers('t-1');
      expect(result).toEqual([{ id: 'user-9', full_name: 'Ada Teacher' }]);
    });

    it('falls back to profile_id when user_id is null and drops idless rows', async () => {
      prisma.staff.findMany.mockResolvedValue([
        { user_id: null, profile_id: 'prof-1', profiles: { full_name: 'B' } },
        { user_id: null, profile_id: null, profiles: { full_name: 'Ghost' } },
        { user_id: 'u-2', profile_id: null, profiles: null },
      ]);
      const result = await service.listTeachers('t-1');
      expect(result).toEqual([
        { id: 'prof-1', full_name: 'B' },
        { id: 'u-2', full_name: 'Unnamed' },
      ]);
    });
  });
});

describe('graph-work-and-leave D4 behaviour', () => {
  /** The identity lookup over a double that records the query it is asked. */
  const lookup = () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'staff-1' });
    const service = new StaffByUserService({ staff: { findFirst } } as never);
    return { service, findFirst };
  };
  const flatKeys = (value: unknown): string[] =>
    value !== null && typeof value === 'object'
      ? Object.entries(value).flatMap(([k, v]) => [k, ...flatKeys(v)])
      : [];
  const CREDENTIAL =
    /card|qr|rfid|device|token|biometric|template|embedding|fingerprint|lat|lon|gps|geo/i;

  it('BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee', async () => {
    // Given card capture is not admitted here, so it cannot even be switched on
    const w = createWorld();
    await refused(
      () =>
        w.wl.capability(
          'CARD',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.NOT_BUILT,
    );
    // And a card was reassigned from employee A to employee B and a duplicate exists
    const bindings = [
      { card_ref: 'card-9', staff_id: S2, state: 'ACTIVE' as const },
      { card_ref: 'card-9', staff_id: S1, state: 'REVOKED' as const },
    ];
    // When the old or duplicate card is presented as A
    const asA = evaluateCardRead({
      read: { card_ref: 'card-9', claimed_staff_id: S1, read_hash: 'r1' },
      bindings,
      seen_read_hashes: [],
    });
    // Then the event is untrusted against the current binding and the identity stays reviewable
    expect(asA).toMatchObject({
      trusted: false,
      reason: 'REASSIGNED',
      creates_trusted_event: false,
      identity_reviewable: true,
    });
    // And card presence is not an approved timesheet or a payroll amount
    expect(asA).toMatchObject({
      is_approved_timesheet: false,
      is_payroll_amount: false,
    });
    // And a replayed read does not create a second trusted event
    expect(
      evaluateCardRead({
        read: { card_ref: 'card-9', claimed_staff_id: S2, read_hash: 'r2' },
        bindings,
        seen_read_hashes: ['r2'],
      }),
    ).toMatchObject({ trusted: false, reason: 'REPLAYED' });
    // And the identity lookup is keyed by the authenticated user only, so no card selects another employee
    const { service, findFirst } = lookup();
    await service.findByUserId('u-A', 't-1');
    const query = findFirst.mock.calls[0][0] as {
      where: object;
      select: object;
    };
    expect(query.where).toEqual({
      tenant_id: 't-1',
      deleted_at: null,
      OR: [{ user_id: 'u-A' }, { profile_id: 'u-A' }],
      users: { is: { tenant_id: 't-1' } },
      AND: [
        {
          OR: [
            { profile_id: null },
            { profiles: { is: { tenant_id: 't-1' } } },
          ],
        },
      ],
    });
    expect(flatKeys(query).filter((k) => CREDENTIAL.test(k))).toEqual([]);
    expect(
      w.rows('time_observations').filter((o) => o.source === 'CARD'),
    ).toEqual([]);
  });

  it('BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event', async () => {
    // Given QR capture is not admitted here, so it cannot even be switched on
    const w = createWorld();
    await refused(
      () =>
        w.wl.capability(
          'QR',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.NOT_BUILT,
    );
    // When a copied or replayed QR is scanned, or a wrong device or person binding is used
    const binding = { staff_id: S1, device_id: 'dev-1' };
    const scan = { token_hash: 'h1', device_id: 'dev-1', claimed_staff_id: S1 };
    const results = [
      evaluateQrScan({ scan, binding, seen_token_hashes: ['h1'] }),
      evaluateQrScan({
        scan: { ...scan, device_id: 'dev-9' },
        binding,
        seen_token_hashes: [],
      }),
      evaluateQrScan({
        scan: { ...scan, claimed_staff_id: S2 },
        binding,
        seen_token_hashes: [],
      }),
    ];
    // Then no trusted clock event is created and the failure is an observation gap, not misconduct proof
    for (const result of results) {
      expect(result).toMatchObject({
        trusted: false,
        creates_trusted_event: false,
        observation_gap: true,
        misconduct_evidence: false,
      });
    }
    // And the attempt is audited with opaque ids only
    expect(results[0].audit).toEqual({
      event: 'time.observation.disputed',
      reason: 'REPLAYED',
      staff_id: S1,
    });
    // And the staff identity lookup carries no QR token, so a scan cannot select an employee
    const { service, findFirst } = lookup();
    await service.findByUserId('u-A', 't-1');
    expect(
      flatKeys(findFirst.mock.calls[0][0]).filter((k) => CREDENTIAL.test(k)),
    ).toEqual([]);
    expect(
      w.rows('time_observations').filter((o) => o.source === 'QR'),
    ).toEqual([]);
  });
});
