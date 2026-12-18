// INV-TENANCY-001: the supersession closes the predecessor ONLY inside the
// caller's tenant and school. The version list is read scoped, but the close is
// its own write: it must carry the tenant and school predicates itself, so a
// version id from another tenant or school can never be closed by this path.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { supersedeCurrentPolicy } from './assessment-policy-supersede.helper';
import { loadPolicyVersions } from './assessment-policy-persistence.helper';

jest.mock('./assessment-policy-persistence.helper', () => ({
  draftOf: jest.fn(() => ({})),
  insertPolicyVersion: jest.fn(() => Promise.resolve({ id: 'NEW' })),
  loadPolicyVersions: jest.fn(),
}));
jest.mock('./assessment-policy-versions.helper', () => ({
  publishOrSupersedePolicy: jest.fn((versions: { id: string }[]) => [
    { ...versions[0], effective_to: '2026-06-30' },
    { id: 'NEW', version: 2 },
  ]),
}));
jest.mock('./academic-stale-refusal.helper', () => ({
  authoredIntentOf: jest.fn(() => ({})),
  currentPolicyDto: jest.fn(),
  throwIfStaleOrRefused: jest.fn((value: unknown) => Promise.resolve(value)),
  throwStalePolicy: jest.fn(() => Promise.reject(new Error('stale'))),
}));
jest.mock('./academic-structure.helper', () => ({
  toPolicyVersionDto: jest.fn((row: unknown) => row),
  writeAcademicAudit: jest.fn(() => Promise.resolve()),
}));

const TENANT = 'tenant-a';
const SCHOOL = 'school-a';
const dto = { base_version: 1 } as never;

function run(rowTenant: string, rowSchool: string) {
  const store = scopedRowStore('assessment_policy_versions', [
    {
      id: 'V1',
      tenant_id: rowTenant,
      organization_id: rowSchool,
      effective_to: null,
    },
  ]);
  (loadPolicyVersions as jest.Mock).mockResolvedValue([
    { id: 'V1', version: 1, effective_to: null },
  ]);
  const tx = { assessment_policy_versions: store } as never;
  return {
    store,
    result: supersedeCurrentPolicy(tx, 'actor', 'V1', dto, TENANT, SCHOOL),
  };
}

describe('supersedeCurrentPolicy tenant and school predicates (INV-TENANCY-001)', () => {
  it('closes the predecessor in the caller tenant and school', async () => {
    const { store, result } = run(TENANT, SCHOOL);
    await expect(result).resolves.toMatchObject({ id: 'NEW' });
    expect(store.update).toHaveBeenCalledWith({
      where: { id: 'V1', tenant_id: TENANT, organization_id: SCHOOL },
      data: { effective_to: new Date('2026-06-30T00:00:00.000Z') },
    });
    expect(store.rows[0].effective_to).toEqual(
      new Date('2026-06-30T00:00:00.000Z'),
    );
  });

  it('never closes another tenant version with the same id', async () => {
    const { store, result } = run('tenant-b', SCHOOL);
    await expect(result).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].effective_to).toBeNull();
  });

  it('never closes another school version in the same tenant', async () => {
    const { store, result } = run(TENANT, 'school-b');
    await expect(result).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].effective_to).toBeNull();
  });
});
