// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
import { latestPublishedVersion } from './transport-route-versions.helper';

describe('latestPublishedVersion school predicate [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions]', () => {
  const db = () => ({
    transport_route_versions: { findFirst: jest.fn().mockResolvedValue(null) },
  });

  it('narrows the lookup to the schools it is given', async () => {
    const tx = db();
    await latestPublishedVersion(tx as never, 't', 'r', {
      organization_id: { in: ['o1'] },
    });
    expect(
      tx.transport_route_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't',
      route_id: 'r',
      organization_id: { in: ['o1'] },
    });
  });

  it('stays tenant-wide when no school is given', async () => {
    const tx = db();
    await latestPublishedVersion(tx as never, 't', 'r');
    expect(
      tx.transport_route_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't', route_id: 'r' });
  });
});
