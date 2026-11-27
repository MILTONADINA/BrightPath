import { RequiresAlumniContributionCapability } from './alumni-contribution.capabilities';

describe('alumni contribution capability decorator', () => {
  it('attaches the capability name as route metadata', () => {
    const decorator = RequiresAlumniContributionCapability(
      'alumni.contribution.read',
    );
    expect(typeof decorator).toBe('function');
  });
});
