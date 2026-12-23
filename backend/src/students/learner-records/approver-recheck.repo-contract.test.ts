/**
 * feature-03 FR-013 on the migrated database, through the real approver
 * adapter: a nomination withdrawn between the first check and the write stops
 * the publication inside its own transaction.
 */
import type { Prisma } from '@prisma/client';
import { DenyAllActivityCapabilityGrants } from '../../activities/activities-capability-grants.port';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  nominate,
  seedNominator,
} from '../../departments/school-records/approver-nomination.spec-helper';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import { startSchoolRecordDb } from '../../departments/school-records/school-record-pglite.spec-helper';
import {
  W,
  seedWorld,
  uuid,
} from '../../departments/school-records/school-record-world.spec-helper';
import {
  DefaultLearnerRecordAuthority,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { NamedLearnerRecordAuthority } from './learner-record-named-authority';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { TestAuthority } from './learner-record-world.spec-helper';
import type { LearnerRecordFamily } from './learner-record.types';
import { LearnerRecordsService } from './learner-records.service';

/**
 * SIMULATION: `student-achievement` joins the closed list with the
 * approver-grants branch. Delete this block at the join; everything else is real.
 */
jest.mock('../../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['student-achievement'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

jest.setTimeout(240_000);

describe('learner record publication and a withdrawn nomination', () => {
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
    const family = 'student-achievement';
    const nomination = await nominate(db.prisma, family, W.approverUser);
    const real = new NamedLearnerRecordAuthority(
      new DefaultLearnerRecordAuthority(new DenyAllActivityCapabilityGrants()),
      new SchoolNamedApprovers(
        new NamedApproverService(db.prisma, { user: { tenant_id: W.tenant } }),
      ),
    );
    let withdrawNext = false;
    const answers: Array<[string, boolean]> = [];
    const watched: LearnerRecordAuthorityPort = {
      draftingSchoolId: (tenant, actorUserId, held) =>
        real.draftingSchoolId(tenant, actorUserId, held),
      async isNamedApprover(
        schoolId: string,
        held: LearnerRecordFamily,
        personId: string,
        tx?: Prisma.TransactionClient,
      ) {
        const named = await real.isNamedApprover(schoolId, held, personId, tx);
        answers.push([tx ? 'in transaction' : 'before', named]);
        if (withdrawNext && !tx) await nomination.withdraw();
        return named;
      },
    };
    const drafting = new TestAuthority();
    drafting.drafters.set(`${W.drafterUser}|${family}`, W.schoolA);
    const records = new LearnerRecordsService(db.prisma, drafting);
    const publications = new LearnerRecordPublicationService(
      db.prisma,
      watched,
    );
    const draft = (intent: number, title: string) =>
      records.draft(W.tenant, W.drafterUser, family, {
        intent_id: uuid(intent),
        student_id: W.studentA,
        achievement: {
          achievement_type: 'academic',
          title,
          achievement_date: '2026-03-01',
        },
      });
    const publish = (versionId: string, intent: number) =>
      publications.publish(W.tenant, W.approverUser, family, versionId, {
        intent_id: uuid(intent),
      });
    const stored = () =>
      db.prisma.learner_record_publications.count({
        where: { tenant_id: W.tenant },
      });

    const first = await draft(3201, 'One');
    await publish(first.version_id, 3202);
    await expect(stored()).resolves.toBe(1);

    const second = await draft(3203, 'Two');
    withdrawNext = true;
    answers.length = 0;
    await expect(publish(second.version_id, 3204)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.APPROVER.NOT_NAMED' },
    });
    expect(answers).toEqual([
      ['before', true],
      ['in transaction', false],
    ]);
    await expect(stored()).resolves.toBe(1);
  });
});
