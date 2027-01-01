import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  COMMUNICATION_PENDING_CELLS,
  COMMUNICATION_PILOT_ROWS,
  GLOBAL_ACCEPTANCE_CELLS,
  communicationRowActivatable,
  communicationRowCells,
} from './communication-activation.register';
import { UserBlockService } from './user-block.service';
import { CommPreferenceService } from './comm-preference.service';
import { MessageReportService } from './message-report.service';
import { CommEmergencyService } from './emergency/comm-emergency.service';
import { MessagesMarkReadService } from '../messages/messages-mark-read.service';
import { MessagesConversationsService } from '../messages/messages-conversations.service';
import { CommOutboxService } from './outbox/comm-outbox.service';
import {
  evaluateQuietHours,
  type QuietHoursPolicy,
} from './cross-cutting/comm-quiet-hours.helper';
import {
  addExactCost,
  parseProviderCost,
  toExactMinorUnits,
} from './cross-cutting/comm-channel-cost.helper';
import {
  ACTOR as OUTBOX_ACTOR,
  ENQUEUE_INTENT,
  LEARNER_A,
  SCHOOL as OUTBOX_SCHOOL,
  TENANT as OUTBOX_TENANT,
  buildFake,
} from './outbox/comm-outbox-fake.spec-helper';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013): per-row register applicability and the
 * cross-cutting obligations each atomic row must already meet so the LB-06 review can
 * settle its PENDING cells without rework. Every row is checked against its own cells and
 * through its own real service (AC-004 one intent per mutation, AC-006 school time zone
 * and exact money).
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ALICE = '33333333-3333-4333-8333-333333333333';
const BOB = '44444444-4444-4444-8444-444444444444';
const GUARDIAN = '66666666-6666-4666-8666-666666666666';
const CONV = '22222222-2222-4222-8222-222222222222';
const MSG = '99999999-9999-4999-8999-999999999999';
const SCHOOL = '77777777-7777-4777-8777-777777777777';
const granted = { isGranted: async () => true };
const uuid = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

type Row = Record<string, unknown>;
const match = (row: Row, where: Row): boolean =>
  Object.entries(where).every(([k, v]) => row[k] === v);

/** The two PENDING cells of an atomic pilot row, every other cell APPLIES. */
function expectPilotCells(requirementId: string): void {
  const cells = communicationRowCells(requirementId)!;
  expect(Object.keys(cells)).toEqual([...GLOBAL_ACCEPTANCE_CELLS]);
  for (const cell of GLOBAL_ACCEPTANCE_CELLS) {
    const pending = cell === 'BP_GLOBAL_AC_005' || cell === 'BP_GLOBAL_AC_006';
    expect(cells[cell]).toBe(pending ? 'PENDING' : 'APPLIES');
  }
  // A PENDING cell blocks activation of its row; it is never read as satisfied.
  expect(communicationRowActivatable(requirementId)).toBe(false);
}

describe('feature-09 FR-026 register row proofs', () => {
  it('BP-GLOBAL-AC-013 FR-026 NOT_PROVEN (this register-only test does not exercise runtime activation; see communication-activation.row-proof-w15-feature-09.spec.ts): every one of the 21 rows carries all 13 explicit cells with the spec applicability and communicationRowActivatable() is false for a PENDING row and an unknown row', () => {
    const rows = Object.keys(COMMUNICATION_PENDING_CELLS);
    expect(rows).toHaveLength(21);
    expect(new Set(rows).size).toBe(21);
    const pilot = new Set<string>(COMMUNICATION_PILOT_ROWS);
    expect(pilot.size).toBe(6);
    for (const id of rows) {
      const cells = communicationRowCells(id)!;
      expect(Object.keys(cells)).toHaveLength(13);
      // AC-013 APPLIES on every row; PENDING cells never include it.
      expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
      const pending = GLOBAL_ACCEPTANCE_CELLS.filter(
        (c) => cells[c] === 'PENDING',
      );
      expect(pending).toEqual(
        pilot.has(id)
          ? ['BP_GLOBAL_AC_005', 'BP_GLOBAL_AC_006']
          : GLOBAL_ACCEPTANCE_CELLS.slice(0, 12),
      );
      expect(communicationRowActivatable(id)).toBe(false);
    }
    expect(communicationRowCells('BP-COMMS-UNKNOWN-001')).toBeNull();
    expect(communicationRowActivatable('BP-COMMS-UNKNOWN-001')).toBe(false);
    // The register cannot be loosened at run time.
    expect(Object.isFrozen(COMMUNICATION_PENDING_CELLS)).toBe(true);
  });

  it('BP-COMMS-BLOCK-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, and one block intent never creates a second block', async () => {
    expectPilotCells('BP-COMMS-BLOCK-001');
    const blocks: Row[] = [];
    const tx = {
      $executeRaw: jest.fn(async () => 1),
      comm_user_blocks: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            blocks.find((b) => match(b, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            id: uuid(blocks.length + 1),
            updated_at: new Date(),
            ...data,
          };
          blocks.push(row);
          return row;
        }),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      ...tx,
      profiles: { findFirst: jest.fn(async () => ({ id: BOB })) },
      $transaction: jest.fn(async (fn: (c: typeof tx) => unknown) => fn(tx)),
    };
    const service = new UserBlockService(prisma as never, granted);
    const dto = { intent_id: uuid(900), blockee_id: BOB };
    const first = await service.block(TENANT, ALICE, dto);
    const again = await service.block(TENANT, ALICE, dto);
    expect(again.id).toBe(first.id);
    expect(blocks).toHaveLength(1);
    // The intent is bound to its caller: another user reusing it is refused.
    await expect(service.block(TENANT, GUARDIAN, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(blocks).toHaveLength(1);
  });

  it('BP-COMMS-EMERGENCY-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, and one initiate intent never opens a second incident', async () => {
    expectPilotCells('BP-COMMS-EMERGENCY-001');
    const incidents: Row[] = [];
    const steps: Row[] = [];
    const prisma: Record<string, unknown> = {
      organizations: {
        findFirst: jest.fn(async ({ where }: { where: Row }) =>
          where.tenant_id === TENANT && where.id === SCHOOL
            ? { id: SCHOOL }
            : null,
        ),
      },
      comm_emergency_incidents: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            incidents.find((r) => match(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            id: uuid(500 + incidents.length),
            exception_reason: null,
            after_action_ref: null,
            created_at: new Date(),
            updated_at: new Date(),
            ...data,
          };
          incidents.push(row);
          return row;
        }),
      },
      comm_emergency_steps: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            steps.find((r) => match(r, where)) ?? null,
        ),
        findMany: jest.fn(async () => steps),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            id: uuid(700 + steps.length),
            created_at: new Date(),
            ...data,
          };
          steps.push(row);
          return row;
        }),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$executeRaw = jest.fn(async () => 1);
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    const service = new CommEmergencyService(prisma as never, granted, {
      isAdmitted: async () => true,
    });
    const dto = {
      intent_id: uuid(901),
      organization_id: SCHOOL,
      authority_ref: 'authority:principal-on-duty',
      purpose_code: 'life_safety',
    };
    const first = await service.initiate(TENANT, ALICE, dto as never);
    const again = await service.initiate(TENANT, ALICE, { ...dto } as never);
    expect(again.id).toBe(first.id);
    expect(incidents).toHaveLength(1);
    await expect(
      service.initiate(TENANT, ALICE, {
        ...dto,
        purpose_code: 'other',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(incidents).toHaveLength(1);
  });

  it('BP-COMMS-PREFERENCE-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, and one preference intent writes one version', async () => {
    expectPilotCells('BP-COMMS-PREFERENCE-001');
    const preferences: Row[] = [];
    const tx = {
      $executeRaw: jest.fn(async () => 1),
      comm_preferences: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            preferences
              .filter((p) => match(p, where))
              .sort(
                (a, b) => (b.version as number) - (a.version as number),
              )[0] ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = { id: uuid(preferences.length + 1), ...data };
          preferences.push(row);
          return row;
        }),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      ...tx,
      guardians: { findFirst: jest.fn(async () => ({ user_id: ALICE })) },
      $transaction: jest.fn(async (fn: (c: typeof tx) => unknown) => fn(tx)),
    };
    const service = new CommPreferenceService(prisma as never, granted);
    const dto = {
      intent_id: uuid(902),
      person_ref: GUARDIAN,
      purpose: 'guardian_messaging',
      channel: 'sms',
      state: 'opted_out',
    };
    const first = await service.set(TENANT, ALICE, dto as never);
    const again = await service.set(TENANT, ALICE, dto as never);
    expect(again.id).toBe(first.id);
    expect(preferences).toHaveLength(1);
    await expect(
      service.set(TENANT, ALICE, { ...dto, state: 'opted_in' } as never),
    ).rejects.toThrow('COMM_PREFERENCE_INTENT_REUSED');
    expect(preferences).toHaveLength(1);
  });

  it('BP-COMMS-PROVIDER-CHANNEL-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, quiet hours run in the school time zone, cost is exact minor units with currency, and one dispatch intent is one batch', async () => {
    expectPilotCells('BP-COMMS-PROVIDER-CHANNEL-001');
    // AC-006 quiet hours: 22:00-06:00 in the school's own zone (Dar es Salaam, UTC+3).
    const school: QuietHoursPolicy = {
      version: 1,
      window_kind: 'daily',
      start_minute: 22 * 60,
      end_minute: 6 * 60,
      timezone: 'Africa/Dar_es_Salaam',
    };
    const late = new Date('2026-11-10T20:00:00.000Z'); // 23:00 local
    expect(evaluateQuietHours(school, late)).toEqual({
      kind: 'defer',
      resumeAt: new Date('2026-11-11T03:00:00.000Z'), // 06:00 local
    });
    expect(
      evaluateQuietHours(school, new Date('2026-11-10T12:00:00.000Z')),
    ).toEqual({
      kind: 'dispatch',
    });
    // The same instant under a UTC policy is outside the window: the zone decides.
    expect(evaluateQuietHours({ ...school, timezone: 'UTC' }, late)).toEqual({
      kind: 'dispatch',
    });
    expect(evaluateQuietHours(null, late)).toMatchObject({ kind: 'suppress' });
    // AC-006 exact money: minor units, currency, never rounded or mixed.
    const kes = toExactMinorUnits('0.80', 'KES')!;
    expect(String(kes.minor)).toBe('80');
    expect(kes.currency).toBe('KES');
    expect(toExactMinorUnits('0.805', 'KES')).toBeNull();
    expect(parseProviderCost('KES 0.8000')).toMatchObject({ currency: 'KES' });
    expect(() =>
      addExactCost(kes, { minor: new Prisma.Decimal(5), currency: 'USD' }),
    ).toThrow('COMM_COST_CURRENCY_MISMATCH');
    // AC-004: one intent_id is one dispatch batch, replayed rather than repeated.
    const fake = buildFake();
    const service = new CommOutboxService(fake.prisma as never, granted);
    const request = {
      intent_id: ENQUEUE_INTENT,
      organization_id: OUTBOX_SCHOOL,
      purpose: 'guardian_messaging' as const,
      body: 'Meeting at 9 tomorrow',
      learner_refs: [LEARNER_A],
    };
    const first = await service.enqueue(OUTBOX_TENANT, OUTBOX_ACTOR, request);
    const again = await service.enqueue(OUTBOX_TENANT, OUTBOX_ACTOR, request);
    expect(again).toMatchObject({ replayed: true, queued: first.queued });
    expect(fake.outbox).toHaveLength(1);
    await expect(
      service.enqueue(OUTBOX_TENANT, OUTBOX_ACTOR, {
        ...request,
        body: 'Another text',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-COMMS-READ-ACK-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, and a repeated or out-of-order acknowledgement never moves the watermark back', async () => {
    expectPilotCells('BP-COMMS-READ-ACK-001');
    const early = new Date('2026-11-10T09:00:00Z');
    const late = new Date('2026-11-10T11:00:00Z');
    const messages: Record<string, Date> = { early_msg: early, late_msg: late };
    let lastRead: Date | null = null;
    const prisma = {
      conversation_participants: {
        findFirst: jest.fn(async () => ({ user_id: ALICE })),
      },
      conversation_messages: {
        findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
          id: where.id,
          created_at: messages[where.id],
        })),
      },
      // Evaluates the operator the real SQL text uses; the monotonic guard lives in the
      // SQL (GREATEST), not in this fake. LEAST or a bare overwrite gives other results.
      $executeRaw: jest.fn(async (sql: Prisma.Sql) => {
        const text = sql.strings.join('?');
        const readAt = sql.values[0] as Date;
        const op = /(GREATEST|LEAST)\(\s*COALESCE\(last_read_at/.exec(text);
        if (op?.[1] === 'GREATEST') {
          lastRead = lastRead && lastRead > readAt ? lastRead : readAt;
        } else if (op?.[1] === 'LEAST') {
          lastRead = lastRead && lastRead < readAt ? lastRead : readAt;
        } else {
          lastRead = readAt;
        }
        return 1;
      }),
    };
    const marker = new MessagesMarkReadService(
      prisma as never,
      new MessagesConversationsService(prisma as never, {} as never),
    );
    await marker.markAsRead(CONV, 'late_msg', ALICE, TENANT);
    expect(lastRead).toEqual(late);
    // Offline, out of order: the older acknowledgement arrives afterwards, twice.
    await marker.markAsRead(CONV, 'early_msg', ALICE, TENANT);
    await marker.markAsRead(CONV, 'early_msg', ALICE, TENANT);
    expect(lastRead).toEqual(late);
    // The real SQL: one statement, GREATEST over the stored cursor, fully scoped.
    const sqls = prisma.$executeRaw.mock.calls.map((c) => c[0] as Prisma.Sql);
    expect(sqls).toHaveLength(3);
    for (const sql of sqls) {
      const text = sql.strings.join('?').replace(/\s+/g, ' ');
      expect(text).toContain('GREATEST( COALESCE(last_read_at, ?), ? )');
      expect(text).toContain('conversation_id = ?');
      expect(text).toContain('user_id = ?');
      expect(text).toContain('tenant_id = ?');
      expect(sql.values).toEqual(expect.arrayContaining([CONV, ALICE, TENANT]));
    }
    // The time comes from the stored message, never from the caller.
    expect(prisma.conversation_messages.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          conversation_id: CONV,
        }),
      }),
    );
  });

  it('BP-COMMS-REPORT-001 FR-026 NOT_PROVEN (row partial until AC-013): the row carries AC-005 and AC-006 PENDING only, and one report intent files one report that another caller cannot reuse', async () => {
    expectPilotCells('BP-COMMS-REPORT-001');
    const reports: Row[] = [];
    const tx = {
      $executeRaw: jest.fn(async () => 1),
      comm_message_reports: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            reports.find((r) => match(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            id: uuid(reports.length + 1),
            created_at: new Date(),
            ...data,
          };
          reports.push(row);
          return row;
        }),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      ...tx,
      conversation_participants: {
        findFirst: jest.fn(async () => ({ id: 'p' })),
      },
      conversation_messages: {
        findFirst: jest.fn(async () => ({
          id: MSG,
          conversation_id: CONV,
          sender_id: BOB,
          content: 'a message',
          created_at: new Date('2026-11-10T10:00:00Z'),
        })),
      },
      $transaction: jest.fn(async (fn: (c: typeof tx) => unknown) => fn(tx)),
    };
    const service = new MessageReportService(prisma as never, granted);
    const dto = {
      intent_id: uuid(903),
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'abuse',
      reason_code: 'harassment',
    };
    const first = await service.create(TENANT, ALICE, dto as never);
    const again = await service.create(TENANT, ALICE, dto as never);
    expect(again.id).toBe(first.id);
    expect(reports).toHaveLength(1);
    await expect(
      service.create(TENANT, GUARDIAN, dto as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(reports).toHaveLength(1);
  });
});
