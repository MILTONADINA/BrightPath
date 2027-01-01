/**
 * STRUCT-PROG-001/002 wiring: the programme lifecycle is registered in its
 * feature module and asks the school-named approver grant (family
 * institution.programme) inside the publishing transaction.
 */
import {
  actor,
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import { AcademicProgrammeController } from './academic-programme.controller';
import { ACADEMIC_PROGRAMME_APPROVERS } from './academic-programme.ports';
import type { AcademicProgrammeApprovers } from './academic-programme.ports';
import { AcademicProgrammeService } from './academic-programme.service';
import {
  DEPT_A,
  draftDto,
  programmeDb,
  refusalOf,
} from './academic-programme.spec-helper';
import { InstitutionRulesModule } from './institution-rules.module';
import {
  compileWiring,
  releaseRefusals,
  routesOf,
} from './wave-wiring.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const user = (sub: string) => ({ sub, tenant_id: TENANT });
const publisher = (sub: string) => ({
  userId: sub,
  tenantId: actor().tenantId,
});

async function setup() {
  const approvers = world();
  const programmes = await programmeDb({
    faculties: [{ id: 'fa', tenant_id: TENANT, organization_id: SCHOOL }],
    academic_departments: [{ id: DEPT_A, tenant_id: TENANT, faculty_id: 'fa' }],
    academic_programs: [],
  });
  let inTransaction = false;
  const locksTakenInside: boolean[] = [];
  approvers.db.$executeRaw.mockImplementation(() => {
    locksTakenInside.push(inTransaction);
    return Promise.resolve(1);
  });
  const database: Record<string, unknown> = {
    ...programmes.client,
    ...approvers.db,
    $transaction: async (work: (tx: object) => Promise<unknown>) => {
      inTransaction = true;
      try {
        return await work(database);
      } finally {
        inTransaction = false;
      }
    },
  };
  // The drafter is named too: only the never-your-own-draft rule stops them.
  for (const principal_id of [PERSON, ADMIN])
    approvers.nominated({
      principal_id,
      operations: [approverOperation('institution.programme')],
    });
  const wiring = await compileWiring(InstitutionRulesModule, database);
  return { ...wiring, locksTakenInside };
}

/** The live grant read has its own route tests (J084). */
const granted = () => Promise.resolve();

describe('STRUCT-PROG-002 institution-rules wiring', () => {
  it('registers the programme controller and every route refuses in a release runtime', async () => {
    const { resolve, app } = await setup();
    await expect(
      resolve(AcademicProgrammeController, user(ADMIN)),
    ).resolves.toBeInstanceOf(AcademicProgrammeController);
    const refusals = releaseRefusals(AcademicProgrammeController);
    expect(Object.keys(refusals)).toEqual(
      routesOf(AcademicProgrammeController),
    );
    expect(Object.values(refusals)).toEqual([503, 503, 503, 503]);
    await app.close();
  });

  it('admits the person the school named, inside the transaction, and refuses the drafter and an unnamed person', async () => {
    const { resolve, app, locksTakenInside } = await setup();
    const service = (sub: string) =>
      resolve(AcademicProgrammeService, user(sub));
    const draft = await (
      await service(ADMIN)
    ).draft(
      publisher(ADMIN),
      draftDto({ organization_id: SCHOOL }),
      'd-1',
      granted,
    );
    const publish = async (sub: string, key: string) =>
      (await service(sub)).publish(
        publisher(sub),
        draft.id,
        { organization_id: SCHOOL },
        key,
        granted,
      );
    expect(await refusalOf(publish(ADMIN, 'p-self'))).toBe(
      '403 ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED',
    );
    expect(await refusalOf(publish(OTHER, 'p-other'))).toBe(
      '403 ACADEMIC_PROGRAMME_APPROVER_REQUIRED',
    );
    await expect(publish(PERSON, 'p-1')).resolves.toMatchObject({
      version_no: 1,
    });
    // The grant lock is held by the transaction that writes the publication.
    expect(locksTakenInside.length).toBeGreaterThan(0);
    expect(locksTakenInside.every(Boolean)).toBe(true);
    await app.close();
  });

  it('answers only for the programme family', async () => {
    const { resolve, app } = await setup();
    const port = await resolve<AcademicProgrammeApprovers>(
      ACADEMIC_PROGRAMME_APPROVERS,
      user(PERSON),
    );
    await expect(
      port.isNamedApprover(SCHOOL, 'institution.programme', PERSON),
    ).resolves.toBe(true);
    await expect(
      port.isNamedApprover(SCHOOL, 'subject_catalogue', PERSON),
    ).resolves.toBe(false);
    await app.close();
  });
});
