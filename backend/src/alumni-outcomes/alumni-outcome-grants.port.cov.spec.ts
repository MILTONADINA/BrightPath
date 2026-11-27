import { NoAlumniOutcomeGrantsReader } from './alumni-outcome-grants.port';

describe('NoAlumniOutcomeGrantsReader', () => {
  it('returns no grants for any field or purpose', async () => {
    const reader = new NoAlumniOutcomeGrantsReader();
    const granted = await reader.grantedAlumni(
      { tenantId: 'tenant-1', organizationId: 'school-1', actorId: 'actor-1' },
      'EMPLOYMENT',
      'RESEARCH',
      ['alum-1'],
    );
    expect(granted.size).toBe(0);
  });
});
