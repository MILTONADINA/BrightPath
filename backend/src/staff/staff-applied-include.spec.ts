import { Test } from '@nestjs/testing';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { PrismaService } from '../prisma/prisma.service';
import { STAFF_RECORD_INCLUDE } from './staff-record-include';

/**
 * INV-CONTRACT-008 — GET /staff and GET /staff/:id include `profiles`.
 * `profiles: true` projects the desired model's `school_id`, a column the
 * applied schema does not have (it is the legacy half of the
 * school_id → organization_id expand-contract). Both reads then raise
 * `42703 undefined column` → P2022, i.e. the staff directory is unreadable in
 * production while looking perfectly correct in review.
 */
describe('StaffCoreCrudService — applied-schema projection', () => {
  const findMany = jest.fn().mockResolvedValue([]);
  const count = jest.fn().mockResolvedValue(0);
  const findFirst = jest.fn().mockResolvedValue(null);
  let service: StaffCoreCrudService;
  const asOfQueryRaw = jest.fn(async () => [
    { now: new Date('2026-11-10T08:00:00.000Z') },
  ]);
  const prismaMock = {
    staff: { findMany, count, findFirst },
    $queryRaw: asOfQueryRaw,
  };
  const transactionMock = jest.fn((fn: (tx: unknown) => unknown) =>
    fn(prismaMock),
  );

  beforeEach(async () => {
    findMany.mockClear();
    findFirst.mockClear();
    const module = await Test.createTestingModule({
      providers: [
        StaffCoreCrudService,
        {
          provide: PrismaService,
          useValue: { ...prismaMock, $transaction: transactionMock },
        },
        { provide: 'SUPABASE_CLIENT', useValue: {} },
      ],
    }).compile();
    service = module.get(StaffCoreCrudService);
  });

  const profilesArg = (call: unknown) =>
    (
      call as {
        include: { profiles: { select?: Record<string, boolean> } | true };
      }
    ).include.profiles;

  it('REGRESSION: findAll never projects profiles.school_id', async () => {
    await service.findAll({ tenantId: 't-1' });
    const profiles = profilesArg(findMany.mock.calls[0][0]);
    expect(profiles).not.toBe(true);
    const select = (profiles as { select: Record<string, boolean> }).select;
    expect(select.school_id).toBeUndefined();
    expect(select.id).toBe(true);
    expect(select.full_name).toBe(true);
  });

  it('REGRESSION: findOne never projects profiles.school_id', async () => {
    await service.findOne('s-1', 't-1');
    const profiles = profilesArg(findFirst.mock.calls[0][0]);
    expect(profiles).not.toBe(true);
    expect(
      (profiles as { select: Record<string, boolean> }).select.school_id,
    ).toBeUndefined();
  });

  it('keeps the secret-stripped users projection alongside it', () => {
    const users = STAFF_RECORD_INCLUDE.users.select as Record<string, boolean>;
    expect(users.password_hash).toBeUndefined();
    expect(users.two_factor_secret).toBeUndefined();
    expect(users.email).toBe(true);
  });
});
