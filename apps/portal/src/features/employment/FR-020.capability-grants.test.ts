import { describe, expect, it } from 'vitest';
import {
  EMPLOYMENT_PORTAL_CAPABILITIES,
  employmentCapabilityGranted,
} from './capability-grants';

describe('FR-020 portal employment capability grants deny by default', () => {
  it('FR-020 an empty or missing grant list offers no case operation', () => {
    for (const capability of EMPLOYMENT_PORTAL_CAPABILITIES) {
      expect(employmentCapabilityGranted(null, capability)).toBe(false);
      expect(employmentCapabilityGranted(undefined, capability)).toBe(false);
      expect(employmentCapabilityGranted([], capability)).toBe(false);
    }
  });

  it('FR-020 only a capability named by the server snapshot is offered', () => {
    expect(
      employmentCapabilityGranted(
        ['employment.investigation.open'],
        'employment.investigation.open',
      ),
    ).toBe(true);
    expect(
      employmentCapabilityGranted(
        ['employment.investigation.open'],
        'employment.decision.commit',
      ),
    ).toBe(false);
    expect(employmentCapabilityGranted(['ADMIN'], 'employment.finding.record')).toBe(false);
  });
});
