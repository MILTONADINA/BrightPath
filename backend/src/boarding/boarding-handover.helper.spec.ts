import { createHash } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { recordHandover } from './boarding-handover.helper';
import { createRecipientAuthorization } from './boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import { BoardingHandoverController } from './boarding-handover.controller';
import { RecordHandoverDto } from './dto/boarding-handover.dto';

/**
 * BP-BOARDING-HANDOVER-001 (US-06.7 / FR-007). Behaviour proof against an
 * in-memory fake of the exeat, student, guardian-link, recipient-authorization,
 * handover, dispute and audit rows, so authorization, departure ordering,
 * custody recheck, dispute and replay interact as they do in the transaction.
 */
describe('BPA-BOARDING US-06.7 / FR-007 handover (BP-BOARDING-HANDOVER-001)', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const STUDENT = 'student-1';
  const OTHER_STUDENT = 'student-2';
  const LEAVE = 'e1';
  const APPROVER = 'approver-1';
  const RECORDER = 'recorder-1';
  const HOUSE = 'house-parent-1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const OTHER_SCOPE = { tenantWide: false, organizationIds: ['school-b'] };
  const DEPARTED_AT = new Date('2026-03-25T08:05:00Z');
  const HANDED = '2026-03-25T08:10:00.000Z';
  const INTENT_AUTH = '7d2c1f00-0000-4000-8000-000000000001';
  const INTENT_HANDOVER = '7d2c1f00-0000-4000-8000-000000000002';
  const INTENT_HANDOVER_2 = '7d2c1f00-0000-4000-8000-000000000003';
  const INTENT_DISPUTE = '7d2c1f00-0000-4000-8000-000000000004';
  const INTENT_DISPUTE_2 = '7d2c1f00-0000-4000-8000-000000000005';
  const INTENT_NEW_AUTH = '7d2c1f00-0000-4000-8000-000000000006';
  const MISSING_AUTH = '7d2c1f00-0000-4000-8000-0000000000ff';

  const guardianLink = {
    guardian_id: 'g1',
    relationship: 'mother',
    can_pickup: true,
    custody_rights: 'full',
  };

  type Row = Record<string, unknown>;

  /** Mirrors computeLeaveCustodyFingerprint for the fixture links. */
  function fingerprintOf(links: Row[]): string {
    const canonical = JSON.stringify(
      links.map((l) => [
        l.guardian_id,
        l.relationship,
        l.can_pickup,
        l.custody_rights ?? null,
      ]),
    );
    return createHash('sha256').update(canonical).digest('hex');
  }

  function matches(row: Row, where: Row | undefined, students: Row[]): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'students') {
        const student = students.find((s) => s.id === row.student_id);
        return !!student && matches(student, value as Row, []);
      }
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });
  }

  function table(rows: Row[], students: Row[]) {
    return {
      rows,
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = rows.find((r) => matches(r, where, students));
        return hit ? { ...hit } : null;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where, students));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = { id: `row-${rows.length + 1}`, ...data };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  function makeDb(
    opts: {
      status?: string;
      signOutTime?: Date | null;
      links?: Row[];
      custodyFingerprint?: string | null;
      recipientUserId?: string | null;
      noAuthorization?: boolean;
    } = {},
  ) {
    const links = opts.links ?? [guardianLink];
    const students: Row[] = [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
      {
        id: OTHER_STUDENT,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
    ];
    const exeats: Row[] = [
      {
        id: LEAVE,
        tenant_id: TENANT,
        student_id: STUDENT,
        status: opts.status ?? 'departed',
        approved_by: APPROVER,
        approved_at: new Date('2026-03-25T07:00:00Z'),
        sign_out_time:
          opts.signOutTime === undefined ? DEPARTED_AT : opts.signOutTime,
        sign_out_by: RECORDER,
        custody_fingerprint:
          opts.custodyFingerprint === undefined
            ? fingerprintOf(links)
            : opts.custodyFingerprint,
      },
    ];
    const auths: Row[] = opts.noAuthorization
      ? []
      : [
          {
            id: 'auth-1',
            tenant_id: TENANT,
            organization_id: ORG,
            student_id: STUDENT,
            recipient_name: 'Aunt Mary',
            recipient_relationship: 'aunt',
            recipient_user_id: opts.recipientUserId ?? null,
            intent_id: INTENT_AUTH,
            intent_digest: 'a'.repeat(64),
            authorized_by: HOUSE,
            status: 'active',
          },
        ];
    const handovers: Row[] = [];
    const disputes: Row[] = [];
    const audits: Row[] = [];
    const tx = {
      exeat_requests: table(exeats, students),
      students: table(students, []),
      student_guardians: {
        findMany: jest.fn(async () => links.map((l) => ({ ...l }))),
      },
      boarding_recipient_authorizations: table(auths, students),
      boarding_handovers: table(handovers, students),
      boarding_handover_disputes: table(disputes, students),
      audit_logs: table(audits, []),
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as PrismaService;
    return { prisma, auths, handovers, disputes, audits, exeats, links };
  }

  const handoverInput = (overrides: Partial<RecordHandoverDto> = {}) => ({
    intent_id: INTENT_HANDOVER,
    recipient_authorization_id: 'auth-1',
    handed_over_at: HANDED,
    evidence_ref: 'form-7-signed',
    ...overrides,
  });

  it('US-06.7 / FR-007 refuses handover on a guardian pickup link and a leave approval alone (BP-BOARDING-HANDOVER-AC-001)', async () => {
    const db = makeDb({ noAuthorization: true });
    await expect(
      recordHandover(db.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
    ).rejects.toMatchObject({
      response: { code: 'RECIPIENT_NOT_AUTHORIZED' },
    });
    expect(db.handovers).toHaveLength(0);
  });

  it('US-06.7 / FR-007 refuses a recipient authorization that belongs to another learner (BP-BOARDING-HANDOVER-AC-001)', async () => {
    const db = makeDb();
    db.auths[0].student_id = OTHER_STUDENT;
    await expect(
      recordHandover(db.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
    ).rejects.toMatchObject({
      response: { code: 'RECIPIENT_NOT_AUTHORIZED' },
    });
    expect(db.handovers).toHaveLength(0);
  });

  it('US-06.7 / FR-007 needs no departed leave: an active recipient authorization is enough, the leave state is not a precondition (BP-BOARDING-HANDOVER-001)', async () => {
    const notDeparted = makeDb({ status: 'approved', signOutTime: null });
    await expect(
      recordHandover(
        notDeparted.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        handoverInput(),
        SCOPE,
      ),
    ).resolves.toMatchObject({ exeat_id: LEAVE });
    expect(notDeparted.handovers).toHaveLength(1);
  });

  it('US-06.7 / FR-007 records handover to an active authorization, replays by intent and refuses a second handover (BP-BOARDING-HANDOVER-001)', async () => {
    const db = makeDb();
    const first = await recordHandover(
      db.prisma,
      LEAVE,
      TENANT,
      HOUSE,
      handoverInput(),
      SCOPE,
    );
    expect(first).toMatchObject({
      exeat_id: LEAVE,
      recipient_authorization_id: 'auth-1',
      organization_id: ORG,
    });
    expect(db.audits.map((a) => a.action)).toContain(
      'boarding.handover.record',
    );

    const replay = await recordHandover(
      db.prisma,
      LEAVE,
      TENANT,
      HOUSE,
      handoverInput(),
      SCOPE,
    );
    expect(replay.id).toBe(first.id);
    expect(db.handovers).toHaveLength(1);

    await expect(
      recordHandover(
        db.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        handoverInput({ intent_id: INTENT_HANDOVER_2 }),
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'ALREADY_HANDED_OVER' } });

    await expect(
      recordHandover(
        db.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        handoverInput({ evidence_ref: 'other-evidence' }),
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'INTENT_CONFLICT' } });
  });

  it('US-06.7 / FR-007 refuses handover when custody changed after approval (BP-BOARDING-HANDOVER-001)', async () => {
    const db = makeDb({ custodyFingerprint: 'f'.repeat(64) });
    await expect(
      recordHandover(db.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
    ).rejects.toMatchObject({ response: { code: 'CUSTODY_CHANGED' } });
  });

  it('US-06.7 / FR-007 keeps the recipient distinct from the recorder, approver and departure recorder (BP-BOARDING-HANDOVER-001)', async () => {
    for (const userId of [HOUSE, APPROVER, RECORDER]) {
      const db = makeDb({ recipientUserId: userId });
      await expect(
        recordHandover(db.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
      ).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
      expect(db.handovers).toHaveLength(0);
    }
  });

  it('US-06.7 / FR-007 answers an out-of-school handover with not-found (INV-AUTHZ-025)', async () => {
    const db = makeDb();
    await expect(
      recordHandover(
        db.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        handoverInput(),
        OTHER_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.handovers).toHaveLength(0);
  });

  it('FR-007 disputed recipient opens a safety case, refuses handover and replays the dispute (BP-BOARDING-HANDOVER-AC-001)', async () => {
    const db = makeDb();
    const dispute = await disputeRecipientAuthorization(
      db.prisma,
      'auth-1',
      TENANT,
      HOUSE,
      { intent_id: INTENT_DISPUTE, reason: 'Parent disputes this recipient' },
      SCOPE,
    );
    expect(dispute).toMatchObject({
      recipient_authorization_id: 'auth-1',
      student_id: STUDENT,
    });
    expect(db.auths[0].status).toBe('disputed');
    expect(db.audits.map((a) => a.action)).toContain(
      'boarding.recipient_authorization.dispute',
    );

    await expect(
      recordHandover(db.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
    ).rejects.toMatchObject({ response: { code: 'DISPUTED' } });

    const replay = await disputeRecipientAuthorization(
      db.prisma,
      'auth-1',
      TENANT,
      HOUSE,
      { intent_id: INTENT_DISPUTE, reason: 'Parent disputes this recipient' },
      SCOPE,
    );
    expect(replay.id).toBe(dispute.id);
    expect(db.disputes).toHaveLength(1);

    await expect(
      disputeRecipientAuthorization(
        db.prisma,
        'auth-1',
        TENANT,
        HOUSE,
        { intent_id: INTENT_DISPUTE_2, reason: 'Again' },
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'ALREADY_DISPUTED' } });
  });

  it('US-06.7 / FR-007 grants recipient authority with an audited, idempotent row in the learner school (BP-BOARDING-HANDOVER-001)', async () => {
    const db = makeDb();
    const input = {
      intent_id: INTENT_NEW_AUTH,
      student_id: OTHER_STUDENT,
      recipient_name: 'Uncle Joe',
      recipient_relationship: 'uncle',
    };
    const created = await createRecipientAuthorization(
      db.prisma,
      TENANT,
      HOUSE,
      input,
      SCOPE,
    );
    expect(created).toMatchObject({
      student_id: OTHER_STUDENT,
      organization_id: ORG,
      status: 'active',
      authorized_by: HOUSE,
    });
    expect(db.audits.map((a) => a.action)).toContain(
      'boarding.recipient_authorization.create',
    );
    const replay = await createRecipientAuthorization(
      db.prisma,
      TENANT,
      HOUSE,
      input,
      SCOPE,
    );
    expect(replay.id).toBe(created.id);
    await expect(
      createRecipientAuthorization(
        db.prisma,
        TENANT,
        HOUSE,
        { ...input, recipient_name: 'Someone Else' },
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'INTENT_CONFLICT' } });
    await expect(
      createRecipientAuthorization(
        db.prisma,
        TENANT,
        HOUSE,
        { ...input, intent_id: INTENT_HANDOVER },
        OTHER_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('US-06.7 / FR-007 route accepts only the authorization reference and rejects contact fields (BP-BOARDING-HANDOVER-AC-001)', async () => {
    const db = makeDb();
    const controller = new BoardingHandoverController(db.prisma);
    const req = {
      user: { tenant_id: TENANT, sub: HOUSE },
      organizationScope: SCOPE,
    };
    // The route is POST /boarding/handovers; the leave is named in the body.
    const row = await controller.recordHandover(
      Object.assign(new RecordHandoverDto(), {
        ...handoverInput(),
        leave_id: LEAVE,
      }),
      req as RoleScopedRequest,
    );
    expect(row).toMatchObject({ exeat_id: LEAVE });

    const withContact = plainToInstance(RecordHandoverDto, {
      ...handoverInput(),
      // A well-formed body, so the contact field is the only rejected property.
      intent_id: '11111111-1111-4111-8111-111111111111',
      leave_id: '22222222-2222-4222-8222-222222222222',
      recipient_phone: '+255700000000',
    });
    const errors = await validate(withContact, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('recipient_phone');
  });

  it('refuses a recipient who is neither active nor disputed, and a missing learner row', async () => {
    const inactive = makeDb();
    inactive.auths[0].status = 'revoked';
    await expect(
      recordHandover(
        inactive.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        handoverInput(),
        SCOPE,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RECIPIENT_NOT_AUTHORIZED' },
    });

    const gone = makeDb();
    (
      gone.prisma as unknown as { students: { findFirst: jest.Mock } }
    ).students.findFirst.mockResolvedValue(null);
    await expect(
      recordHandover(gone.prisma, LEAVE, TENANT, HOUSE, handoverInput(), SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
