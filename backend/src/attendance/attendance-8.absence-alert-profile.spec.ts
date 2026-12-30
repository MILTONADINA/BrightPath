import { Test } from '@nestjs/testing';
import {
  ACTOR,
  LEARNER_A,
  LINK_A,
  SCHOOL,
  TENANT,
  buildFake,
  type Fake,
} from '../communication/outbox/comm-outbox-fake.spec-helper';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { AttendanceMarkService } from './attendance-mark.service';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import * as guardianNoticePolicy from './attendance-guardian-notice-policy.helper';

// Authz, enrolment and entry writes have their own specs; this one isolates
// where the guardian alert is written and which release profile writes it.
jest.mock('./attendance-class-ownership.helper', () => ({
  resolveAttendanceClassOrganizationFromSnapshot: jest.fn(
    // The same school the test's commit arguments name.
    () => Promise.resolve('22222222-2222-4222-8222-222222222222'),
  ),
}));
jest.mock('./attendance-entries-enrollment.helper', () => ({
  validateStudentEnrollmentsForClass: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./attendance-entry-transaction.helper', () => ({
  upsertAttendanceEntriesInTransaction: jest.fn().mockResolvedValue([]),
}));

const CLASS = '33333333-3333-4333-8333-333333333333';
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const GUARDIAN_USER = '88888888-8888-4888-8888-888888888888';
const DAY = new Date('2026-04-01T00:00:00.000Z');

/**
 * The attendance tables plus the real outbox fake, behind one transaction that
 * keeps its own writes pending: a throw discards the mark AND any outbox row
 * the transaction client wrote; a row written through the ROOT client is not
 * part of the unit and survives (that is what makes a floating write visible).
 */
function world() {
  const fake: Fake = buildFake();
  const guardianRead = jest.fn(() =>
    Promise.resolve([
      {
        student_id: LEARNER_A,
        guardians: { user_id: GUARDIAN_USER },
        students: { first_name: 'Ada' },
      },
    ]),
  );
  fake.prisma.student_guardians = { findMany: guardianRead };
  const committedMarks: string[] = [];
  const outboxCreateMany = (
    fake.prisma.comm_outbox as {
      createMany: (args: { data: unknown[] }) => Promise<unknown>;
    }
  ).createMany;
  const transaction = async <T>(
    fn: (tx: Record<string, unknown>) => Promise<T>,
  ): Promise<T> => {
    const pendingMarks: string[] = [];
    let txOutboxRows = 0;
    const tx = {
      ...fake.prisma,
      comm_outbox: {
        ...(fake.prisma.comm_outbox as object),
        createMany: async (args: { data: unknown[] }) => {
          txOutboxRows += args.data.length;
          return outboxCreateMany(args);
        },
      },
      attendance_records: {
        upsert: () =>
          Promise.resolve({
            id: RECORD,
            organization_id: SCHOOL,
            status: 'draft',
          }),
        updateMany: () => {
          pendingMarks.push('completed');
          return Promise.resolve({ count: 1 });
        },
      },
      attendance_entries: { findMany: () => Promise.resolve([]) },
    };
    try {
      const result = await fn(tx);
      committedMarks.push(...pendingMarks);
      return result;
    } catch (error) {
      fake.outbox.splice(fake.outbox.length - txOutboxRows, txOutboxRows);
      throw error;
    }
  };
  const prisma = { ...fake.prisma, $transaction: jest.fn(transaction) };
  const commit = async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    return commitBulkAttendance(moduleRef.get(PrismaService), {
      authorization: createAttendanceMarkAuthorization({
        userId: ACTOR,
        tenantId: TENANT,
        authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
        organizationScope: { tenantWide: true, organizationIds: [] },
      }),
      classId: CLASS,
      organizationId: SCHOOL,
      date: DAY,
      studentIds: [LEARNER_A],
      status: 'absent',
    });
  };
  return { fake, commit, committedMarks, guardianRead };
}

describe('attendance-8: the alert follows the release profile, inside the mark transaction', () => {
  let profile: jest.SpyInstance;
  afterEach(() => profile.mockRestore());

  describe('a profile WITH a guardian surface', () => {
    beforeEach(() => {
      profile = jest
        .spyOn(
          guardianNoticePolicy,
          'isAttendanceGuardianAbsenceNoticeApproved',
        )
        .mockReturnValue(true);
    });

    it('commits the outbox row together with the mark, not sent', async () => {
      const { fake, commit, committedMarks } = world();
      await commit();
      expect(committedMarks).toEqual(['completed']);
      expect(fake.outbox).toHaveLength(1);
      expect(fake.outbox[0]).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        purpose: 'guardian_messaging',
        recipient_relationship_id: LINK_A,
        state: 'queued',
        enqueued_by: ACTOR,
      });
      // queued is not sent: no provider accepted anything
      expect(fake.acceptances).toHaveLength(0);
    });

    it('rolls the outbox row back with the mark when the transaction fails', async () => {
      const { fake, commit, committedMarks } = world();
      fake.failNext.audit = true; // the outbox's audit fact cannot be written
      await expect(commit()).rejects.toThrow('audit write refused');
      expect(committedMarks).toEqual([]);
      expect(fake.outbox).toHaveLength(0);
    });
  });

  describe('a profile WITHOUT a guardian surface', () => {
    beforeEach(() => {
      profile = jest
        .spyOn(
          guardianNoticePolicy,
          'isAttendanceGuardianAbsenceNoticeApproved',
        )
        .mockReturnValue(false);
    });

    it('writes nothing to the outbox, reads no guardian and sends nothing', async () => {
      const { fake, commit, committedMarks, guardianRead } = world();
      await commit();
      expect(committedMarks).toEqual(['completed']);
      expect(fake.outbox).toHaveLength(0);
      expect(fake.audit).toHaveLength(0);
      expect(fake.acceptances).toHaveLength(0);
      expect(guardianRead).not.toHaveBeenCalled();
    });
  });
});

describe('attendance-8: the mark service holds no notification sender', () => {
  it('injects only the database and the audit log', () => {
    expect(
      Reflect.getMetadata('design:paramtypes', AttendanceMarkService),
    ).toEqual([PrismaService, AuditService]);
  });
});
