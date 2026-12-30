import {
  projectNetwork,
  type ProjectionSourceRow,
} from './network-projection.helper';

const rows: ProjectionSourceRow[] = [
  {
    id: 'a1',
    tenant_id: 't',
    organization_id: 'A',
    currency: 'KES',
    amount: '100',
    detail: { learner: 'Amina' },
  },
  {
    id: 'a2',
    tenant_id: 't',
    organization_id: 'A',
    currency: 'USD',
    amount: '5',
    detail: { learner: 'Baraka' },
  },
  {
    id: 'b1',
    tenant_id: 't',
    organization_id: 'B',
    currency: 'KES',
    amount: '40',
    detail: { learner: 'Chausiku' },
  },
  {
    id: 'x1',
    tenant_id: 'other',
    organization_id: 'A',
    currency: 'KES',
    amount: '999',
    detail: { learner: 'Foreign' },
  },
];

describe('FR-012 minimum aggregate for tenant-wide principals; attributed network projection', () => {
  it('FR-012: a principal without the finance authority gets only per-school counts, no learner record', () => {
    const p = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A', 'B'],
        resourceAuthorities: [],
      },
      'FINANCE',
    );
    expect(p).toEqual({
      shape: 'MINIMUM_AGGREGATE',
      schools: [
        { source_organization_id: 'A', row_count: 2 },
        { source_organization_id: 'B', row_count: 1 },
      ],
    });
    expect(JSON.stringify(p)).not.toMatch(/Amina|Baraka|Chausiku|amount/);
  });

  it('FR-012: a principal authorized in A and B gets attributed rows and separate currency totals', () => {
    const p = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A', 'B'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    if (p.shape !== 'NETWORK') throw new Error('expected NETWORK');
    expect(p.rows.map((r) => [r.id, r.source_organization_id])).toEqual([
      ['a1', 'A'],
      ['a2', 'A'],
      ['b1', 'B'],
    ]);
    expect(p.totals).toEqual([
      { currency: 'KES', amount: '140', row_count: 2 },
      { currency: 'USD', amount: '5', row_count: 1 },
    ]);
    expect(
      p.schools.find((s) => s.source_organization_id === 'B')?.totals,
    ).toEqual([{ currency: 'KES', amount: '40', row_count: 1 }]);
  });

  it('FR-012: removing B authority removes B from rows, counts and totals', () => {
    const p = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    const text = JSON.stringify(p);
    expect(text).not.toContain('b1');
    expect(text).not.toContain('"B"');
    expect(text).not.toContain('Chausiku');
    if (p.shape !== 'NETWORK') throw new Error('expected NETWORK');
    expect(p.totals).toEqual([
      { currency: 'KES', amount: '100', row_count: 1 },
      { currency: 'USD', amount: '5', row_count: 1 },
    ]);
  });

  it('FR-012: a foreign-tenant row never enters a count even with a matching leaf id', () => {
    const p = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A'],
        resourceAuthorities: [],
      },
      'FINANCE',
    );
    expect(p).toEqual({
      shape: 'MINIMUM_AGGREGATE',
      schools: [{ source_organization_id: 'A', row_count: 2 }],
    });
  });
});
