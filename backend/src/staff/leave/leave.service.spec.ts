import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { WL_CODES } from '../../common/graph-work-and-leave-policy-helper';
import { readProjectedRequest } from './leave-projection.helper';
import {
  cancelLeaveRequestTx,
  committedTwin,
  decideLeaveRequestTx,
} from './leave-cancel.helper';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import { CancelLeaveRequestDto } from './dto/cancel-leave-request.dto';
import { DenyLeaveRequestDto } from './dto/deny-leave-request.dto';
import { RejectLeaveRequestDto } from './dto/reject-leave-request.dto';
import { ReconcileDto } from '../dto/work-and-leave.dto';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  HOD2,
  O1,
  O2,
  HQ,
  S1,
  S2,
  S3,
  SX,
  T,
  U1,
  U2,
  UX,
  actor,
  createWorld,
  intent,
  refused,
  uniqueError,
  validates,
  type Row,
  type World,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * LeaveService over the append-only ledger (feature 43). The REAL facade,
 * request/balance services and helpers run against the in-memory Prisma
 * double. The invariants the repo kept re-finding (R6-22, R6-06, R13, R35-02,
 * R39-01, R62, R71-05, R77, R92) are kept as named cases.
 */
const TYPES = [
  { code: 'annual', label: 'Annual', half_days_allowed: false },
  { code: 'sick', label: 'Sick', half_days_allowed: true },
];

async function seed(w: World, days = '10', staffId = S1) {
  await w.leaveService.publishPolicy(actor(ADMIN), {
    organization_id: O1,
    expected_version: 0,
    effective_from: '2026-01-01',
    leave_types: TYPES,
    authority_ref: 'SIGNED-1',
    intent_id: intent(),
  } as never);
  for (const leave_type of ['annual', 'sick']) {
    await w.leaveService.postEntry(actor(ADMIN), staffId, {
      leave_type,
      entry_type: 'ACCRUAL',
      days,
      effective_on: '2026-01-01',
      reason: 'grant',
      intent_id: intent(),
    });
  }
}

const RACE_INTENT = randomUUID();

const body = (extra: Partial<CreateLeaveRequestDto> = {}) =>
  ({
    tenant_id: 'ignored',
    staff_id: 'ignored',
    leave_type: 'annual',
    start_date: '2026-06-01',
    end_date: '2026-06-03',
    total_days: 99,
    reason: 'Trip',
    intent_id: intent(),
    ...extra,
  }) as CreateLeaveRequestDto;

const file = (
  w: World,
  user = U1,
  extra: Partial<CreateLeaveRequestDto> = {},
) => w.leaveService.createRequest(body(extra), actor(user));

const verdict = (
  expected_version = 1,
  extra: Record<string, unknown> = {},
) => ({
  decision: 'APPROVED' as const,
  expected_version,
  intent_id: intent(),
  ...extra,
});

const ledger = (w: World, type: string) =>
  w.rows('leave_balance_ledger').filter((e) => e.entry_type === type);

/** The stored head row: responses are projections, the table is the record. */
const stored = (w: World, id: unknown) =>
  w.rows('staff_leave_requests').find((r) => r.id === id) as Row;

/** Internal bookkeeping and confidential free text a response must not carry. */
const INTERNAL = [
  'tenant_id',
  'organization_id',
  'intent_id',
  'request_digest',
  'approved_by',
  'approved_at',
];

describe('LeaveService', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('createRequest', () => {
    it('counts and stores the same written calendar days for a same-day offset timestamp span', async () => {
      const w = createWorld();
      await seed(w, '4');

      const row = (await file(w, U1, {
        start_date: '2026-10-19T00:00:00+03:00',
        end_date: '2026-10-19T23:59:00+03:00',
      })) as Row;

      expect(row).toMatchObject({ requested_days: '1.00' });
      expect(String(row.start_date)).toContain('2026-10-19');
      expect(String(row.end_date)).toContain('2026-10-19');
    });

    it('refuses an insufficient balance as a coded 409 that names the balance and the request', async () => {
      const w = createWorld();
      await seed(w, '2');

      const failure = await refused(
        () => file(w),
        409,
        WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
      );

      expect(failure.details).toEqual({
        balance_days: '2.00',
        requested_days: '3.00',
      });
      expect(w.rows('staff_leave_requests')).toEqual([]);
    });

    it('binds every field of the request to its intent: a changed retry is a conflict, a faithful retry survives a later balance drop', async () => {
      const w = createWorld();
      await seed(w, '4');
      const one = intent();
      const first = (await file(w, U1, {
        intent_id: one,
        end_date: '2026-06-03',
      })) as Row;

      // the balance falls below the request after it was filed (another request
      // is approved), yet the retry of the first still returns the first
      const other = (await file(w, U1, {
        start_date: '2026-07-01',
        end_date: '2026-07-02',
      })) as Row;
      await w.leaveService.decide(actor(HOD), String(other.id), verdict());
      await expect(
        file(w, U1, { intent_id: one, end_date: '2026-06-03' }),
      ).resolves.toMatchObject({ id: first.id });

      // any changed field under the same intent is refused, nothing is written
      const before = w.rows('staff_leave_requests').length;
      for (const change of [
        { reason: 'A different reason' },
        { designated_decider_user_id: HOD },
        { reason_category: 'HEALTH' },
        { evidence: { category: 'HEALTH', reference: 'PAPER-9' } },
      ]) {
        await refused(
          () =>
            file(w, U1, {
              intent_id: one,
              end_date: '2026-06-03',
              ...change,
            }),
          409,
          WL_CODES.INTENT_CONFLICT,
        );
      }
      expect(w.rows('staff_leave_requests')).toHaveLength(before);
    });

    it('should create a pending request when the balance is sufficient, with its first version and an audit fact', async () => {
      const w = createWorld();
      await seed(w);

      const head = await file(w);

      expect(head).toMatchObject({
        staff_id: S1,
        leave_type: 'annual',
        status: 'pending',
        version: 1,
      });
      // the leaf and tenant are stamped server-side on the stored head; the
      // response is the requester's projection, never the raw table row
      expect(stored(w, head!.id)).toMatchObject({
        tenant_id: T,
        organization_id: O1,
      });
      for (const field of INTERNAL) expect(head).not.toHaveProperty(field);
      expect(w.rows('leave_request_versions')).toEqual([
        expect.objectContaining({
          leave_request_id: head!.id,
          version: 1,
          state: 'pending',
          requested_days: expect.objectContaining({ n: 3 }),
        }),
      ]);
      expect(
        w.rows('audit_logs').filter((a) => a.action === 'leave.requested'),
      ).toHaveLength(1);
      // filing a request never moves the ledger: nothing is spent until a decision
      expect(ledger(w, 'DEBIT')).toEqual([]);
    });

    it('R71-05: returns an existing OPEN request idempotently (no duplicate)', async () => {
      const w = createWorld();
      await seed(w);

      const dto = { intent_id: intent() };
      const first = await file(w, U1, dto);
      const second = await file(w, U1, dto);

      expect(second!.id).toBe(first!.id);
      expect(w.rows('staff_leave_requests')).toHaveLength(1);
    });

    it('replays the committed request for the same intent and refuses a changed payload', async () => {
      const w = createWorld();
      await seed(w);
      const dto = { intent_id: intent() };

      const first = await file(w, U1, dto);
      const again = await file(w, U1, dto);

      expect(again!.id).toBe(first!.id);
      await refused(
        () => file(w, U1, { ...dto, end_date: '2026-06-04' }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
      expect(w.rows('staff_leave_requests')).toHaveLength(1);
    });

    it('R92: rejects an inverted window (end_date < start_date) with 4xx', async () => {
      const w = createWorld();
      await seed(w);

      await expect(
        file(w, U1, { start_date: '2026-06-10', end_date: '2026-06-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        file(w, U1, { start_date: 'nope', end_date: '2026-06-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('R92: DERIVES total_days from the span (inclusive), ignoring the client value, and persists it', async () => {
      const w = createWorld();
      await seed(w);

      const head = await file(w, U1, {
        start_date: '2026-06-01',
        end_date: '2026-06-02',
        total_days: 1,
      });

      expect(stored(w, head!.id)).toMatchObject({ total_days: 2 });
      expect(head).toMatchObject({ requested_days: '2.00' });
    });

    it('R6-22: stamps the tenant and the caller own staff id; a body staff_id is never trusted', async () => {
      const w = createWorld();
      await seed(w);
      const dto = body({
        staff_id: S2,
        tenant_id: 'attacker-tenant',
      } as never);

      const head = await w.leaveService.createRequest(dto, actor(U1));

      expect(dto.staff_id).toBe(S1);
      expect(dto.tenant_id).toBe(T);
      expect(head).toMatchObject({ staff_id: S1 });
      expect(stored(w, head!.id)).toMatchObject({ tenant_id: T });
    });

    it('R6-22: a caller with no staff row cannot file and nothing is written', async () => {
      const w = createWorld();
      await seed(w);

      await expect(
        w.leaveService.createRequest(body(), actor(ADMIN)),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(w.rows('staff_leave_requests')).toEqual([]);
    });

    it('R6-22: the request service refuses a staff_id the caller does not own', async () => {
      const w = createWorld();
      await seed(w);

      await expect(
        w.requests.createRequest(body({ tenant_id: T, staff_id: S2 }), U1),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        w.requests.createRequest(
          body({ tenant_id: T, staff_id: randomUUID() }),
          U1,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('R6-22: accepts a caller matched via profile_id', async () => {
      const w = createWorld();
      await seed(w);
      const staff = w.rows('staff').find((s) => s.id === S1) as Row;
      staff.user_id = 'someone-else';
      staff.profile_id = U1;

      const head = await file(w);

      expect(head).toMatchObject({ staff_id: S1 });
    });

    it('R35-02: writes only allowlisted columns; a stray attachment_url that slips past validation is never stored or returned', async () => {
      const w = createWorld();
      await seed(w);

      const head = (await file(w, U1, {
        attachment_url: 'https://files.example/cert.pdf',
      } as never)) as Row;

      expect(head).not.toHaveProperty('attachment_url');
      expect(head).not.toHaveProperty('supporting_document_url');
      expect(stored(w, head.id).supporting_document_url ?? null).toBeNull();
    });

    it('keeps confidential evidence in the restricted table as a category and a typed reference', async () => {
      const w = createWorld();
      await seed(w);

      const head = (await file(w, U1, {
        reason_category: 'BEREAVEMENT',
        evidence: { category: 'BEREAVEMENT', reference: 'PAPER-044' },
      })) as Row;

      expect(head).not.toHaveProperty('evidence');
      expect(w.rows('leave_evidence')).toEqual([
        expect.objectContaining({
          leave_request_id: head.id,
          category: 'BEREAVEMENT',
          evidence_ref: 'PAPER-044',
          recorded_by: U1,
        }),
      ]);
    });

    it('refuses a leave type the school policy does not define, but not before a policy exists', async () => {
      const w = createWorld();
      await seed(w);

      await refused(
        () => file(w, U1, { leave_type: 'sabbatical' }),
        422,
        WL_CODES.LEAVE_TYPE_UNKNOWN,
      );
    });

    it('allows part days only where the policy allows them for that type', async () => {
      const w = createWorld();
      await seed(w);

      const sick = await file(w, U1, {
        leave_type: 'sick',
        start_date: '2026-06-01',
        end_date: '2026-06-01',
        requested_days: '0.50',
      });
      expect(sick!.requested_days).toBe('0.50');

      await refused(
        () =>
          file(w, U1, {
            leave_type: 'annual',
            start_date: '2026-07-01',
            end_date: '2026-07-01',
            requested_days: '0.50',
          }),
        422,
        WL_CODES.LEAVE_DAYS_INVALID,
      );
      await refused(
        () =>
          file(w, U1, {
            leave_type: 'sick',
            start_date: '2026-08-03',
            end_date: '2026-08-03',
            requested_days: '2.00',
          }),
        422,
        WL_CODES.LEAVE_DAYS_INVALID,
      );
    });

    it('requires the designated decider to manage the same school', async () => {
      const w = createWorld();
      await seed(w);

      const head = await file(w, U1, { designated_decider_user_id: HOD });
      expect(head).toMatchObject({ designated_decider_user_id: HOD });

      await expect(
        file(w, U1, {
          start_date: '2026-09-01',
          end_date: '2026-09-01',
          designated_decider_user_id: ADMIN_X,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('findAll (manager queue)', () => {
    it('is keyset-paged with a cursor, never unbounded, and shows category and dates only', async () => {
      const w = createWorld();
      await seed(w, '30');
      for (let day = 1; day <= 5; day += 1) {
        const d = `2026-06-0${day}`;
        await file(w, U1, {
          start_date: d,
          end_date: d,
          reason: `private reason ${day}`,
          reason_category: 'FAMILY',
          attachment_url: 'https://files.example/x.pdf',
        });
      }

      const first = await w.leaveService.findAll(actor(HOD), {
        limit: 2,
      } as never);
      const second = await w.leaveService.findAll(actor(HOD), {
        limit: 2,
        after: first.meta.nextCursor!,
      } as never);
      const third = await w.leaveService.findAll(actor(HOD), {
        limit: 2,
        after: second.meta.nextCursor!,
      } as never);

      expect(first.meta).toMatchObject({ total: 5, limit: 2, hasMore: true });
      expect(second.meta.hasMore).toBe(true);
      expect(third).toMatchObject({
        data: [expect.anything()],
        meta: { hasMore: false, nextCursor: null },
      });
      const ids = [...first.data, ...second.data, ...third.data].map(
        (r) => r.id,
      );
      expect(new Set(ids).size).toBe(5);
      for (const row of [...first.data, ...second.data]) {
        expect(row).toMatchObject({ reason_category: 'FAMILY' });
        expect(row).not.toHaveProperty('reason');
        expect(row).not.toHaveProperty('supporting_document_url');
        expect(row).not.toHaveProperty('rejection_reason');
      }
    });

    it('caps the page size at 100 and defaults to 25', async () => {
      const w = createWorld();
      await seed(w, '30');
      await file(w);

      await expect(
        w.leaveService.findAll(actor(HOD), { limit: 500 } as never),
      ).resolves.toMatchObject({ meta: { limit: 100 } });
      await expect(
        w.leaveService.findAll(actor(HOD), {} as never),
      ).resolves.toMatchObject({ meta: { limit: 25 } });
    });

    it('filters by status', async () => {
      const w = createWorld();
      await seed(w, '30');
      const a = await file(w);
      await file(w, U1, { start_date: '2026-07-01', end_date: '2026-07-01' });
      await w.leaveService.decide(actor(HOD), String(a!.id), verdict());

      const approved = await w.leaveService.findAll(actor(HOD), {
        status: 'approved',
      } as never);

      expect(approved.data).toHaveLength(1);
      expect(approved.data[0]).toMatchObject({ status: 'approved' });
    });

    it('filters the queue to partially approved requests, the state a partial decision writes', async () => {
      const w = createWorld();
      await seed(w, '30');
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), {
        ...verdict(),
        decision: 'PARTIAL',
        approved_days: '2',
        reason: 'Cover is limited',
      });

      const partial = await w.leaveService.findAll(actor(HOD), {
        status: 'partially_approved',
      } as never);

      expect(partial.data).toEqual([
        expect.objectContaining({ status: 'partially_approved' }),
      ]);
      await expect(
        validates(LeaveRequestQueryDto, { status: 'partially_approved' }),
      ).resolves.toBeDefined();
    });

    it('rejects a malformed cursor and accepts the previous cursor version', async () => {
      const w = createWorld();
      await seed(w);
      await file(w);

      await expect(
        w.leaveService.findAll(actor(HOD), { after: 'not-a-cursor' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      const old = Buffer.from(
        JSON.stringify({ version: 2, id: randomUUID() }),
      ).toString('base64url');
      await expect(
        w.leaveService.findAll(actor(HOD), { after: old } as never),
      ).resolves.toMatchObject({ data: [] });
      const bad = Buffer.from(JSON.stringify({ version: 9, id: 'x' })).toString(
        'base64url',
      );
      await expect(
        w.leaveService.findAll(actor(HOD), { after: bad } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('shows a leaf manager only the requests of the leaf schools they manage', async () => {
      const w = createWorld();
      await seed(w, '30');
      await file(w);
      // a request of the sibling leaf school
      w.rows('staff_leave_requests').push({
        id: randomUUID(),
        tenant_id: T,
        organization_id: 'a2a2a2a2-0000-0000-0000-000000000002',
        staff_id: SX,
        leave_type: 'annual',
        start_date: new Date('2026-06-01T00:00:00Z'),
        end_date: new Date('2026-06-01T00:00:00Z'),
        total_days: 1,
        status: 'pending',
        version: 1,
        created_at: new Date(),
      });

      const leaf = await w.leaveService.findAll(actor(HOD), {} as never);
      const hq = await w.leaveService.findAll(actor(HQ), {} as never);
      const nobody = await w.leaveService.findAll(actor(U1), {} as never);

      expect(leaf.meta.total).toBe(1);
      expect(hq.meta.total).toBe(2);
      expect(nobody.data).toEqual([]);
    });
  });

  describe('findByStaff (R77)', () => {
    it('lets a staff member read their own requests and a leaf manager read the leaf staff', async () => {
      const w = createWorld();
      await seed(w);
      await file(w);

      await expect(
        w.leaveService.findByStaff(actor(U1), S1, {} as never),
      ).resolves.toMatchObject({ meta: { total: 1 } });
      const asManager = await w.leaveService.findByStaff(
        actor(HOD),
        S1,
        {} as never,
      );
      expect(asManager.data[0]).not.toHaveProperty('reason');
      const asSelf = await w.leaveService.findByStaff(
        actor(U1),
        S1,
        {} as never,
      );
      expect(asSelf.data[0]).toMatchObject({ reason: 'Trip' });
    });

    it('lists only requests of the staff member leaf school', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      stored(w, head.id).organization_id = randomUUID();

      await expect(
        w.leaveService.findByStaff(actor(U1), S1, {} as never),
      ).resolves.toMatchObject({ meta: { total: 0 } });
    });

    it("tells a peer, another school's manager and an unknown staff id that the staff member does not exist", async () => {
      const w = createWorld();
      await seed(w);
      await file(w);

      for (const who of [U2, ADMIN_X, UX]) {
        await expect(
          w.leaveService.findByStaff(actor(who), S1, {} as never),
        ).rejects.toBeInstanceOf(NotFoundException);
      }
      await expect(
        w.leaveService.findByStaff(actor(HOD), randomUUID(), {} as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('decide', () => {
    it('approves a pending request atomically: one decision, one debit, a new version (R6-06)', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      const done = await w.leaveService.decide(
        actor(HOD),
        String(head.id),
        verdict(),
      );

      expect(done).toMatchObject({ status: 'approved', version: 2 });
      expect(stored(w, head.id)).toMatchObject({ approved_by: HOD });
      for (const field of INTERNAL) expect(done).not.toHaveProperty(field);
      expect(ledger(w, 'DEBIT')).toEqual([
        expect.objectContaining({ days: expect.objectContaining({ n: -3 }) }),
      ]);
      expect(w.rows('leave_decisions')).toHaveLength(1);
      expect(w.rows('leave_request_versions').map((v) => v.version)).toEqual([
        1, 2,
      ]);
      await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            leave_type: 'annual',
            remaining_days: '7.00',
            used_days: '3.00',
          }),
        ]),
      );
    });

    it('R62: nobody decides their own request, and an administrator has no exemption', async () => {
      const w = createWorld();
      await seed(w, '10', S3);
      // the head of department files their own request
      const own = (await file(w, HOD)) as Row;
      await refused(
        () => w.leaveService.decide(actor(HOD), String(own.id), verdict()),
        403,
        WL_CODES.LEAVE_SELF_DECISION,
      );
      // an administrator who is also staff gets no top-authority exemption
      w.rows('staff').push({
        id: 'a-staff',
        tenant_id: T,
        organization_id: O1,
        user_id: ADMIN,
        profile_id: null,
        deleted_at: null,
      });
      await w.ledger.post(w.prisma as never, {
        tenantId: T,
        organizationId: O1,
        staffId: 'a-staff',
        leaveType: 'annual',
        entryType: 'ACCRUAL',
        days: '5.00',
        provenance: 'POLICY',
        effectiveOn: '2026-01-01',
        intentId: intent(),
        createdBy: ADMIN,
      });
      const adminOwn = (await file(w, ADMIN)) as Row;
      await refused(
        () =>
          w.leaveService.decide(actor(ADMIN), String(adminOwn.id), verdict()),
        403,
        WL_CODES.LEAVE_SELF_DECISION,
      );
      expect(ledger(w, 'DEBIT')).toEqual([]);
      expect(w.rows('staff_leave_requests').map((r) => r.status)).toEqual([
        'pending',
        'pending',
      ]);
    });

    it('R-LOW: an over-draw is refused and rolls back, so no status flip persists', async () => {
      const w = createWorld();
      await seed(w, '3');
      const a = (await file(w)) as Row;
      const b = (await file(w, U1, {
        start_date: '2026-07-01',
        end_date: '2026-07-03',
      })) as Row;
      await w.leaveService.decide(actor(HOD), String(a.id), verdict());

      await refused(
        () => w.leaveService.decide(actor(HOD), String(b.id), verdict()),
        409,
        WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
      );

      expect(
        w.rows('staff_leave_requests').find((r) => r.id === b.id),
      ).toMatchObject({ status: 'pending', version: 1 });
      expect(ledger(w, 'DEBIT')).toHaveLength(1);
    });

    it('R6-06: the loser of a concurrent decision never debits twice', async () => {
      const w = createWorld();
      await seed(w, '3');
      const head = (await file(w)) as Row;

      const results = await Promise.allSettled([
        w.leaveService.decide(actor(HOD), String(head.id), verdict()),
        w.leaveService.decide(actor(ADMIN), String(head.id), verdict()),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(loser.reason.getStatus()).toBe(409);
      expect(ledger(w, 'DEBIT')).toHaveLength(1);
    });

    it('rejects a stale reviewed version with both versions in the conflict', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      const stale = await refused(
        () => w.leaveService.decide(actor(HOD), String(head.id), verdict(7)),
        409,
        WL_CODES.LEAVE_STALE_VERSION,
      );
      expect(stale.details).toMatchObject({
        expected_version: 7,
        current_version: 1,
      });
    });

    it('refuses a request that is not pending (already decided)', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());

      await refused(
        () => w.leaveService.decide(actor(ADMIN), String(head.id), verdict(2)),
        409,
        WL_CODES.LEAVE_STALE_VERSION,
      );
    });

    it('replays the committed decision for the same intent without a second debit', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      const dto = verdict();

      const first = await w.leaveService.decide(
        actor(HOD),
        String(head.id),
        dto,
      );
      const again = await w.leaveService.decide(
        actor(HOD),
        String(head.id),
        dto,
      );

      expect(again).toMatchObject({ id: first!.id, status: 'approved' });
      expect(ledger(w, 'DEBIT')).toHaveLength(1);
    });

    it('rejects with a reason and writes no ledger entry; a partial grants only the approved portion', async () => {
      const w = createWorld();
      await seed(w);
      const a = (await file(w)) as Row;
      const b = (await file(w, U1, {
        start_date: '2026-07-01',
        end_date: '2026-07-03',
      })) as Row;

      const rejected = await w.leaveService.decide(actor(HOD), String(a.id), {
        ...verdict(),
        decision: 'REJECTED',
        reason: 'Short staffed',
      });
      const partial = await w.leaveService.decide(actor(HOD), String(b.id), {
        ...verdict(),
        decision: 'PARTIAL',
        approved_days: '2',
        reason: 'Cover is limited',
      });

      expect(rejected).toMatchObject({ status: 'rejected' });
      // the stored head keeps the reason; an ordinary manager's response does not
      expect(stored(w, a.id)).toMatchObject({
        rejection_reason: 'Short staffed',
      });
      expect(rejected).not.toHaveProperty('rejection_reason');
      expect(partial).toMatchObject({ status: 'partially_approved' });
      expect(ledger(w, 'DEBIT')).toEqual([
        expect.objectContaining({ days: expect.objectContaining({ n: -2 }) }),
      ]);
      await refused(
        () =>
          w.leaveService.decide(actor(HOD), String(a.id), {
            ...verdict(2),
            decision: 'REJECTED',
          }),
        409,
      );
    });

    it('requires a reason to reject', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await refused(
        () =>
          w.leaveService.decide(actor(HOD), String(head.id), {
            ...verdict(),
            decision: 'REJECTED',
          }),
        422,
        WL_CODES.LEAVE_REASON_REQUIRED,
      );
    });

    it("answers a missing request and another school's manager with not found", async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await expect(
        w.leaveService.decide(actor(HOD), randomUUID(), verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.decide(actor(ADMIN_X), String(head.id), verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.decide(actor(U2), String(head.id), verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("never treats a request with no organization as the manager's: a NULL leaf is not a grant", async () => {
      const w = createWorld();
      await seed(w);
      w.rows('staff_leave_requests').push({
        id: 'legacy-1',
        tenant_id: T,
        organization_id: null,
        staff_id: S1,
        leave_type: 'annual',
        start_date: new Date('2026-06-01T00:00:00Z'),
        end_date: new Date('2026-06-02T00:00:00Z'),
        total_days: 2,
        status: 'pending',
        version: 1,
        created_at: new Date(),
      });

      await expect(
        w.leaveService.decide(actor(HOD), 'legacy-1', verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(w.rows('leave_request_versions')).toHaveLength(0);
      expect(ledger(w, 'DEBIT')).toHaveLength(0);
      expect(w.rows('staff_leave_requests')[0]).toMatchObject({
        status: 'pending',
        version: 1,
      });
    });
  });

  describe('approve and reject (deprecated one-click aliases)', () => {
    it('approve runs the one decision pipeline', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await expect(
        w.leaveService.approve(actor(HOD), String(head.id), intent()),
      ).resolves.toMatchObject({ status: 'approved' });
      expect(ledger(w, 'DEBIT')).toHaveLength(1);
    });

    it('reject runs the same pipeline with the reason', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await expect(
        w.leaveService.reject(
          actor(HOD),
          String(head.id),
          'Short staffed',
          intent(),
        ),
      ).resolves.toMatchObject({ status: 'rejected' });
      expect(stored(w, head.id)).toMatchObject({
        rejection_reason: 'Short staffed',
      });
    });
  });

  describe('cancel', () => {
    it('cancels a pending request without refunding anything', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      const done = await w.leaveService.cancel(
        actor(U1),
        String(head.id),
        intent(),
      );

      expect(done).toMatchObject({ status: 'cancelled' });
      expect(ledger(w, 'REFUND')).toEqual([]);
    });

    it('cancels an approved request and refunds the debit exactly once (R6-06)', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());

      await w.leaveService.cancel(actor(U1), String(head.id), intent());
      await refused(
        () => w.leaveService.cancel(actor(U1), String(head.id), intent()),
        409,
        WL_CODES.LEAVE_TERMINAL,
      );

      expect(ledger(w, 'REFUND')).toEqual([
        expect.objectContaining({ days: expect.objectContaining({ n: 3 }) }),
      ]);
      await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            leave_type: 'annual',
            remaining_days: '10.00',
          }),
        ]),
      );
    });

    it('R6-06: the loser of a concurrent cancel of an approved request never double-refunds', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());

      const results = await Promise.allSettled([
        w.leaveService.cancel(actor(U1), String(head.id), intent()),
        w.leaveService.cancel(actor(HOD), String(head.id), intent()),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(loser.reason.code).toBe(WL_CODES.LEAVE_TERMINAL);
      expect(ledger(w, 'REFUND')).toHaveLength(1);
    });

    it('R13: a decision racing a cancel leaves one state and a ledger that matches it', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await Promise.allSettled([
        w.leaveService.decide(actor(HOD), String(head.id), verdict()),
        w.leaveService.cancel(actor(U1), String(head.id), intent()),
      ]);

      const final = w.rows('staff_leave_requests')[0];
      const debits = ledger(w, 'DEBIT').length;
      const refunds = ledger(w, 'REFUND').length;
      if (final.status === 'approved') {
        expect([debits, refunds]).toEqual([1, 0]);
      } else {
        expect(final.status).toBe('cancelled');
        // a debit that landed first is refunded exactly once, else never made
        expect(debits).toBe(refunds);
      }
    });

    it('replays the committed cancellation for the same intent: one refund, the original result', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());
      const retry = intent();

      const first = await w.leaveService.cancel(
        actor(U1),
        String(head.id),
        retry,
      );
      const again = await w.leaveService.cancel(
        actor(U1),
        String(head.id),
        retry,
      );

      expect(again).toMatchObject({ id: first!.id, status: 'cancelled' });
      expect(ledger(w, 'REFUND')).toHaveLength(1);
      // a different intent on a request that is already closed is a conflict
      await refused(
        () => w.leaveService.cancel(actor(U1), String(head.id), intent()),
        409,
        WL_CODES.LEAVE_TERMINAL,
      );
    });

    it('refuses a retry of the same intent that names a different request: 409, nothing cancelled', async () => {
      const w = createWorld();
      await seed(w);
      const a = (await file(w)) as Row;
      const b = (await file(w, U1, {
        start_date: '2026-07-01',
        end_date: '2026-07-03',
      })) as Row;
      const shared = intent();
      await w.leaveService.cancel(actor(U1), String(a.id), shared);

      await refused(
        () => w.leaveService.cancel(actor(U1), String(b.id), shared),
        409,
        WL_CODES.INTENT_CONFLICT,
      );

      expect(stored(w, b.id).status).toBe('pending');
    });

    it('refuses a cancel body without a client intent, so a retry can always be replayed', async () => {
      await expect(validates(CancelLeaveRequestDto, {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        validates(CancelLeaveRequestDto, { intent_id: 'not-a-uuid' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validates(CancelLeaveRequestDto, { intent_id: intent() }),
      ).resolves.toBeInstanceOf(CancelLeaveRequestDto);
    });

    it('lets the decider cancel, and tells a peer or a missing request not found', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;

      await expect(
        w.leaveService.cancel(actor(U2), String(head.id), intent()),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.cancel(actor(U1), randomUUID(), intent()),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.cancel(actor(HOD), String(head.id), intent()),
      ).resolves.toMatchObject({ status: 'cancelled' });
    });
  });

  describe('a missing client intent is refused on every deprecated and reconcile route', () => {
    it.each([
      ['approve', ReconcileDto, {}],
      ['reject', RejectLeaveRequestDto, { reason: 'No cover' }],
      ['deny', DenyLeaveRequestDto, { reason: 'No cover' }],
      ['reconcile', ReconcileDto, {}],
    ])('%s', async (_route, dto, withoutIntent) => {
      await expect(validates(dto, withoutIntent)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        validates(dto, { ...withoutIntent, intent_id: intent() }),
      ).resolves.toBeInstanceOf(dto);
    });
  });

  describe('readEvidence', () => {
    it('shows confidential evidence to the requester and the designated decider only, and audits each read', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w, U1, {
        reason_category: 'HEALTH',
        evidence: { category: 'HEALTH', reference: 'CERT-7' },
        designated_decider_user_id: HOD,
      })) as Row;

      const own = await w.leaveService.readEvidence(actor(U1), String(head.id));
      const decider = await w.leaveService.readEvidence(
        actor(HOD),
        String(head.id),
      );

      expect(own.evidence).toEqual([
        expect.objectContaining({ category: 'HEALTH', evidence_ref: 'CERT-7' }),
      ]);
      expect(decider.evidence).toHaveLength(1);
      await expect(
        w.leaveService.readEvidence(actor(ADMIN), String(head.id)),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.readEvidence(actor(U1), randomUUID()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        w.rows('audit_logs').filter((a) => a.action === 'leave.evidence.read'),
      ).toHaveLength(2);
    });

    it('lets a recorded decider of the request read its evidence', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w, U1, {
        evidence: { category: 'FAMILY', reference: 'F-1' },
      })) as Row;
      await w.leaveService.decide(actor(ADMIN), String(head.id), verdict());

      await expect(
        w.leaveService.readEvidence(actor(ADMIN), String(head.id)),
      ).resolves.toMatchObject({ evidence: [expect.anything()] });
    });
  });

  describe('readEvidence current authority', () => {
    it('refuses the designated and the recorded decider once they no longer manage the leaf', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w, U1, {
        evidence: { category: 'HEALTH', reference: 'CERT-9' },
        designated_decider_user_id: HOD,
      })) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());
      await expect(
        w.leaveService.readEvidence(actor(HOD), String(head.id)),
      ).resolves.toMatchObject({ evidence: [expect.anything()] });

      const roles = w.rows('user_roles');
      for (let i = roles.length - 1; i >= 0; i--) {
        if (roles[i].user_id === HOD) roles.splice(i, 1);
      }

      await refused(
        () => w.leaveService.readEvidence(actor(HOD), String(head.id)),
        404,
      );
      await expect(
        w.leaveService.readEvidence(actor(U1), String(head.id)),
      ).resolves.toMatchObject({ evidence: [expect.anything()] });
    });
  });

  describe('getBalance (R77)', () => {
    it('is the ledger SUM for the staff member, readable by self and by a leaf manager', async () => {
      const w = createWorld();
      await seed(w);

      const own = await w.leaveService.getBalance(actor(U1), S1);
      const managed = await w.leaveService.getBalance(actor(HOD), S1);

      expect(own).toEqual(managed);
      expect(own).toEqual([
        expect.objectContaining({
          leave_type: 'annual',
          remaining_days: '10.00',
        }),
        expect.objectContaining({
          leave_type: 'sick',
          remaining_days: '10.00',
        }),
      ]);
    });

    it('tells a teacher reading a PEER balance that the staff member does not exist', async () => {
      const w = createWorld();
      await seed(w);

      await expect(
        w.leaveService.getBalance(actor(U2), S1),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('has no balance for a staff member with no entries (no default entitlements)', async () => {
      const w = createWorld();

      await expect(w.leaveService.getBalance(actor(U1), S1)).resolves.toEqual(
        [],
      );
    });
  });

  describe('edge cases', () => {
    it('refuses a cursor whose id is empty or missing', async () => {
      const w = createWorld();
      await seed(w);
      const cursor = (payload: object) =>
        Buffer.from(JSON.stringify(payload)).toString('base64url');

      for (const after of [
        cursor({ version: 3, position: 'at', id: '' }),
        cursor({ version: 3, position: 'at' }),
      ]) {
        await expect(
          w.leaveService.findAll(actor(HOD), { after } as never),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });

    it('turns a database refusal while filing into the explicit conflict answer', async () => {
      const w = createWorld();
      await seed(w);
      w.db.intercept = (call) =>
        call.table === 'staff_leave_requests' && call.op === 'create'
          ? Promise.reject(uniqueError(['tenant_id', 'staff_id', 'start_date']))
          : undefined;

      await refused(() => file(w), 409, WL_CODES.INTENT_CONFLICT);
      expect(w.rows('leave_request_versions')).toEqual([]);
    });

    it('returns the committed request when a concurrent retry of the same intent loses the race, and refuses a changed one', async () => {
      const w = createWorld();
      await seed(w);
      const first = (await file(w, U1, { intent_id: RACE_INTENT })) as Row;
      // the retry's replay lookup runs before the winner commits; its insert
      // then hits the unique intent index
      const loseTheRace = () => {
        let lookups = 0;
        w.db.intercept = (call) => {
          if (call.table === 'staff_leave_requests' && call.op === 'create')
            return Promise.reject(uniqueError(['tenant_id', 'intent_id']));
          if (
            call.table === 'staff_leave_requests' &&
            call.op === 'findFirst' &&
            !call.inTxn &&
            lookups++ === 0
          )
            return null;
          return undefined;
        };
      };

      loseTheRace();
      await expect(
        file(w, U1, { intent_id: RACE_INTENT }),
      ).resolves.toMatchObject({ id: first.id });
      expect(w.rows('staff_leave_requests')).toHaveLength(1);

      loseTheRace();
      await refused(
        () => file(w, U1, { intent_id: RACE_INTENT, reason: 'Changed' }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('returns the committed decision when an identical twin commits between the replay lookup and the write, and refuses a changed one', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      const dto = verdict();
      const first = await w.leaveService.decide(
        actor(HOD),
        String(head.id),
        dto,
      );
      // the retry's in-transaction replay lookup runs before the twin commits
      const missTwin = () => {
        let lookups = 0;
        w.db.intercept = (call) =>
          call.table === 'leave_decisions' &&
          call.op === 'findFirst' &&
          call.inTxn &&
          lookups++ === 0
            ? null
            : undefined;
      };

      missTwin();
      await expect(
        w.leaveService.decide(actor(HOD), String(head.id), dto),
      ).resolves.toMatchObject({ id: first!.id, status: 'approved' });
      expect(ledger(w, 'DEBIT')).toHaveLength(1);

      missTwin();
      await refused(
        () =>
          w.leaveService.decide(actor(HOD), String(head.id), {
            ...dto,
            reason: 'Changed',
          }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('returns the committed cancellation when an identical twin commits between the replay lookup and the write, and refuses a changed one', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      await w.leaveService.decide(actor(HOD), String(head.id), verdict());
      const cancelIntent = intent();
      await w.leaveService.cancel(actor(U1), String(head.id), cancelIntent);
      const missTwin = () => {
        let lookups = 0;
        w.db.intercept = (call) =>
          call.table === 'leave_decisions' &&
          call.op === 'findFirst' &&
          call.inTxn &&
          lookups++ === 0
            ? null
            : undefined;
      };

      missTwin();
      await expect(
        w.leaveService.cancel(actor(U1), String(head.id), cancelIntent),
      ).resolves.toMatchObject({ id: head.id, status: 'cancelled' });
      expect(ledger(w, 'REFUND')).toHaveLength(1);

      missTwin();
      const other = (await file(w, U1)) as Row;
      await refused(
        () => w.leaveService.cancel(actor(U1), String(other.id), cancelIntent),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    });

    it('answers a request that vanishes while it is being decided or cancelled with not found', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      w.db.intercept = (call) =>
        call.table === 'staff_leave_requests' &&
        call.op === 'findFirst' &&
        call.inTxn
          ? null
          : undefined;

      await expect(
        w.leaveService.decide(actor(HOD), String(head.id), verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leaveService.cancel(actor(U1), String(head.id), intent()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers a request that predates the backfill (no school) like a missing one', async () => {
      const w = createWorld();
      await seed(w);
      const legacy = (id: string, staffId: string) =>
        w.rows('staff_leave_requests').push({
          id,
          tenant_id: T,
          organization_id: null,
          staff_id: staffId,
          leave_type: 'annual',
          start_date: new Date('2026-06-01T00:00:00Z'),
          end_date: new Date('2026-06-01T00:00:00Z'),
          total_days: 1,
          status: 'pending',
          version: 1,
          created_at: new Date(),
        });
      legacy('legacy-1', S1);
      legacy('legacy-orphan', randomUUID());

      // a NULL leaf is never a grant: not even the staff member's own school's
      // manager reaches it, and nothing is written
      await expect(
        w.leaveService.cancel(actor(HOD), 'legacy-1', intent()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(w.rows('staff_leave_requests')[0]).toMatchObject({
        status: 'pending',
      });
      // a request whose staff member no longer exists cannot be decided
      await expect(
        w.leaveService.decide(actor(HQ), 'legacy-orphan', verdict()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('treats a leave type the policy does not define as whole days only', async () => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w, U1, {
        start_date: '2026-06-01',
        end_date: '2026-06-01',
      })) as Row;
      // the type disappears from the policy in force after the request was filed
      const policy = w.rows('leave_policy_versions')[0];
      policy.rules = { leave_types: [TYPES[1]] };

      await refused(
        () =>
          w.leaveService.decide(actor(HOD), String(head.id), {
            ...verdict(),
            decision: 'PARTIAL',
            approved_days: '0.50',
            reason: 'Half day',
          }),
        422,
      );
    });
  });

  describe('absent unless admitted', () => {
    it('answers every operation with a byte-identical 404 before any domain read when the flag is off', async () => {
      const w = createWorld();
      w.flags.isEnabled.mockResolvedValue(false);
      const reads = jest.spyOn(w.selfStaff, 'resolveSelfStaffId');
      const id = randomUUID();
      const calls: Array<() => Promise<unknown>> = [
        () => w.leaveService.createRequest(body(), actor(U1)),
        () => w.leaveService.findAll(actor(HOD), {} as LeaveRequestQueryDto),
        () => w.leaveService.findByStaff(actor(HOD), S1, {} as never),
        () => w.leaveService.decide(actor(HOD), id, verdict()),
        () => w.leaveService.approve(actor(HOD), id, intent()),
        () => w.leaveService.reject(actor(HOD), id, 'no', intent()),
        () => w.leaveService.cancel(actor(U1), id, intent()),
        () => w.leaveService.readEvidence(actor(U1), id),
        () => w.leaveService.getBalance(actor(U1), S1),
        () => w.leaveService.publishPolicy(actor(ADMIN), {} as never),
        () => w.leaveService.postEntry(actor(ADMIN), S1, {} as never),
        () => w.leaveService.recordEmergency(actor(ADMIN), {} as never),
        () => w.leaveService.reconcileEmergency(actor(ADMIN), id, intent()),
      ];

      const bodies = new Set<string>();
      for (const call of calls) {
        const err = await refused(call, 404, WL_CODES.DISABLED);
        bodies.add(JSON.stringify(err.getResponse()));
      }

      expect(bodies.size).toBe(1);
      expect(reads).not.toHaveBeenCalled();
      expect(w.db.writes).toEqual([]);
    });

    it('answers 503 authority-unavailable when the flag store cannot answer, never an implicit yes', async () => {
      const w = createWorld();
      w.flags.isEnabled.mockRejectedValue(new Error('flag store down'));

      await refused(
        () => w.leaveService.getBalance(actor(U1), S1),
        503,
        WL_CODES.AUTHORITY_UNAVAILABLE,
      );
    });
  });
});

describe('LeaveService decision authority and confidential evidence', () => {
  afterEach(() => jest.restoreAllMocks());

  const sensitive = (extra: Partial<CreateLeaveRequestDto> = {}) => ({
    reason: 'Funeral of my mother - cancer',
    reason_category: 'BEREAVEMENT',
    evidence: { category: 'BEREAVEMENT', reference: 'PAPER-1' },
    ...extra,
  });

  it('lets only the designated decider decide or cancel for the school, and shows only them the whole request', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(
      w,
      U1,
      sensitive({ designated_decider_user_id: HOD }),
    )) as Row;

    // another manager of the same leaf, who is not an HR role, is refused
    await refused(
      () => w.leaveService.decide(actor(HOD2), String(head.id), verdict()),
      403,
      WL_CODES.LEAVE_NOT_DESIGNATED,
    );
    await refused(
      () => w.leaveService.cancel(actor(HOD2), String(head.id), intent()),
      403,
      WL_CODES.LEAVE_NOT_DESIGNATED,
    );
    expect(stored(w, head.id)).toMatchObject({ status: 'pending', version: 1 });
    expect(ledger(w, 'DEBIT')).toEqual([]);

    // the designated decider decides, and their response is the whole request
    const done = await w.leaveService.decide(
      actor(HOD),
      String(head.id),
      verdict(),
    );
    expect(done).toMatchObject({
      status: 'approved',
      reason: 'Funeral of my mother - cancer',
      designated_decider_user_id: HOD,
    });
    for (const field of ['tenant_id', 'intent_id', 'request_digest']) {
      expect(done).not.toHaveProperty(field);
    }
    expect(
      w.rows('audit_logs').find((a) => a.action === 'leave.decided')?.changes,
    ).not.toHaveProperty('fallback_for');
  });

  it('allows an HR role to stand in for the designated decider, audited with who was stood in for', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(
      w,
      U1,
      sensitive({ designated_decider_user_id: HOD }),
    )) as Row;

    const done = await w.leaveService.decide(
      actor(ADMIN),
      String(head.id),
      verdict(),
    );

    expect(done).toMatchObject({ status: 'approved' });
    // the stand-in is an ordinary manager of the response: category and dates
    expect(done).not.toHaveProperty('reason');
    expect(JSON.stringify(done)).not.toMatch(/Funeral|cancer|PAPER-1/);
    expect(
      w.rows('audit_logs').find((a) => a.action === 'leave.decided')?.changes,
    ).toMatchObject({ fallback_for: HOD });
  });

  it('gives an ordinary manager, who decides or cancels, only the category and dates', async () => {
    const w = createWorld();
    await seed(w);
    const a = (await file(w, U1, sensitive())) as Row;
    const b = (await file(
      w,
      U1,
      sensitive({ start_date: '2026-07-01', end_date: '2026-07-01' }),
    )) as Row;

    const decided = await w.leaveService.decide(
      actor(HOD),
      String(a.id),
      verdict(),
    );
    const cancelled = await w.leaveService.cancel(
      actor(ADMIN),
      String(b.id),
      intent(),
    );

    for (const response of [decided, cancelled]) {
      expect(JSON.stringify(response)).not.toMatch(/Funeral|cancer|PAPER-1/);
      for (const field of [
        'reason',
        'rejection_reason',
        'handover_notes',
        'supporting_document_url',
        'designated_decider_user_id',
        'tenant_id',
        'intent_id',
        'request_digest',
      ]) {
        expect(response).not.toHaveProperty(field);
      }
      expect(response).toMatchObject({
        reason_category: 'BEREAVEMENT',
        leave_type: 'annual',
      });
    }
  });

  it('reads the evidence only as the requester, the designated decider or someone who actually decided; a cancellation decides nothing', async () => {
    const w = createWorld();
    await seed(w);
    const cancelledByAdmin = (await file(w, U1, sensitive())) as Row;
    const decidedByHod = (await file(
      w,
      U1,
      sensitive({ start_date: '2026-07-01', end_date: '2026-07-01' }),
    )) as Row;

    // an administrator who merely cancels is recorded on a CANCELLED decision
    // but never becomes a reader of the confidential evidence
    await w.leaveService.cancel(
      actor(ADMIN),
      String(cancelledByAdmin.id),
      intent(),
    );
    expect(
      w
        .rows('leave_decisions')
        .some((d) => d.decided_by === ADMIN && d.decision === 'CANCELLED'),
    ).toBe(true);
    await refused(
      () =>
        w.leaveService.readEvidence(actor(ADMIN), String(cancelledByAdmin.id)),
      404,
    );

    // the manager who decided may read what they decided on; a bystander may not
    await w.leaveService.decide(actor(HOD), String(decidedByHod.id), verdict());
    await expect(
      w.leaveService.readEvidence(actor(HOD), String(decidedByHod.id)),
    ).resolves.toMatchObject({
      evidence: [expect.objectContaining({ evidence_ref: 'PAPER-1' })],
    });
    await refused(
      () => w.leaveService.readEvidence(actor(HOD2), String(decidedByHod.id)),
      404,
    );
    // the requester always reads their own
    await expect(
      w.leaveService.readEvidence(actor(U1), String(decidedByHod.id)),
    ).resolves.toMatchObject({ evidence: expect.any(Array) });
  });
});

describe('LeaveService write responses', () => {
  it('answers not found, never a raw row, if the request is gone when the response is read back', async () => {
    const w = createWorld();
    await seed(w);
    // only the projection read carries the staff include; the write path does not
    w.db.intercept = (call) =>
      call.table === 'staff_leave_requests' &&
      call.op === 'findFirst' &&
      (call.args.include as unknown) !== undefined
        ? null
        : undefined;

    await expect(file(w)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('LeaveService concurrent actors on ONE request', () => {
  afterEach(() => jest.restoreAllMocks());

  /** One pending 3-day request of S1 with plenty of balance for it. */
  async function pending() {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;
    return { w, id: String(head.id) };
  }

  const outcomes = async (calls: Array<Promise<unknown>>) => {
    const settled = await Promise.allSettled(calls);
    return {
      won: settled.filter((r) => r.status === 'fulfilled'),
      lost: settled.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      ),
    };
  };

  it('two deciders racing: exactly one decision, one debit, and the loser gets the stable stale-version conflict', async () => {
    const { w, id } = await pending();

    const { won, lost } = await outcomes([
      w.leaveService.decide(actor(HOD), id, verdict()),
      w.leaveService.decide(actor(ADMIN), id, verdict()),
    ]);

    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    // the double-decision contract (409 + a stable code), not a database leak
    expect(lost[0].reason).toMatchObject({
      code: WL_CODES.LEAVE_STALE_VERSION,
    });
    expect((lost[0].reason as { getStatus(): number }).getStatus()).toBe(409);
    expect(w.rows('leave_decisions')).toHaveLength(1);
    expect(ledger(w, 'DEBIT')).toHaveLength(1);
    expect(stored(w, id)).toMatchObject({ status: 'approved', version: 2 });
    expect(w.rows('leave_request_versions').map((v) => v.version)).toEqual([
      1, 2,
    ]);
  });

  it.each([
    ['decide first', true],
    ['cancel first', false],
  ])(
    'a decision and a cancellation racing (%s): one effective state, the loser names it, no stray ledger entry',
    async (_name, decideFirst) => {
      const { w, id } = await pending();
      const decide = () => w.leaveService.decide(actor(HOD), id, verdict());
      const cancel = () => w.leaveService.cancel(actor(U1), id, intent());

      const { won, lost } = decideFirst
        ? await outcomes([decide(), cancel()])
        : await outcomes([cancel(), decide()]);

      expect(won).toHaveLength(1);
      expect(lost).toHaveLength(1);
      const head = stored(w, id);
      // exactly one terminal-or-decided state, one new version, one decision row
      expect(['approved', 'cancelled']).toContain(head.status);
      expect(head.version).toBe(2);
      expect(w.rows('leave_decisions')).toHaveLength(1);
      expect(w.rows('leave_request_versions').map((v) => v.version)).toEqual([
        1, 2,
      ]);
      const code = (lost[0].reason as { code: string }).code;
      if (head.status === 'approved') {
        // the decision won: one debit, and the cancellation names the closed state
        expect(ledger(w, 'DEBIT')).toHaveLength(1);
        expect(ledger(w, 'REFUND')).toEqual([]);
        expect(code).toBe(WL_CODES.LEAVE_TERMINAL);
      } else {
        // the cancellation won: nothing was debited, nothing refunded
        expect(ledger(w, 'DEBIT')).toEqual([]);
        expect(ledger(w, 'REFUND')).toEqual([]);
        expect(code).toBe(WL_CODES.LEAVE_STALE_VERSION);
      }
    },
  );
});

describe('LeaveService payroll cutoff (policy-only until a profile supplies one)', () => {
  it('records cutoff_applied false for every decision: no payroll cohort or cutoff date exists to read', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;

    await w.leaveService.decide(actor(HOD), String(head.id), verdict());

    expect(w.rows('leave_decisions')).toEqual([
      expect.objectContaining({ cutoff_applied: false }),
    ]);
  });

  it('carries a cutoff a profile supplies through to the decision and its effective state', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;

    await w.prisma.$transaction((tx: never) =>
      decideLeaveRequestTx(tx, w.ledger, {
        tenantId: T,
        organizationId: O1,
        requestId: String(head.id),
        deciderUserId: HOD,
        requesterUserId: U1,
        decision: 'PARTIAL',
        approvedDays: '2',
        reason: 'Cover is limited',
        expectedVersion: 1,
        halfDaysAllowed: false,
        cutoffPassed: true,
        intentId: intent(),
        digest: 'd',
      }),
    );

    // the approved portion is the effective state; the decision says the cutoff applied
    expect(w.rows('leave_decisions')).toEqual([
      expect.objectContaining({ cutoff_applied: true, decision: 'PARTIAL' }),
    ]);
    expect(stored(w, head.id)).toMatchObject({
      status: 'partially_approved',
      decided_days: expect.objectContaining({ n: 2 }),
    });
    expect(ledger(w, 'DEBIT')).toEqual([
      expect.objectContaining({ days: expect.objectContaining({ n: -2 }) }),
    ]);
  });
});

describe('leaf compare-and-swap on the decide and cancel writes (round-16)', () => {
  /** A tx whose head read is followed by the request leaving the authorised leaf. */
  function movedAfterRead(w: World, id: unknown, tx: never) {
    const real = (tx as World['prisma']).staff_leave_requests;
    const heads = new Proxy(real, {
      get: (target, key) =>
        key === 'findFirst'
          ? async (args: unknown) => {
              const row = await target.findFirst(args);
              stored(w, id).organization_id = O2;
              return row;
            }
          : target[key as keyof typeof target],
    });
    return new Proxy(tx as World['prisma'], {
      get: (target, key) =>
        key === 'staff_leave_requests'
          ? heads
          : target[key as keyof typeof target],
    }) as never;
  }

  it('a decision does not land when the request left the leaf the decider was checked for', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;

    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          decideLeaveRequestTx(movedAfterRead(w, head.id, tx), w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            deciderUserId: HOD,
            requesterUserId: U1,
            decision: 'APPROVED',
            expectedVersion: 1,
            halfDaysAllowed: false,
            intentId: intent(),
            digest: 'd',
          }),
        ),
      409,
      WL_CODES.LEAVE_STALE_VERSION,
    );

    expect(stored(w, head.id)).toMatchObject({ status: 'pending', version: 1 });
    expect(ledger(w, 'DEBIT')).toEqual([]);
  });

  it('a cancellation does not land when the request left the leaf the actor was checked for', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;

    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          cancelLeaveRequestTx(movedAfterRead(w, head.id, tx), w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            actorUserId: HOD,
            requesterUserId: U1,
            today: '2026-03-09',
            intentId: intent(),
            digest: 'd',
          }),
        ),
      409,
      WL_CODES.LEAVE_TERMINAL,
    );

    expect(stored(w, head.id)).toMatchObject({ status: 'pending', version: 1 });
  });
});

describe('r26 the write is bound to the school the caller was authorised for', () => {
  it('a decision and a cancellation do not land on a request that sits in another school than the authorised one', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;
    stored(w, head.id).organization_id = O2;

    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          decideLeaveRequestTx(tx, w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            deciderUserId: HOD,
            requesterUserId: U1,
            decision: 'APPROVED',
            expectedVersion: 1,
            halfDaysAllowed: false,
            intentId: intent(),
            digest: 'd',
          }),
        ),
      404,
    );
    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          cancelLeaveRequestTx(tx, w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            actorUserId: HOD,
            requesterUserId: U1,
            today: '2026-03-09',
            intentId: intent(),
            digest: 'd',
          }),
        ),
      404,
    );

    expect(stored(w, head.id)).toMatchObject({ status: 'pending', version: 1 });
    expect(ledger(w, 'DEBIT')).toEqual([]);
  });
});

describe('r27 a school-less request resolves to the authorised school or nothing is written', () => {
  it('a decision and a cancellation do not land when the staff member transferred after authorisation', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;
    stored(w, head.id).organization_id = null;
    (w.rows('staff').find((s) => s.id === S1) as Row).organization_id = O2;

    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          decideLeaveRequestTx(tx, w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            deciderUserId: HOD,
            requesterUserId: U1,
            decision: 'APPROVED',
            expectedVersion: 1,
            halfDaysAllowed: false,
            intentId: intent(),
            digest: 'd',
          }),
        ),
      404,
    );
    await refused(
      () =>
        w.prisma.$transaction((tx: never) =>
          cancelLeaveRequestTx(tx, w.ledger, {
            tenantId: T,
            organizationId: O1,
            requestId: String(head.id),
            actorUserId: HOD,
            requesterUserId: U1,
            today: '2026-03-09',
            intentId: intent(),
            digest: 'd',
          }),
        ),
      404,
    );

    expect(stored(w, head.id)).toMatchObject({ status: 'pending', version: 1 });
    expect(ledger(w, 'DEBIT')).toEqual([]);
  });
});

describe('r42 scope is proven before any state, version or replay answer (matrix)', () => {
  const states = [
    { status: 'pending', version: 1 },
    { status: 'pending', version: 5 },
    { status: 'approved', version: 2 },
    { status: 'rejected', version: 2 },
    { status: 'cancelled', version: 3 },
  ];
  const holders = [
    { name: 'a request of another school', organization_id: O2, moved: false },
    {
      name: 'a school-less request whose staff transferred',
      organization_id: null,
      moved: true,
    },
  ];
  const pairs = holders.flatMap((h) => states.map((st) => [h, st] as const));

  it.each(pairs)(
    'decide and cancel answer 404, never a 409, for %j',
    async (holder, st) => {
      const w = createWorld();
      await seed(w);
      const head = (await file(w)) as Row;
      Object.assign(stored(w, head.id), st, {
        organization_id: holder.organization_id,
      });
      if (holder.moved)
        (w.rows('staff').find((s) => s.id === S1) as Row).organization_id = O2;
      const input = {
        tenantId: T,
        organizationId: O1,
        requestId: String(head.id),
        requesterUserId: U1,
        intentId: intent(),
        digest: 'd',
      };

      await refused(
        () =>
          w.prisma.$transaction((tx: never) =>
            decideLeaveRequestTx(tx, w.ledger, {
              ...input,
              deciderUserId: HOD,
              decision: 'APPROVED',
              expectedVersion: 99,
              halfDaysAllowed: false,
            }),
          ),
        404,
      );
      await refused(
        () =>
          w.prisma.$transaction((tx: never) =>
            cancelLeaveRequestTx(tx, w.ledger, {
              ...input,
              actorUserId: HOD,
              today: '2026-03-09',
            }),
          ),
        404,
      );
      expect(w.rows('leave_decisions')).toEqual([]);
      expect(ledger(w, 'DEBIT')).toEqual([]);
    },
  );
});

/** r124 query and validation regressions retained under the actor-aware facade. */
describe('r124 LeaveService scoped query and validation regressions', () => {
  it('findAllRequests keeps the alias and exact tenant, school and status predicates', async () => {
    const w = createWorld();
    await seed(w);
    await file(w);
    const queries: Row[] = [];
    w.db.intercept = (call) => {
      if (
        call.table === 'staff_leave_requests' &&
        ['findMany', 'count'].includes(call.op)
      )
        queries.push(call.args);
    };
    const page = await w.leaveService.findAllRequests(actor(HOD), {
      status: LeaveStatus.PENDING,
    });
    expect(page.data).toHaveLength(1);
    expect(queries).toHaveLength(2);
    for (const query of queries)
      expect(query.where).toEqual({
        tenant_id: T,
        organization_id: { in: [O1] },
        status: 'pending',
      });
    await expect(
      w.requests.findAllRequests(T, { status: LeaveStatus.APPROVED }, HOD),
    ).resolves.toMatchObject({ data: [] });
  });

  it('R6-22 scopes the staff lookup by tenant and soft-delete state before any write', async () => {
    const w = createWorld();
    const reads: Row[] = [];
    w.db.intercept = (call) => {
      if (call.table === 'staff' && call.op === 'findFirst')
        reads.push(call.args);
    };
    const absent = randomUUID();
    await expect(
      w.requests.createRequest(body({ tenant_id: T, staff_id: absent }), U1),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(reads).toContainEqual(
      expect.objectContaining({
        where: { id: absent, tenant_id: T, deleted_at: null },
      }),
    );
    expect(w.rows('staff_leave_requests')).toEqual([]);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
    expect(w.db.writes).toEqual([]);
  });

  it('R92 derives the full 30-day span before checking balance even when a client claims one day', async () => {
    const w = createWorld();
    await seed(w);
    await refused(
      () =>
        file(w, U1, {
          start_date: '2026-06-01',
          end_date: '2026-06-30',
          total_days: 1,
        }),
      409,
      WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
    );
    expect(w.rows('staff_leave_requests')).toEqual([]);
    expect(ledger(w, 'DEBIT')).toEqual([]);
  });

  it('R92 invalid windows stop before reading balance or creating a request', async () => {
    const w = createWorld();
    const balance = jest.spyOn(w.ledger, 'balance');
    await expect(
      file(w, U1, { start_date: '2026-06-10', end_date: '2026-06-01' }),
    ).rejects.toThrow('end date must not be before start date');
    expect(balance).not.toHaveBeenCalled();
    expect(w.rows('staff_leave_requests')).toEqual([]);
  });

  it('R35-02 rejects both legacy attachment names and writes calendar-day Dates only', async () => {
    const w = createWorld();
    await seed(w);
    for (const name of ['attachment_url', 'supporting_document_url']) {
      await expect(
        validates(CreateLeaveRequestDto, {
          ...body({ tenant_id: T, staff_id: S1 }),
          [name]: 'https://storage.example.com/docs/cert.pdf',
        }),
      ).rejects.toBeDefined();
    }
    const head = await file(w);
    const row = stored(w, head.id);
    expect(row.start_date).toEqual(new Date('2026-06-01T00:00:00.000Z'));
    expect(row.end_date).toEqual(new Date('2026-06-03T00:00:00.000Z'));
    expect(row.status).toBe('pending');
    expect(row.supporting_document_url).toBeNull();
    expect(row).not.toHaveProperty('attachment_url');
  });

  it('a null ledger aggregate is zero rather than a fabricated default balance', async () => {
    const w = createWorld();
    w.db.intercept = (call) =>
      call.table === 'leave_balance_ledger' && call.op === 'aggregate'
        ? { _sum: { days: null } }
        : undefined;
    await refused(() => file(w), 409, WL_CODES.LEAVE_BALANCE_INSUFFICIENT);
    expect(w.rows('staff_leave_requests')).toEqual([]);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('the missing-staff balance path refuses before the ledger read', async () => {
    const w = createWorld();
    const read = jest.spyOn(w.balance, 'getBalance');
    await expect(
      w.leaveService.getBalance(actor(ADMIN), randomUUID()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(read).not.toHaveBeenCalled();
  });

  it('retains canonical cursor rejection for oversized and malformed versioned cursor payloads', async () => {
    const w = createWorld();
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    for (const after of [
      'x'.repeat(2049),
      encode({ version: 2, id: S1, position: 'at' }),
      encode({ version: 2, id: S1, createdAt: null }),
      encode({ version: 3, id: S1, position: 'at', createdAt: null }),
      encode({ version: 1, id: S1, createdAt: 'invalid-date' }),
    ]) {
      await expect(
        w.leaveService.findAll(actor(HOD), { after }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(
      w.leaveService.findAll(actor(HOD), {
        after: encode({
          version: 1,
          id: S1,
          createdAt: '2026-06-01T00:00:00.000Z',
        }),
      }),
    ).resolves.toMatchObject({ data: [] });
  });

  it('keeps the limit guard and refuses the unimplemented sort, page and before parameters', async () => {
    await expect(
      validates(LeaveRequestQueryDto, { limit: '100' }),
    ).resolves.toMatchObject({ limit: 100 });
    for (const query of [
      { limit: '101' },
      { limit: '0' },
      { page: '1' },
      { sort: 'created_at:desc' },
      { before: 'cursor' },
    ]) {
      await expect(
        validates(LeaveRequestQueryDto, query),
      ).rejects.toBeDefined();
    }
  });
});

describe('committedTwin school predicate (round-40)', () => {
  it('never returns a request that sits in another school than the decision', async () => {
    const w = createWorld();
    const digest = 'same-digest';
    w.db.rows('leave_decisions').push({
      tenant_id: T,
      organization_id: O1,
      intent_id: 'intent-1',
      leave_request_id: 'request-A',
      request_digest: digest,
    });
    w.db
      .rows('staff_leave_requests')
      .push({ id: 'request-A', tenant_id: T, organization_id: O2 });
    const deps = {
      prisma: w.prisma as never,
      ledger: w.ledger,
      selfStaff: w.selfStaff,
    };

    await expect(
      committedTwin(deps, T, O1, 'request-A', 'intent-1', digest),
    ).resolves.toBeNull();
  });
});

describe('readProjectedRequest school predicate (round-40)', () => {
  it('answers a request of another school exactly like a missing one', async () => {
    const w = createWorld();
    w.db.rows('staff_leave_requests').push({
      id: 'request-A',
      tenant_id: T,
      organization_id: O2,
      staff_id: S1,
    });
    const reader = { userId: U1, ownStaffId: null };

    await expect(
      readProjectedRequest(w.prisma as never, T, O1, 'request-A', reader),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("never reads a request with no school as any school's: a NULL leaf is not a wildcard (round-45)", async () => {
    const w = createWorld();
    w.db.rows('staff_leave_requests').push({
      id: 'request-legacy',
      tenant_id: T,
      organization_id: null,
      staff_id: S1,
    });
    const reader = { userId: U1, ownStaffId: null };

    await expect(
      readProjectedRequest(w.prisma as never, T, O1, 'request-legacy', reader),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      readProjectedRequest(w.prisma as never, T, O2, 'request-legacy', reader),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('committedTwin (round-8)', () => {
  it('never answers with another request when the intent was committed against a different one', async () => {
    const w = createWorld();
    const digest = 'same-digest';
    w.db.rows('leave_decisions').push({
      tenant_id: T,
      organization_id: O1,
      intent_id: 'intent-1',
      leave_request_id: 'request-A',
      request_digest: digest,
    });
    w.db
      .rows('staff_leave_requests')
      .push(
        { id: 'request-A', tenant_id: T, organization_id: O1 },
        { id: 'request-B', tenant_id: T, organization_id: O1 },
      );
    const deps = {
      prisma: w.prisma as never,
      ledger: w.ledger,
      selfStaff: w.selfStaff,
    };

    await refused(
      () => committedTwin(deps, T, O1, 'request-B', 'intent-1', digest),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
    await expect(
      committedTwin(deps, T, O1, 'request-A', 'intent-1', digest),
    ).resolves.toMatchObject({ id: 'request-A' });
    // A decision another school committed is a miss here, never its row.
    await refused(
      () => committedTwin(deps, T, O2, 'request-A', 'intent-1', digest),
      404,
    );
    await expect(
      committedTwin(deps, T, O1, 'request-A', 'intent-unknown', digest),
    ).resolves.toBeNull();
  });
});

describe('r41 an out-of-scope decide discloses nothing about the request', () => {
  it('answers the uniform 404 before the stale-version or already-decided 409 can name a version or status', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w)) as Row;
    stored(w, head.id).organization_id = O2;
    stored(w, head.id).version = 7;
    stored(w, head.id).status = 'approved';

    const decide = (expectedVersion: number) => () =>
      w.prisma.$transaction((tx: never) =>
        decideLeaveRequestTx(tx, w.ledger, {
          tenantId: T,
          organizationId: O1,
          requestId: String(head.id),
          deciderUserId: HOD,
          requesterUserId: U1,
          decision: 'APPROVED',
          expectedVersion,
          halfDaysAllowed: false,
          intentId: intent(),
          digest: 'd',
        }),
      );
    for (const expected of [1, 7]) {
      await expect(decide(expected)()).rejects.toMatchObject({
        status: 404,
        message: 'Leave request not found',
      });
    }
  });
});

describe('round-45 leaf predicates on every read of a head row', () => {
  it('applies the status filter of the per-staff list', async () => {
    const w = createWorld();
    await seed(w);
    const first = (await file(w, U1)) as Row;
    await w.leaveService.decide(actor(HOD), String(first.id), verdict());
    await file(w, U1, { start_date: '2026-07-01', end_date: '2026-07-01' });

    const all = await w.leaveService.findByStaff(actor(HOD), S1, {} as never);
    expect(all.data).toHaveLength(2);
    const pending = await w.leaveService.findByStaff(actor(HOD), S1, {
      status: 'pending',
    } as never);
    expect(pending.data.map((r) => r.status)).toEqual(['pending']);
    const approved = await w.leaveService.findByStaff(actor(HOD), S1, {
      status: 'approved',
    } as never);
    expect(approved.data.map((r) => r.status)).toEqual(['approved']);
  });

  it("never reads another school's evidence or decisions for the same request id", async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w, U1, {
      evidence: { category: 'HEALTH', reference: 'CERT-1' },
      designated_decider_user_id: HOD,
    })) as Row;
    w.rows('leave_evidence').push({
      tenant_id: T,
      organization_id: O2,
      leave_request_id: head.id,
      category: 'OTHER',
      evidence_ref: 'FOREIGN',
      created_at: new Date(),
    });
    const read = await w.leaveService.readEvidence(actor(U1), String(head.id));
    expect(read.evidence.map((e) => e.evidence_ref)).toEqual(['CERT-1']);

    // a decision recorded under another school does not make its decider a
    // recorded decider of this request
    w.rows('leave_decisions').push({
      tenant_id: T,
      organization_id: O2,
      leave_request_id: head.id,
      decided_by: ADMIN_X,
      decision: 'APPROVED',
    });
    await refused(
      () => w.leaveService.readEvidence(actor(ADMIN), String(head.id)),
      404,
    );
  });

  it('does not reuse a version snapshot that sits under another school', async () => {
    const w = createWorld();
    await seed(w);
    const head = (await file(w, U1)) as Row;
    // the only snapshot of the request sits under another school
    const versions = w.rows('leave_request_versions');
    expect(versions).toHaveLength(1);
    versions[0].organization_id = O2;
    await expect(
      w.leaveService.decide(actor(HOD), String(head.id), verdict()),
    ).rejects.toBeDefined();
    expect(w.rows('leave_decisions')).toHaveLength(0);
  });
});
