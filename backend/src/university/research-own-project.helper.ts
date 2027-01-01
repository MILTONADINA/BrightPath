/**
 * Feature 77 FR-039: nobody supervises, examines or issues a result for their
 * own project, and a supervisor of a project is never its examiner. Read inside
 * the writing transaction, after the project lock.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';

type Db = Prisma.TransactionClient;
type Subject = Pick<
  ResearchProjectInScope,
  'id' | 'tenantId' | 'studentId' | 'supervisorId'
>;

/** One project's people. Assignments and appointments count once made. */
const BOUND = 200;

export interface ProjectParties {
  /** The learner's account, when the student record is linked to one. */
  readonly learner: string | null;
  readonly supervisorStaff: ReadonlySet<string>;
  readonly supervisorAccounts: ReadonlySet<string>;
  readonly examinerStaff: ReadonlySet<string>;
  readonly examinerAccounts: ReadonlySet<string>;
}

export const lower = (id: string | null | undefined) => id?.toLowerCase() ?? '';

export async function projectParties(
  db: Db,
  project: Subject,
): Promise<ProjectParties> {
  const where = { tenant_id: project.tenantId, project_id: project.id };
  const student = await db.students.findFirst({
    where: { id: project.studentId, tenant_id: project.tenantId },
    select: { profile_id: true },
  });
  const assigned = await db.supervisor_assignments.findMany({
    where,
    select: { supervisor_id: true },
    take: BOUND,
  });
  const appointed = await db.examiner_appointments.findMany({
    where,
    select: { examiner_id: true },
    take: BOUND,
  });
  const supervisors = new Set(
    [project.supervisorId, ...assigned.map((row) => row.supervisor_id)]
      .map(lower)
      .filter(Boolean),
  );
  const examiners = new Set(appointed.map((row) => lower(row.examiner_id)));
  const ids = [...new Set([...supervisors, ...examiners])];
  const staff = ids.length
    ? await db.staff.findMany({
        where: { tenant_id: project.tenantId, id: { in: ids } },
        select: { id: true, user_id: true, profile_id: true },
        take: ids.length,
      })
    : [];
  const accounts = (of: ReadonlySet<string>) =>
    new Set(
      staff
        .filter((row) => of.has(lower(row.id)))
        .flatMap((row) => [lower(row.user_id), lower(row.profile_id)])
        .filter(Boolean),
    );
  return {
    learner: student?.profile_id ? lower(student.profile_id) : null,
    supervisorStaff: supervisors,
    supervisorAccounts: accounts(supervisors),
    examinerStaff: examiners,
    examinerAccounts: accounts(examiners),
  };
}

export const isLearner = (parties: ProjectParties, account: string) =>
  parties.learner !== null && parties.learner === lower(account);

/** The accounts a staff record signs in with, in the tenant. */
export async function staffAccounts(
  db: Db,
  tenantId: string,
  staffId: string,
): Promise<string[]> {
  const staff = await db.staff.findFirst({
    where: { id: staffId, tenant_id: tenantId },
    select: { user_id: true, profile_id: true },
  });
  return staff
    ? [lower(staff.user_id), lower(staff.profile_id)].filter(Boolean)
    : [];
}

export function ownProjectRefusal(): DomainException {
  return Object.assign(
    new DomainException(
      ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
      'Nobody supervises, examines or decides their own research project',
    ),
    { provenNoEffect: true },
  );
}
