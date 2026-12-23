import {
  ADMIN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../../departments/school-records/approver-binding.spec-helper';
import {
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { LearnerRecordController } from './learner-record.controller';
import { LearnerRecordsModule } from './learner-records.module';
import { LEARNER_RECORD_FAMILIES } from './learner-record.types';

/** SIMULATION: see departments/school-records/department-membership.module.spec.ts. */
jest.mock('../../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: [
    'student-achievement',
    'student-certificate',
    'sports-team-membership',
  ],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

const VERSION = '40000000-0000-4000-8000-000000000001';
const INTENT = '40000000-0000-4000-8000-000000000002';

async function setup() {
  const w = world();
  const created = jest.fn(({ data }: { data: Record<string, unknown> }) =>
    Promise.resolve({ id: INTENT, ...data }),
  );
  Object.assign(w.db, {
    learner_record_versions: {
      findFirst: jest.fn(({ where }: { where: { publication?: object } }) =>
        Promise.resolve(
          where.publication
            ? null
            : {
                id: VERSION,
                tenant_id: TENANT,
                organization_id: SCHOOL,
                record_id: VERSION,
                record_version: 1,
                drafted_by: OTHER,
                publication: null,
              },
        ),
      ),
    },
    learner_record_publications: {
      findFirst: jest.fn(() => Promise.resolve(null)),
      create: created,
    },
  });
  const grants = LEARNER_RECORD_FAMILIES.map((family) =>
    w.nominated({ operations: [`school.named_approver.${family}`] }),
  );
  const module = await compileForRequest(LearnerRecordsModule, w.db);
  const publications = await module.resolve(LearnerRecordPublicationService);
  const publish = (personId: string) =>
    publications.publish(TENANT, personId, 'student-achievement', VERSION, {
      intent_id: INTENT,
    });
  return { w, grants, module, publish, created };
}

describe('LearnerRecordsModule wiring (feature 03 FR-012, FR-013)', () => {
  it('compiles with its real providers and resolves its controller', async () => {
    const { module } = await setup();
    await expect(
      module.resolve(LearnerRecordController),
    ).resolves.toBeInstanceOf(LearnerRecordController);
  });

  it.each(LEARNER_RECORD_FAMILIES)(
    'binds %s to the school-named grant: named admitted, others refused',
    async (family) => {
      const { module } = await setup();
      const port = await module.resolve<LearnerRecordAuthorityPort>(
        LEARNER_RECORD_AUTHORITY,
      );
      const ask = (school: string, person: string) =>
        port.isNamedApprover(school, family, person);
      await expect(ask(SCHOOL, PERSON)).resolves.toBe(true);
      await expect(ask(SCHOOL, OTHER)).resolves.toBe(false);
      await expect(ask(SIBLING, PERSON)).resolves.toBe(false);
    },
  );

  it('publishes for the named person; the drafter and an unnamed person are refused', async () => {
    const { publish, created } = await setup();
    await expect(publish(OTHER)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.PUBLISH.SELF' },
    });
    await expect(publish(ADMIN)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.APPROVER.NOT_NAMED' },
    });
    expect(created).not.toHaveBeenCalled();
    await publish(PERSON);
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('refuses when the nomination is withdrawn before the publication is written', async () => {
    const { w, grants, publish, created } = await setup();
    const run = w.db.$transaction.getMockImplementation();
    w.db.$transaction.mockImplementationOnce((fn) => {
      w.db.access_grant_revocations.rows.push(
        ...grants.map((grant) => ({
          grant_id: grant.id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          revoked_at: NOW,
        })),
      );
      return run!(fn);
    });
    await expect(publish(PERSON)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.APPROVER.NOT_NAMED' },
    });
    expect(created).not.toHaveBeenCalled();
  });

  it('leaves drafting refused: the capability grant source denies', async () => {
    const { module } = await setup();
    const port = await module.resolve<LearnerRecordAuthorityPort>(
      LEARNER_RECORD_AUTHORITY,
    );
    for (const family of LEARNER_RECORD_FAMILIES) {
      await expect(
        port.draftingSchoolId(TENANT, PERSON, family),
      ).resolves.toBeNull();
    }
  });
});
