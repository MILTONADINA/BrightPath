/**
 * STRUCT-SUBJ wiring: the subject catalogue is registered in the billing module
 * and publication asks the school-named approver grant (family
 * academic.subject_catalogue) on the publishing transaction.
 */
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import type * as ApproverFamilies from '../approver-grants/approver-families';
import {
  compileWiring,
  releaseRefusals,
} from '../institution-rules/wave-wiring.spec-helper';
import { BillingModule } from './billing.module';
import { SubjectCatalogueController } from './subject-catalogue.controller';
import { SubjectCatalogueService } from './subject-catalogue.service';
import { catalogueDb } from './subject-catalogue.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

// SIMULATION: the approver-grants job lists `academic.subject_catalogue`; this
// branch does not have that commit yet. The real list stays closed for every
// other name. Delete this mock at the join.
jest.mock('../approver-grants/approver-families', () => {
  const real = jest.requireActual<typeof ApproverFamilies>(
    '../approver-grants/approver-families',
  );
  return {
    ...real,
    approverOperation: (family: string) =>
      family === 'academic.subject_catalogue'
        ? `${real.APPROVER_OPERATION_PREFIX}${family}`
        : real.approverOperation(family),
  };
});

const user = (sub: string) => ({ sub, tenant_id: TENANT });

/** ADMIN drafts and is also named: only the never-your-own-draft rule stops them. */
async function setup() {
  const approvers = world();
  const catalogue = await catalogueDb({
    subjects: [{ id: 's1', tenant_id: TENANT, code: 'MATH', is_active: true }],
  });
  let inTransaction = false;
  let withdrawn = false;
  const locksTakenInside: boolean[] = [];
  const grants = [PERSON, ADMIN].map((principal_id) =>
    approvers.nominated({
      principal_id,
      operations: ['school.named_approver.academic.subject_catalogue'],
    }),
  );
  approvers.db.$executeRaw.mockImplementation(() => {
    locksTakenInside.push(inTransaction);
    // Another writer's withdrawal commits while this one waits for the lock.
    if (withdrawn)
      approvers.db.access_grant_revocations.rows.push({
        grant_id: grants[0].id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    return Promise.resolve(1);
  });
  const database: Record<string, unknown> = {
    ...catalogue.client,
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
  const wiring = await compileWiring(BillingModule, database);
  const service = (sub: string) =>
    wiring.resolve(SubjectCatalogueService, user(sub));
  const draft = await (
    await service(ADMIN)
  ).draft(
    { userId: ADMIN, tenantId: TENANT },
    {
      organization_id: SCHOOL,
      subject_code: 'MATH',
      is_core: true,
      base_version: 0,
      reason: 'Curriculum meeting minute',
    },
    'd-1',
  );
  const publish = async (sub: string, key: string) =>
    (await service(sub)).publish(
      { userId: sub, tenantId: TENANT },
      draft.id,
      { organization_id: SCHOOL },
      key,
    );
  return {
    ...wiring,
    publish,
    locksTakenInside,
    versions: catalogue.data.subject_catalogue_versions,
    withdrawNomination: () => (withdrawn = true),
  };
}

describe('STRUCT-SUBJ billing wiring', () => {
  it('registers the subject-catalogue controller and every route refuses in a release runtime', async () => {
    const { resolve, app } = await compileWiring(BillingModule, {});
    await expect(
      resolve(SubjectCatalogueController, {
        sub: PERSON,
        tenant_id: TENANT,
      }),
    ).resolves.toBeInstanceOf(SubjectCatalogueController);
    expect(releaseRefusals(SubjectCatalogueController)).toEqual({
      draft: 503,
      publish: 503,
      list: 503,
    });
    await app.close();
  });

  it('admits the person the school named, inside the transaction, and refuses the drafter and an unnamed person', async () => {
    const { publish, versions, locksTakenInside, app } = await setup();
    await expect(publish(ADMIN, 'p-self')).rejects.toMatchObject({
      response: { code: 'SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED' },
    });
    await expect(publish(OTHER, 'p-other')).rejects.toMatchObject({
      response: { code: 'SUBJECT_CATALOGUE_APPROVER_REQUIRED' },
    });
    expect(versions).toHaveLength(0);
    await expect(publish(PERSON, 'p-1')).resolves.toMatchObject({
      version: 1,
    });
    // Every grant lock is held by the transaction that writes the publication.
    expect(locksTakenInside.length).toBeGreaterThan(0);
    expect(locksTakenInside.every(Boolean)).toBe(true);
    await app.close();
  });

  it('publishes nothing when the nomination is withdrawn before the publication is written', async () => {
    const { publish, versions, withdrawNomination, app } = await setup();
    withdrawNomination();
    await expect(publish(PERSON, 'p-1')).rejects.toMatchObject({
      response: { code: 'SUBJECT_CATALOGUE_APPROVER_REQUIRED' },
    });
    expect(versions).toHaveLength(0);
    await app.close();
  });
});
