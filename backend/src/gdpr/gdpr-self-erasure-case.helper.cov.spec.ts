import { SELF_SERVICE_INTAKE_CHANNEL } from './gdpr-self-erasure-case.helper';

describe('gdpr self-erasure re-export', () => {
  it('exposes the self-service intake channel', () => {
    expect(typeof SELF_SERVICE_INTAKE_CHANNEL).toBe('string');
    expect(SELF_SERVICE_INTAKE_CHANNEL.length).toBeGreaterThan(0);
  });
});
