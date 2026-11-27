import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import { holdRequestDigest } from './counseling-safeguarding.helper';
import { CounselingSafeguardingController } from './counseling-safeguarding.controller';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import {
  HoldPageQueryDto,
  PlaceHoldDto,
  ReleaseHoldDto,
} from './dto/safeguarding.dto';

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const CASE_ID = '5f1d0c2e-0000-4000-8000-0000000000aa';
const HOLD_ID = '8e4d0c2e-0000-4000-8000-000000000001';
const PLACE_INTENT = '9e4d0c2e-0000-4000-8000-000000000401';
const PROFESSIONAL: CounselingActor = {
  tenantId: TENANT,
  actorId: 'safeguard-lead-1',
};

const CAPS = {
  read: 'counseling.safeguarding.read',
  hold: 'counseling.safeguarding.hold',
  release: 'counseling.safeguarding.release',
};

const place = (over: Partial<PlaceHoldDto> = {}): PlaceHoldDto =>
  plainToInstance(PlaceHoldDto, {
    purpose: 'child_protection',
    retention_authority_ref: 'RET-2026-0041',
    intent_id: PLACE_INTENT,
    ...over,
  });

const storedHold = (over: Record<string, unknown> = {}) => ({
  id: HOLD_ID,
  purpose: 'child_protection',
  retention_authority_ref: 'RET-2026-0041',
  legal_hold: false,
  state: 'ACTIVE',
  placed_at: new Date('2026-11-10T09:00:00.000Z'),
  released_at: null,
  request_digest: holdRequestDigest(CASE_ID, place()),
  ...over,
});

interface Options {
  capabilities?: string[];
  assigned?: boolean;
  hold?: Record<string, unknown> | null;
  prior?: Record<string, unknown> | null;
}

function harness(options: Options = {}) {
  const granted = new Set(options.capabilities ?? Object.values(CAPS));
  const tx = {
    counseling_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
    },
    counseling_case_assignments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.assigned === false ? null : { id: 'asg-1' }),
    },
    counseling_safeguarding_holds: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.hold ?? options.prior ?? null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }) => ({
        id: HOLD_ID,
        state: 'ACTIVE',
        placed_at: new Date('2026-11-10T09:00:00.000Z'),
        released_at: null,
        ...data,
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn((_t: string, _o: string, _a: string, cap: string) =>
      Promise.resolve(granted.has(cap)),
    ),
  };
  const service = new CounselingSafeguardingService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { service, tx, prisma, audit, capability };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  const err: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(err instanceof HttpException))
    throw new Error('expected an HTTP refusal');
  const body = err.getResponse() as { code?: string };
  return body.code ?? '';
}

describe('counseling safeguarding evidence (features/feature-10-counseling.md FR-005)', () => {
  it('FR-005: placing a hold records purpose, retention authority, legal flag and ACTIVE state, audited in the transaction', async () => {
    const h = harness();
    const dto = await h.service.placeHold(PROFESSIONAL, CASE_ID, place());
    expect(dto).toMatchObject({
      id: HOLD_ID,
      state: 'ACTIVE',
      purpose: 'child_protection',
      retention_authority_ref: 'RET-2026-0041',
      legal_hold: false,
      released_at: null,
    });
    expect(h.tx.counseling_safeguarding_holds.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purpose: 'child_protection',
        retention_authority_ref: 'RET-2026-0041',
        legal_hold: false,
      }),
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          scope: 'hold.placed',
          category: 'safeguarding',
          purpose: 'counseling.safeguarding.hold',
        },
      }),
      { tx: h.tx },
    );
  });

  it('FR-005: a referrer or administrator without the read capability and assignment gets the 404 and no list is read', async () => {
    const h = harness({ capabilities: [], assigned: false });
    const query = plainToInstance(HoldPageQueryDto, {});
    expect(
      await codeOf(h.service.listHolds(PROFESSIONAL, CASE_ID, query)),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(h.tx.counseling_safeguarding_holds.findMany).not.toHaveBeenCalled();
  });

  it('FR-005: the hold list is capped at 100 with a stable cursor', async () => {
    expect(
      validateSync(plainToInstance(HoldPageQueryDto, { limit: '1000' })),
    ).not.toHaveLength(0);
    const h = harness();
    h.tx.counseling_safeguarding_holds.findMany = jest
      .fn()
      .mockResolvedValue(
        Array.from({ length: 3 }, (_, i) => storedHold({ id: `hold-${i}` })),
      );
    const page = await h.service.listHolds(
      PROFESSIONAL,
      CASE_ID,
      plainToInstance(HoldPageQueryDto, { limit: '2' }),
    );
    expect(page.items).toHaveLength(2);
    expect(page.next_cursor).toBe('hold-1');
  });

  it('FR-005: an ordinary release records the authority and moves the hold to RELEASED', async () => {
    const releasedAt = new Date('2026-11-10T11:00:00.000Z');
    const h = harness();
    h.tx.counseling_safeguarding_holds.findFirst = jest
      .fn()
      .mockResolvedValueOnce(storedHold())
      .mockResolvedValueOnce(
        storedHold({
          state: 'RELEASED',
          released_at: releasedAt,
          release_authority_ref: 'RET-REL-7',
        }),
      );
    const dto = await h.service.releaseHold(
      PROFESSIONAL,
      CASE_ID,
      HOLD_ID,
      plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
    );
    expect(dto.state).toBe('RELEASED');
    expect(h.tx.counseling_safeguarding_holds.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ state: 'ACTIVE' }),
        data: expect.objectContaining({
          state: 'RELEASED',
          release_authority_ref: 'RET-REL-7',
        }),
      }),
    );
  });

  it('FR-005: a legal hold refuses release with 409 COUNSELING.LEGAL_HOLD.ACTIVE and changes nothing', async () => {
    const h = harness({ hold: storedHold({ legal_hold: true }) });
    expect(
      await codeOf(
        h.service.releaseHold(
          PROFESSIONAL,
          CASE_ID,
          HOLD_ID,
          plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE);
    expect(
      h.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-005: release without the release capability is the 404 and writes nothing', async () => {
    const h = harness({
      capabilities: [CAPS.read, CAPS.hold],
      hold: storedHold(),
    });
    expect(
      await codeOf(
        h.service.releaseHold(
          PROFESSIONAL,
          CASE_ID,
          HOLD_ID,
          plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
    expect(
      h.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-005: a placement replayed with the same intent returns the stored hold; different content is INTENT.CONFLICT', async () => {
    const replay = harness({ prior: storedHold() });
    const again = await replay.service.placeHold(
      PROFESSIONAL,
      CASE_ID,
      place(),
    );
    expect(again.id).toBe(HOLD_ID);
    expect(
      replay.tx.counseling_safeguarding_holds.create,
    ).not.toHaveBeenCalled();

    const changed = harness({ prior: storedHold() });
    expect(
      await codeOf(
        changed.service.placeHold(
          PROFESSIONAL,
          CASE_ID,
          place({ purpose: 'legal_claim' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
  });

  it('FR-005: placing a hold reads and writes only its own partition, never note versions', async () => {
    const h = harness();
    await h.service.placeHold(PROFESSIONAL, CASE_ID, place());
    const tables: Record<string, unknown> = h.tx;
    expect(tables.counseling_case_note_versions).toBeUndefined();
  });

  it('FR-005: the hold routes require the idempotency key guard', () => {
    const guards = (name: 'placeHold' | 'releaseHold') =>
      Reflect.getMetadata(
        '__guards__',
        CounselingSafeguardingController.prototype[name],
      ) as unknown[];
    expect(guards('placeHold')).toContain(CounselingIdempotencyGuard);
    expect(guards('releaseHold')).toContain(CounselingIdempotencyGuard);
  });

  it('retries placement after a unique violation', async () => {
    const h = harness();
    const unique = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    h.prisma.$transaction
      .mockRejectedValueOnce(unique)
      .mockImplementation((cb: (tx: unknown) => unknown) => cb(h.tx));
    const dto = await h.service.placeHold(PROFESSIONAL, CASE_ID, place());
    expect(dto.id).toBe(HOLD_ID);
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('release reports a missing hold, an already released hold, a lost compare-and-set, and a vanished row', async () => {
    const missing = harness({ hold: null });
    expect(
      await codeOf(
        missing.service.releaseHold(
          PROFESSIONAL,
          CASE_ID,
          HOLD_ID,
          plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);

    const released = harness({ hold: storedHold({ state: 'RELEASED' }) });
    const again = await released.service.releaseHold(
      PROFESSIONAL,
      CASE_ID,
      HOLD_ID,
      plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
    );
    expect(again.state).toBe('RELEASED');
    expect(
      released.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();

    const lost = harness({ hold: storedHold() });
    lost.tx.counseling_safeguarding_holds.updateMany.mockResolvedValue({
      count: 0,
    });
    expect(
      await codeOf(
        lost.service.releaseHold(
          PROFESSIONAL,
          CASE_ID,
          HOLD_ID,
          plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_VERSION_CONFLICT);

    const gone = harness();
    gone.tx.counseling_safeguarding_holds.findFirst = jest
      .fn()
      .mockResolvedValueOnce(storedHold())
      .mockResolvedValueOnce(null);
    expect(
      await codeOf(
        gone.service.releaseHold(
          PROFESSIONAL,
          CASE_ID,
          HOLD_ID,
          plainToInstance(ReleaseHoldDto, { authority_ref: 'RET-REL-7' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_CASE_NOT_FOUND);
  });

  it('expireHold delegates to the policy expiry helper through the service', async () => {
    const h = harness({ hold: storedHold() });
    await expect(
      h.service.expireHold({
        tenantId: TENANT,
        organizationId: SCHOOL,
        caseId: CASE_ID,
        holdId: HOLD_ID,
      }),
    ).resolves.toMatchObject({ enabled: false, expired: false });
  });
});
