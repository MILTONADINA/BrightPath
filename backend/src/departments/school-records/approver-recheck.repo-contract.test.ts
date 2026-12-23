/**
 * feature-62 SR-003 on the migrated database, through the real approver
 * adapter: a nomination withdrawn between the first check and the write stops
 * the publication inside its own transaction.
 */
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { nominate, seedNominator } from './approver-nomination.spec-helper';
import { DepartmentMembershipService } from './department-membership.service';
import { SchoolNamedApprovers } from './school-named-approvers';
import { startSchoolRecordDb } from './school-record-pglite.spec-helper';
import {
  Drafters,
  W,
  approver,
  drafter,
  seedWorld,
  uuid,
} from './school-record-world.spec-helper';
import type {
  SchoolRecordApprovers,
  SchoolRecordFamily,
} from './school-record.types';

/**
 * SIMULATION: `staff_department` joins the closed list with the approver-grants
 * branch. Delete this block at the join; everything else is real.
 */
jest.mock('../../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['staff_department'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

jest.setTimeout(240_000);

describe('school record publication and a withdrawn nomination', () => {
  let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;

  beforeAll(async () => {
    db = await startSchoolRecordDb();
    await db.prisma.$executeRawUnsafe(
      "SET session_replication_role = 'replica'",
    );
    await seedWorld(db.prisma);
    await seedNominator(db.prisma, [W.approverUser]);
  });
  afterAll(() => db?.stop());

  it('publishes while the nomination stands and refuses once it is withdrawn before the write', async () => {
    const nomination = await nominate(
      db.prisma,
      'staff_department',
      W.approverUser,
    );
    const real = new SchoolNamedApprovers(
      new NamedApproverService(db.prisma, { user: { tenant_id: W.tenant } }),
    );
    let withdrawNext = false;
    const answers: Array<[string, boolean]> = [];
    const approvers: SchoolRecordApprovers = {
      async isNamedApprover(
        schoolId: string,
        family: SchoolRecordFamily,
        personId: string,
        tx?: Prisma.TransactionClient,
      ) {
        const named = await real.isNamedApprover(
          schoolId,
          family,
          personId,
          tx,
        );
        answers.push([tx ? 'in transaction' : 'before', named]);
        if (withdrawNext && !tx) await nomination.withdraw();
        return named;
      },
    };
    const service = new DepartmentMembershipService(
      db.prisma,
      approvers,
      new Drafters({ [`${W.tenant}|${W.drafterUser}`]: [W.schoolA] }),
    );
    const draft = (intent: number, ends: boolean) =>
      service.draft(drafter, {
        school_id: W.schoolA,
        intent_id: uuid(intent),
        effective_from: '2026-01-05T00:00:00.000Z',
        reason: 'synthetic',
        staff_id: W.member,
        department_id: W.deptA,
        ends,
      });
    const publications = () =>
      db.prisma.school_record_publications.count({
        where: { tenant_id: W.tenant },
      });

    const first = await draft(3101, false);
    await expect(
      service.publish(approver, first.id, {
        school_id: W.schoolA,
        intent_id: uuid(3102),
      }),
    ).resolves.toMatchObject({ published_by: W.approverUser });

    const second = await draft(3103, true);
    withdrawNext = true;
    answers.length = 0;
    await expect(
      service.publish(approver, second.id, {
        school_id: W.schoolA,
        intent_id: uuid(3104),
      }),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
    expect(answers).toEqual([
      ['before', true],
      ['in transaction', false],
    ]);
    await expect(publications()).resolves.toBe(1);
  });
});
