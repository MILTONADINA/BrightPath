import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { CommPreferenceService } from './comm-preference.service';
import { CommPreferenceController } from './comm-preference.controller';
import { findCurrentPreference } from './comm-preference-rules.helper';
import type { CommPreferenceSetDto } from './dto/comm-preference.dto';

/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001). A person sets one channel and
 * purpose preference, withdraws consent or re-subscribes. Versions are append-only; an
 * earlier opt-out is never erased; only the person's own linked user may write.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';
const OWNER_USER = '33333333-3333-4333-8333-333333333333';
const STRANGER = '44444444-4444-4444-8444-444444444444';
const FIRST_INTENT = '55555555-5555-4555-8555-555555555555';
const SECOND_INTENT = '66666666-6666-4666-8666-666666666666';
const THIRD_INTENT = '77777777-7777-4777-8777-777777777777';

type Row = Record<string, unknown>;

function harness(
  options: { guardianUser?: string | null; conflictOnCreate?: boolean } = {},
) {
  const rows: Row[] = [];
  const audit: Row[] = [];
  const preferences = {
    findFirst: jest.fn(async (args: { where: Row; orderBy?: unknown }) => {
      const hits = rows.filter((row) =>
        Object.entries(args.where).every(([key, value]) =>
          key === 'effective_at'
            ? (row.effective_at as Date) <= (value as { lte: Date }).lte
            : row[key] === value,
        ),
      );
      hits.sort((a, b) => (b.version as number) - (a.version as number));
      return hits[0] ?? null;
    }),
    findMany: jest.fn(async (args: { where: Row; take?: number }) =>
      rows
        .filter((row) =>
          Object.entries(args.where).every(
            ([key, value]) => row[key] === value,
          ),
        )
        .sort((a, b) => (b.version as number) - (a.version as number))
        .slice(0, args.take),
    ),
    create: jest.fn(async (args: { data: Row }) => {
      if (options.conflictOnCreate) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
      const row = { id: `pref-${rows.length + 1}`, ...args.data };
      rows.push(row);
      return row;
    }),
  };
  const prisma = {
    guardians: {
      findFirst: jest.fn(async (args: { where: Row }) =>
        args.where.id === PERSON
          ? {
              user_id:
                options.guardianUser === undefined
                  ? OWNER_USER
                  : options.guardianUser,
            }
          : null,
      ),
    },
    comm_preferences: preferences,
    audit_logs: {
      create: jest.fn(async (args: { data: Row }) => {
        audit.push(args.data);
        return args.data;
      }),
    },
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  return {
    prisma,
    rows,
    audit,
    service: new CommPreferenceService(prisma as never, {
      // FR-024: these cases exercise the checks that follow a granted capability.
      isGranted: () => Promise.resolve(true),
    }),
  };
}

function dto(over: Partial<CommPreferenceSetDto> = {}): CommPreferenceSetDto {
  return {
    intent_id: FIRST_INTENT,
    person_ref: PERSON,
    purpose: 'guardian_messaging',
    channel: 'sms',
    state: 'opted_out',
    ...over,
  };
}

describe('FR-012 a person sets, withdraws and re-subscribes a purpose-and-channel preference', () => {
  it('writes an append-only version with its audit row for the person’s own user', async () => {
    const { service, rows, audit } = harness();
    const result = await service.set(TENANT, OWNER_USER, dto());

    expect(result).toMatchObject({
      version: 1,
      state: 'opted_out',
      purpose: 'guardian_messaging',
      channel: 'sms',
    });
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      basis: 'consent',
      actor_id: OWNER_USER,
    });
    expect(audit).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: OWNER_USER,
        resource_type: 'comm_preference',
      }),
    ]);
  });

  it('refuses anyone but the person’s own linked user, writing nothing', async () => {
    const { service, rows } = harness();
    await expect(service.set(TENANT, STRANGER, dto())).rejects.toThrow(
      new ForbiddenException('COMM_PREFERENCE_NOT_OWN'),
    );
    const unlinked = harness({ guardianUser: null });
    await expect(
      unlinked.service.set(TENANT, OWNER_USER, dto()),
    ).rejects.toThrow(new ForbiddenException('COMM_PREFERENCE_NOT_OWN'));
    await expect(
      service.set(
        TENANT,
        OWNER_USER,
        dto({ person_ref: '88888888-8888-4888-8888-888888888888' }),
      ),
    ).rejects.toThrow(new ForbiddenException('COMM_PREFERENCE_NOT_OWN'));
    expect(rows).toHaveLength(0);
  });

  it('re-subscription is a new version that keeps the earlier opt-out as evidence', async () => {
    const { service, rows } = harness();
    await service.set(TENANT, OWNER_USER, dto());
    const resub = await service.set(
      TENANT,
      OWNER_USER,
      dto({ intent_id: SECOND_INTENT, state: 'opted_in' }),
    );

    expect(resub.version).toBe(2);
    expect(rows.map((row) => row.state)).toEqual(['opted_out', 'opted_in']);
  });

  it('replays a reused intent and refuses a different request under it', async () => {
    const { service, rows } = harness();
    const first = await service.set(TENANT, OWNER_USER, dto());
    const replay = await service.set(TENANT, OWNER_USER, dto());

    expect(replay.id).toBe(first.id);
    expect(rows).toHaveLength(1);
    await expect(
      service.set(TENANT, OWNER_USER, dto({ state: 'opted_in' })),
    ).rejects.toThrow(new ConflictException('COMM_PREFERENCE_INTENT_REUSED'));
  });

  it('refuses an effective time in the past and accepts a future one', async () => {
    const { service } = harness();
    await expect(
      service.set(
        TENANT,
        OWNER_USER,
        dto({ effective_at: '2020-01-01T00:00:00.000Z' }),
      ),
    ).rejects.toThrow(
      new BadRequestException('COMM_PREFERENCE_EFFECTIVE_IN_PAST'),
    );
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await expect(
      service.set(
        TENANT,
        OWNER_USER,
        dto({ intent_id: THIRD_INTENT, effective_at: future }),
      ),
    ).resolves.toMatchObject({ version: 1 });
  });

  it('maps a concurrent duplicate version to a conflict', async () => {
    const { service } = harness({ conflictOnCreate: true });
    await expect(service.set(TENANT, OWNER_USER, dto())).rejects.toThrow(
      new ConflictException('COMM_PREFERENCE_VERSION_CONFLICT'),
    );
  });

  it('lists the latest version per purpose and channel for the person only', async () => {
    const { service } = harness();
    await service.set(TENANT, OWNER_USER, dto());
    await service.set(
      TENANT,
      OWNER_USER,
      dto({ intent_id: SECOND_INTENT, state: 'opted_in' }),
    );
    await service.set(
      TENANT,
      OWNER_USER,
      dto({ intent_id: THIRD_INTENT, purpose: 'payer_notices' }),
    );

    const listed = await service.current(TENANT, OWNER_USER, PERSON);
    expect(listed.items).toHaveLength(2);
    expect(
      listed.items.find((i) => i.purpose === 'guardian_messaging'),
    ).toMatchObject({ state: 'opted_in', version: 2 });
    await expect(service.current(TENANT, STRANGER, PERSON)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('findCurrentPreference ignores a version that is not yet effective', async () => {
    const { prisma, rows } = harness();
    rows.push({
      tenant_id: TENANT,
      person_ref: PERSON,
      purpose: 'guardian_messaging',
      channel: 'sms',
      state: 'opted_out',
      version: 1,
      effective_at: new Date(Date.now() + 3_600_000),
    });
    await expect(
      findCurrentPreference(
        prisma as never,
        TENANT,
        PERSON,
        'guardian_messaging',
        'sms',
        new Date(),
      ),
    ).resolves.toBeNull();
  });

  it('takes tenant and actor from the session, not the body', async () => {
    const service = {
      set: jest.fn(async () => ({})),
      current: jest.fn(async () => ({})),
    };
    const controller = new CommPreferenceController(
      service as never,
      { requestSchoolId: () => Promise.resolve(null) } as never,
    );
    const req = { user: { sub: OWNER_USER, tenant_id: TENANT } };

    await controller.set(
      { ...dto(), actor_id: STRANGER } as never,
      req as never,
    );
    await controller.current({ person_ref: PERSON }, req as never);

    expect(service.set).toHaveBeenCalledWith(
      TENANT,
      OWNER_USER,
      expect.anything(),
      { schoolId: null, sessionId: null },
    );
    expect(service.current).toHaveBeenCalledWith(TENANT, OWNER_USER, PERSON);
  });
});
