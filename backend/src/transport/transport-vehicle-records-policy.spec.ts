import { Prisma } from '@prisma/client';
import { TRANSPORT_POLICY_CATEGORY } from './transport-core.helper';
import { readTransportPolicy } from './transport-vehicle-records.helper';

// API-TRANSPORT-POLICY-AC-001 (docs/architecture/specs/API_DESIGN_SPEC.md):
// the transport records policy is tenant-wide.
describe('API-TRANSPORT-POLICY-001 tenant-wide records policy', () => {
  it('reads one tenant_settings row keyed by tenant and category, never by school', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValue({ settings: { guardian_assignment_enabled: true } });
    const db = { tenant_settings: { findFirst } };

    const policy = await readTransportPolicy(db as never, 'tenant-1');

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        setting_category: TRANSPORT_POLICY_CATEGORY,
      },
      select: { settings: true },
    });
    expect(policy.guardianPathEnabled).toBe(true);
  });

  it('fails when tenant_settings gains a school column, forcing the per-school product decision (LB-07)', () => {
    expect(Object.keys(Prisma.Tenant_settingsScalarFieldEnum)).not.toContain(
      'organization_id',
    );
  });
});
