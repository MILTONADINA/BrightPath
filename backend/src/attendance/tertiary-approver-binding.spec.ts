/**
 * The tertiary attendance approver ports over the real school-named adapter
 * (features/feature-85, feature 30 FR-026): a named person is admitted; an
 * unnamed person, the record's own subject, another school and a nomination
 * revoked before the write are refused.
 *
 * ROLE-LABEL CASE: the admitted person's school membership is a `user_roles`
 * row. Admission by a stored grant alone waits for staff admission.
 */
import { ContextIdFactory } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAttendanceEvidenceStore } from '../tertiary-attendance/tertiary-attendance-evidence-flow.helper';
import { TertiaryAttendanceModule } from '../tertiary-attendance/tertiary-attendance.module';
import { AttendanceNamedApprovers } from '../tertiary-attendance/tertiary-attendance-policy.helper';
import { TertiaryAttendanceDecisionsModule } from './tertiary-attendance-decisions.module';
import { TertiaryGrantLifecycleService } from './tertiary-grant-lifecycle.service';

// Not yet on the closed list: see wave-f-families.spec-helper.
jest.mock('../approver-grants/approver-families', () =>
  jest
    .requireActual<typeof import('../wiring/wave-f-families.spec-helper')>(
      '../wiring/wave-f-families.spec-helper',
    )
    .familiesWith(
      'attendance_session',
      'attendance_unit',
      'attendance_qr',
      'attendance_remark',
      'attendance_capture',
      'attendance_card_revocation',
      'tertiary_attendance_capability_grant',
      'tertiary_attendance_rule',
    ),
);

const CARD = '50000000-0000-4000-8000-000000000001';
const scope = { tenantId: TENANT, organizationId: SCHOOL };
const actor = (userId: string) => ({ ...scope, userId });
const dto = {
  intent_id: '50000000-0000-4000-8000-000000000002',
  user_id: OTHER,
  capability: 'tertiary.attendance.appeal.file' as const,
  // Relative to the clock: a literal date fails once it has passed (SEC-019).
  expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
  reason: 'r',
};

type Sql = { sql: string };

/** The approver-grant tables plus the statements the two paths issue. */
function setup() {
  const w = world();
  const grants = {
    findFirst: jest.fn(() => Promise.resolve(null)),
    count: jest.fn(() => Promise.resolve(0)),
    create: jest.fn(({ data }: { data: object }) =>
      Promise.resolve({ id: 'grant-1', ...data }),
    ),
  };
  const cards = {
    updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
    findFirst: jest.fn(() =>
      Promise.resolve({
        card_uid: 'c',
        principal_id: ADMIN,
        revoked: true,
        shared: false,
      }),
    ),
  };
  const answers = (query: Sql): unknown[] => {
    if (query.sql?.includes('AS epoch_ms'))
      return [{ epoch_ms: w.clock.now.getTime(), isolation: 'read committed' }];
    if (query.sql?.includes('clock_timestamp() AS now'))
      return [{ now: w.clock.now }];
    if (query.sql?.includes('FROM public.schools'))
      return [{ organization_id: SCHOOL }];
    if (query.sql?.includes('FROM public.user_roles')) return [{ present: 1 }];
    if (query.sql?.includes('attendance_nfc_cards'))
      return [{ id: CARD, principal_id: ADMIN }];
    return [];
  };
  const db = {
    ...w.db,
    $queryRaw: jest.fn((query: Sql) => Promise.resolve(answers(query))),
    tertiary_attendance_capability_grants: grants,
    attendance_nfc_cards: cards,
    course_attendance_receipts: {
      findFirst: jest.fn(() => Promise.resolve(null)),
      create: jest.fn(() => Promise.resolve({})),
    },
    $transaction: <R>(run: (tx: unknown) => Promise<R>): Promise<R> => run(db),
  };
  const nominate = (family: string, principal = PERSON) =>
    w.nominated({
      principal_id: principal,
      operations: [`school.named_approver.${family}`],
      effective_to: null,
    });
  return { w, db, grants, cards, nominate };
}

async function compile(
  module:
    typeof TertiaryAttendanceModule | typeof TertiaryAttendanceDecisionsModule,
  db: object,
) {
  const app: TestingModule = await Test.createTestingModule({
    // PrismaModule is global in the application.
    imports: [PrismaModule, module],
  })
    .overrideProvider(PrismaService)
    .useValue(asPrisma(db))
    .compile();
  const context = ContextIdFactory.create();
  app.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  return <T>(token: abstract new (...args: never[]) => T): Promise<T> =>
    app.select(module).resolve(token, context, { strict: true });
}

const refused = { code: 'TERTIARY.POLICY.MISSING' };

describe('attendance decision records over the school-named approver', () => {
  it('the port admits only a person this school named for the family', async () => {
    const t = setup();
    t.nominate('tertiary_attendance_rule');
    const resolve = await compile(TertiaryAttendanceDecisionsModule, t.db);
    const port = await resolve(AttendanceNamedApprovers);
    const ask = (school: string, person: string) =>
      port.isNamedApprover(school, 'tertiary_attendance_rule', person);
    await expect(ask(SCHOOL, PERSON)).resolves.toBe(true);
    await expect(ask(SCHOOL, OTHER)).resolves.toBe(false);
    await expect(ask(SIBLING, PERSON)).resolves.toBe(false);
    await expect(
      port.isNamedApprover(SCHOOL, 'attendance_qr', PERSON),
    ).resolves.toBe(false);
  });

  it('a named person grants another; an unnamed person and the subject are refused', async () => {
    const t = setup();
    t.nominate('tertiary_attendance_capability_grant');
    const resolve = await compile(TertiaryAttendanceDecisionsModule, t.db);
    const service = await resolve(TertiaryGrantLifecycleService);
    await expect(service.grant(actor(ADMIN), dto)).rejects.toMatchObject(
      refused,
    );
    await expect(
      service.grant(actor(PERSON), { ...dto, user_id: PERSON }),
    ).rejects.toMatchObject(refused);
    expect(t.grants.create).not.toHaveBeenCalled();
    await expect(service.grant(actor(PERSON), dto)).resolves.toMatchObject({
      id: 'grant-1',
    });
  });

  it('rechecks under the school lock: a nomination revoked during the wait grants nothing', async () => {
    const t = setup();
    const grant = t.nominate('tertiary_attendance_capability_grant');
    t.w.db.$executeRaw.mockImplementation((query) => {
      if (String(query?.values?.[0]).startsWith('access-role-grants:'))
        t.w.db.access_grant_revocations.rows.push({
          grant_id: grant.id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          revoked_at: new Date(),
        });
      return Promise.resolve(1);
    });
    const resolve = await compile(TertiaryAttendanceDecisionsModule, t.db);
    const service = await resolve(TertiaryGrantLifecycleService);
    await expect(service.grant(actor(PERSON), dto)).rejects.toMatchObject(
      refused,
    );
    expect(t.grants.create).not.toHaveBeenCalled();
  });
});

describe('lost-card revocation over the school-named approver (capture module)', () => {
  const write = (revokedBy: string) => ({
    intentId: 'revoke-1',
    idempotencyKey: 'revoke-0001',
    reason: 'lost' as const,
    revokedBy,
    sessionId: null,
    card: { cardUid: 'c', principalId: ADMIN, revoked: true, shared: false },
  });

  it('admits the named approver; refuses an unnamed person and the holder', async () => {
    const t = setup();
    t.nominate('attendance_card_revocation');
    t.nominate('attendance_card_revocation', ADMIN);
    const resolve = await compile(TertiaryAttendanceModule, t.db);
    const store = await resolve(TertiaryAttendanceEvidenceStore);
    for (const person of [OTHER, ADMIN])
      await expect(
        store.revokeNfcCard(scope, CARD, write(person)),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    expect(t.cards.updateMany).not.toHaveBeenCalled();
    await expect(
      store.revokeNfcCard(scope, CARD, write(PERSON)),
    ).resolves.toMatchObject({ revoked: true });
    expect(t.cards.updateMany).toHaveBeenCalledTimes(1);
  });
});
