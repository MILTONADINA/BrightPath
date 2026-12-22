import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import type { LearnerRecordAuthorityPort } from './learner-record-authority.port';
import { LearnerRecordListService } from './learner-record-list.service';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { LearnerRecordReader } from './learner-record-reader';
import type { LearnerRecordFamily } from './learner-record.types';
import { LearnerRecordsService } from './learner-records.service';

/**
 * Two tenants, two sibling schools and one learner in each school of the first
 * tenant: what the lifecycle scenarios run against, in memory or on PostgreSQL.
 */
export interface LearnerWorld {
  tenant: string;
  otherTenant: string;
  school: string;
  siblingSchool: string;
  learner: string;
  siblingLearner: string;
  /** Two users of the first tenant: audit rows reference them. */
  drafter: string;
  approver: string;
}

export const newWorld = (): LearnerWorld => ({
  tenant: randomUUID(),
  otherTenant: randomUUID(),
  school: randomUUID(),
  siblingSchool: randomUUID(),
  learner: randomUUID(),
  siblingLearner: randomUUID(),
  drafter: randomUUID(),
  approver: randomUUID(),
});

/** Drafting grants and named approvers, both empty until a test adds them. */
export class TestAuthority implements LearnerRecordAuthorityPort {
  readonly drafters = new Map<string, string>();
  readonly approvers = new Set<string>();

  name(school: string, family: LearnerRecordFamily, person: string): void {
    this.approvers.add(`${school}|${family}|${person}`);
  }

  draftingSchoolId(
    _tenant: string,
    actor: string,
    family: LearnerRecordFamily,
  ): Promise<string | null> {
    return Promise.resolve(this.drafters.get(`${actor}|${family}`) ?? null);
  }

  isNamedApprover(
    school: string,
    family: LearnerRecordFamily,
    person: string,
  ): Promise<boolean> {
    return Promise.resolve(this.approvers.has(`${school}|${family}|${person}`));
  }
}

/** The services of one family with a drafter and a second, named person. */
export function learnerRecordKit(
  prisma: PrismaService,
  world: LearnerWorld,
  family: LearnerRecordFamily,
) {
  const authority = new TestAuthority();
  const { drafter, approver } = world;
  authority.drafters.set(`${drafter}|${family}`, world.school);
  // The drafter is named too, so only the self rule can refuse them.
  authority.name(world.school, family, drafter);
  authority.name(world.school, family, approver);
  const records = new LearnerRecordsService(prisma, authority);
  const publications = new LearnerRecordPublicationService(prisma, authority);
  return {
    authority,
    drafter,
    approver,
    records,
    publications,
    lists: new LearnerRecordListService(prisma, authority),
    reader: new LearnerRecordReader(prisma),
    publish: (
      versionId: string,
      actor: string = approver,
      school: string = world.school,
      intent: string = randomUUID(),
      tenant: string = world.tenant,
    ) =>
      publications.publish(tenant, actor, family, versionId, {
        intent_id: intent,
        school_id: school,
      }),
  };
}
