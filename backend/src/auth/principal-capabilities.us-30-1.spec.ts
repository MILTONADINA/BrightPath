import { PRINCIPAL_OPERATION_METADATA } from '../common/capabilities/principal-capabilities.capabilities';
import {
  decideAuthority,
  isCompleteMetadata,
} from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

/** US-30.1: role names and ranks never create authority; missing metadata denies. */
describe('US-30.1 labels grant nothing; missing metadata denies', () => {
  const q = (operationId: string) => ({
    tenantId: T1,
    principalId: ADMIN,
    organizationId: SCHOOL_A,
    operationId,
    at: NOW,
    context: { path: 'request' as const, mfaVerified: true },
  });

  it('every catalogued operation declares complete metadata', () => {
    expect(Object.entries(PRINCIPAL_OPERATION_METADATA).length).toBeGreaterThan(
      0,
    );
    for (const [id, meta] of Object.entries(PRINCIPAL_OPERATION_METADATA)) {
      expect(isCompleteMetadata(meta)).toBe(true);
      expect(meta?.operationId).toBe(id);
    }
  });

  it.each(Object.keys(PRINCIPAL_OPERATION_METADATA))(
    '%s is denied to an owner/platform-admin/nurse label with no grant',
    (op) => {
      expect(decideAuthority([], q(op)).allowed).toBe(false);
    },
  );

  it('an operation unknown to the registry is denied even with a grant naming it', () => {
    expect(
      decideAuthority([grant({ operations: ['made.up.op'] })], q('made.up.op')),
    ).toEqual(
      expect.objectContaining({ allowed: false, reason: 'METADATA_MISSING' }),
    );
  });
});
