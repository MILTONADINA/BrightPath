/**
 * Feature 63 FR-013/FR-018 wiring: the definition ceremony asks the
 * school-named approver grant (family analytics.participation_definition), and
 * publication re-checks it inside the publishing transaction.
 */
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import {
  compileWiring,
  releaseRefusals,
} from '../institution-rules/wave-wiring.spec-helper';
import { ParticipationDefinitionController } from './participation-definition.controller';
import { ParticipationDefinitionLifecycleModule } from './participation-definition-lifecycle.module';
import { ParticipationDefinitionLifecycleService } from './participation-definition-lifecycle.service';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const scope = { tenantId: TENANT, organizationId: SCHOOL };
const evidence = {
  reason: 'reviewed',
  evidenceRef: 'review-1',
  evidenceProvenance: 'school reviewer record',
};
const stored = {
  id: '40000000-0000-4000-8000-000000000001',
  intent_id: 'intent-draft',
  code: 'count',
  inputs: ['materials_opened'],
  window_days: 7,
  formula_ref: 'raw_count_sum',
  permitted_use: 'school review',
  effective_from: new Date('2027-01-01T00:00:00Z'),
  effective_to: null,
  base_definition_id: null,
  created_by: ADMIN,
  reason: 'proposal',
  evidence_ref: 'record-1',
  evidence_provenance: 'minutes',
};

async function setup(named: string[] = [PERSON, ADMIN]) {
  const approvers = world();
  let inTransaction = false;
  const locksTakenInside: boolean[] = [];
  approvers.db.$executeRaw.mockImplementation(() => {
    locksTakenInside.push(inTransaction);
    return Promise.resolve(1);
  });
  const published = jest.fn().mockResolvedValue({});
  const database: Record<string, unknown> = {
    ...approvers.db,
    participation_definition_drafts: {
      findFirst: jest.fn().mockResolvedValue(stored),
    },
    participation_definition_publications: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: published,
    },
    participation_indicator_definitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    $transaction: async (work: (tx: object) => Promise<unknown>) => {
      inTransaction = true;
      try {
        return await work(database);
      } finally {
        inTransaction = false;
      }
    },
  };
  for (const principal_id of named)
    approvers.nominated({
      principal_id,
      operations: [approverOperation('analytics.participation_definition')],
    });
  const wiring = await compileWiring(
    ParticipationDefinitionLifecycleModule,
    database,
  );
  const publish = async (sub: string) =>
    (
      await wiring.resolve(ParticipationDefinitionLifecycleService, {
        sub,
        tenant_id: TENANT,
      })
    ).publish(
      scope,
      sub,
      stored.id,
      'approve-1',
      evidence,
      new Date('2026-12-22T12:00:00Z'),
    );
  return { ...wiring, publish, published, locksTakenInside, approvers };
}

describe('Feature 63 FR-013 participation definition wiring', () => {
  it('resolves the controller and every route refuses in a release runtime', async () => {
    const { resolve, app } = await setup();
    await expect(
      resolve(ParticipationDefinitionController, {
        sub: ADMIN,
        tenant_id: TENANT,
      }),
    ).resolves.toBeInstanceOf(ParticipationDefinitionController);
    expect(
      Object.values(releaseRefusals(ParticipationDefinitionController)),
    ).toEqual([503, 503, 503, 503]);
    await app.close();
  });

  it('admits the person the school named, inside the transaction, and refuses the drafter', async () => {
    const { publish, published, locksTakenInside, app } = await setup();
    await expect(publish(ADMIN)).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.SELF_APPROVAL' },
    });
    expect(published).not.toHaveBeenCalled();
    await expect(publish(PERSON)).resolves.toEqual({
      definitionId: stored.id,
      versionNo: 1,
    });
    expect(published).toHaveBeenCalledTimes(1);
    expect(locksTakenInside).toContain(true);
    await app.close();
  });

  it('publishes nothing when the nomination is withdrawn before the transaction', async () => {
    const { publish, published, approvers, app } = await setup();
    const open = approvers.db.$executeRaw.getMockImplementation();
    approvers.db.$executeRaw.mockImplementation((query) => {
      // Another writer withdraws this nomination before the lock is granted.
      const rows = approvers.db.access_grants.rows;
      const kept = rows.filter((row) => row.principal_id !== PERSON);
      rows.splice(0, rows.length, ...kept);
      return open!(query);
    });
    await expect(publish(PERSON)).rejects.toMatchObject({
      response: { code: 'INDICATOR.DEFINITION.APPROVER_REQUIRED' },
    });
    expect(published).not.toHaveBeenCalled();
    await app.close();
  });

  it.each([
    ['nobody is named', [], 'INDICATOR.DEFINITION.APPROVER_NOT_NAMED'],
    [
      'someone else is named',
      [PERSON],
      'INDICATOR.DEFINITION.APPROVER_REQUIRED',
    ],
  ])('refuses an unnamed person when %s', async (_label, named, code) => {
    const { publish, published, app } = await setup(named);
    await expect(publish(OTHER)).rejects.toMatchObject({
      response: { code },
    });
    expect(published).not.toHaveBeenCalled();
    await app.close();
  });
});
