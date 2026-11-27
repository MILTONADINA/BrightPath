// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
import { loadVehicleEvidence } from './transport-vehicle-records.helper';
import type {
  VehicleEvidenceQuery,
  VehicleEvidenceSource,
} from './transport-vehicle-records.helper';
import type { VehicleScopeRow } from './transport-access.helper';

const vehicle = {
  id: 'veh-1',
  organization_id: 'org-1',
  capacity: 10,
  insurance_policy: 'legacy-policy',
  last_service_date: null,
  next_service_due: null,
  insurance_expiry: new Date('2030-01-01T00:00:00.000Z'),
} satisfies VehicleScopeRow;

const kinds = Array.from(
  { length: 130 },
  (_, i) => `k${String(i).padStart(3, '0')}`,
);
kinds.push('insurance');
kinds.sort();

/** A findMany that honours take, orderBy kind and a kind > cursor. */
function dbWith(rows: Array<{ kind: string }>) {
  const findMany = jest.fn(async (args: VehicleEvidenceQuery) => {
    const after = args.where.kind?.gt;
    return rows
      .filter((row) => after === undefined || row.kind > after)
      .slice(0, args.take)
      .map((row) => ({
        kind: row.kind,
        expires_at: row.kind === 'insurance' ? new Date('2020-01-01') : null,
        reference: `ref-${row.kind}`,
      }));
  });
  return {
    db: {
      transport_vehicle_evidence: { findMany },
    } satisfies VehicleEvidenceSource,
    findMany,
  };
}

describe('loadVehicleEvidence paging [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence]', () => {
  it('reads past 100 kinds so an expired insurance override beats the legacy field', async () => {
    const { db, findMany } = dbWith(kinds.map((kind) => ({ kind })));
    const items = await loadVehicleEvidence(db, 'tenant-1', vehicle);
    expect(items).toHaveLength(kinds.length);
    const insurance = items.filter((item) => item.kind === 'insurance');
    expect(insurance).toHaveLength(1);
    expect(insurance[0].expiresAt).toEqual(new Date('2020-01-01'));
    expect(findMany.mock.calls.length).toBeGreaterThan(1);
    for (const [args] of findMany.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        vehicle_id: 'veh-1',
      });
    }
  });
});
