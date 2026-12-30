import { resolveBffSessionExecution } from './release-authority-bff-session-execution.helper';
import type { ExecutionIdentity } from './release-authority-execution-boundary.helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));
const mockValidated = new WeakSet<object>();
const identity: ExecutionIdentity = {
  scope: { kind: 'SCHOOL', tenant_id: 'tenant-1', leaf_school_id: 'school-1' },
  surface_channel: { surface: 'PORTAL', channel: 'web-production' },
  authentication: 'USER',
  checks: 'PERMITTED',
};

describe('SEC-127 BFF-only execution class', () => {
  it('uses the attested resolver for an authenticated cookie principal', () => {
    const input = { user: { sub: 'user-1' } };
    mockValidated.add(input);
    const resolve = jest.fn(() => identity);
    expect(resolveBffSessionExecution(input, resolve)).toBe(identity);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it('does not let a bearer use even an otherwise valid durable identity', () => {
    const resolve = jest.fn(() => identity);
    expect(
      resolveBffSessionExecution({ user: { sub: 'user-1' } }, resolve),
    ).toBeNull();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('does not let BFF attestation without a principal become authentication', () => {
    const input = {};
    mockValidated.add(input);
    const resolve = jest.fn(() => identity);
    expect(resolveBffSessionExecution(input, resolve)).toBeNull();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('does not manufacture scope when durable relationship resolution refuses', () => {
    const input = {
      user: { sub: 'user-1' },
      headers: { 'x-school-id': 'school-1' },
      query: { school_id: 'school-1' },
      body: { tenant_id: 'tenant-1' },
    };
    mockValidated.add(input);
    const resolve = jest.fn(() => null);
    expect(resolveBffSessionExecution(input, resolve)).toBeNull();
    expect(resolve).toHaveBeenCalledTimes(1);
  });
});
