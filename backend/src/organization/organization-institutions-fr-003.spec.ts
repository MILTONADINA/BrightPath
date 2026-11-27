import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

const PROBED = [
  'institution_model.discovery.list',
  'university.records.read',
  'university.transcript.export',
  'tvet.competency.job.run',
  'communications.provider.dispatch',
];

async function leafWith(admitted: string[]) {
  const s = buildServices(OWNER_TENANT_WIDE, activationSource(admitted));
  const out = await s.institutions.create(
    actor,
    createDto({ institution_type: 'PRIMARY' }),
    'k',
  );
  return { s, leaf: out.organization_id };
}

describe('FR-003 BP-BLUEPRINT-0495-001: changing taxonomy enables no operation', () => {
  it('appends a version as classification only; the response enables nothing', async () => {
    const tiers = ['institution_model.tier.university'];
    const { s, leaf } = await leafWith([...ALL_SETUP_OPERATIONS, ...tiers]);
    const v2 = await s.taxonomy.append(
      actor,
      leaf,
      {
        intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        base_version_no: 1,
        institution_type: 'UNIVERSITY',
      },
      'k2',
    );
    expect(v2.version_no).toBe(2);
    expect(v2.enabled_operations).toEqual([]);
  });

  it.each(PROBED)(
    'after a change to UNIVERSITY, %s stays denied unless the profile admits it',
    async (operation) => {
      const { s, leaf } = await leafWith([
        ...ALL_SETUP_OPERATIONS,
        'institution_model.tier.university',
      ]);
      await s.taxonomy.append(
        actor,
        leaf,
        {
          intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          base_version_no: 1,
          institution_type: 'UNIVERSITY',
        },
        'k3',
      );
      const verdict = await s.taxonomy.operationAccess(actor, leaf, operation);
      expect(verdict.allowed).toBe(false);
    },
  );

  it('only the exact admitted operation runs: an unadmitted append is disabled while an admitted one is allowed', async () => {
    const { s, leaf } = await leafWith(
      ALL_SETUP_OPERATIONS.filter((o) => o !== CAP.TAXONOMY_APPEND),
    );
    const verdict = await s.taxonomy.operationAccess(
      actor,
      leaf,
      CAP.POLICY_PUBLISH,
    );
    expect(verdict.allowed).toBe(true);
    await expect(
      s.taxonomy.append(
        actor,
        leaf,
        {
          intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          base_version_no: 1,
          institution_type: 'SECONDARY',
        },
        'k4',
      ),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('rejects a stale base version with 409 and keeps history append-only', async () => {
    const { s, leaf } = await leafWith(ALL_SETUP_OPERATIONS);
    await expect(
      s.taxonomy.append(
        actor,
        leaf,
        {
          intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          base_version_no: 5,
          institution_type: 'SECONDARY',
        },
        'k5',
      ),
    ).rejects.toMatchObject({ status: 409 });
    const page = await s.taxonomy.list(actor, leaf, { limit: 100 });
    expect(page.items.map((i) => i.version_no)).toEqual([1]);
  });

  it('a group-root role row without a leaf grant is refused', async () => {
    const { s, leaf } = await leafWith(ALL_SETUP_OPERATIONS);
    const scoped = buildServices(
      [{ role: 'owner', organization_id: 'group-root-only' }],
      activationSource(ALL_SETUP_OPERATIONS),
    );
    Object.assign(scoped.tables, s.tables);
    await expect(scoped.taxonomy.list(actor, leaf, {})).rejects.toMatchObject({
      status: 403,
    });
  });
});
