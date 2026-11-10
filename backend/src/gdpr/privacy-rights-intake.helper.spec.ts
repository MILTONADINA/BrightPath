import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  NEUTRAL_INTAKE_HTTP_STATUS,
  NEUTRAL_INTAKE_RECEIPT,
  RIGHTS_INTAKE_PLANNING_LIMITS,
  decideIntake,
  deadlineClockFor,
  logicalRequestDigest,
  neutralIntakeResponse,
} from './privacy-rights-intake.helper';

// US-24.3 / FR-015 / BP-RIGHTS-INTAKE-001 / BP-RIGHTS-INTAKE-AC-001.
describe('US-24.3 / FR-015: identity-opaque rights intake', () => {
  const tenant = '11111111-1111-4111-8111-111111111111';
  const otherTenant = '22222222-2222-4222-8222-222222222222';

  it('BP-RIGHTS-INTAKE-AC-001: the neutral receipt is byte-identical for existing, absent, cross-tenant and impostor requesters', () => {
    const decisions = [
      decideIntake({ verification: 'VERIFIED_SUBJECT', existingCaseId: null }), // existing subject, new case
      decideIntake({ verification: 'UNVERIFIED', existingCaseId: null }), // absent subject or impostor
      decideIntake({ verification: 'UNVERIFIED', existingCaseId: 'case-1' }), // duplicate by an impostor
      decideIntake({
        verification: 'VERIFIED_AGENT',
        existingCaseId: 'case-2',
      }), // reconcile
    ];
    const bodies = decisions.map((d) =>
      JSON.stringify(neutralIntakeResponse(d)),
    );
    expect(new Set(bodies).size).toBe(1);
    expect(bodies[0]).toBe(JSON.stringify(NEUTRAL_INTAKE_RECEIPT));
    expect(NEUTRAL_INTAKE_HTTP_STATUS).toBe(202);
    expect(Object.keys(NEUTRAL_INTAKE_RECEIPT).sort()).toEqual([
      'message',
      'status',
    ]);
  });

  it('BP-RIGHTS-INTAKE-AC-001: a cross-tenant subject digest differs from the same subject in its own tenant but reveals nothing in the receipt', () => {
    const own = logicalRequestDigest({
      tenantId: tenant,
      subjectRef: 'subj-9',
      requestKind: 'ACCESS',
    });
    const cross = logicalRequestDigest({
      tenantId: otherTenant,
      subjectRef: 'subj-9',
      requestKind: 'ACCESS',
    });
    expect(own).not.toBe(cross);
    expect(JSON.stringify(NEUTRAL_INTAKE_RECEIPT)).not.toContain(own);
    expect(JSON.stringify(NEUTRAL_INTAKE_RECEIPT)).not.toContain(cross);
  });

  it('BP-RIGHTS-INTAKE-AC-001: an unverified requester (impostor or unrelated guardian) opens no case', () => {
    expect(
      decideIntake({ verification: 'UNVERIFIED', existingCaseId: null }),
    ).toEqual({ case_action: 'NONE' });
  });

  it('BP-RIGHTS-INTAKE-AC-001: a verified subject or agent opens exactly one case, then reconciles to it', () => {
    expect(
      decideIntake({ verification: 'VERIFIED_SUBJECT', existingCaseId: null }),
    ).toEqual({
      case_action: 'OPEN',
    });
    expect(
      decideIntake({ verification: 'VERIFIED_AGENT', existingCaseId: null }),
    ).toEqual({
      case_action: 'OPEN',
    });
    expect(
      decideIntake({
        verification: 'VERIFIED_AGENT',
        existingCaseId: 'case-7',
      }),
    ).toEqual({
      case_action: 'RECONCILE',
      caseId: 'case-7',
    });
  });

  it('BP-RIGHTS-INTAKE-AC-001: a duplicate logical request yields the same digest, so it reconciles to one case identity', () => {
    const first = logicalRequestDigest({
      tenantId: tenant,
      subjectRef: 'subj-1',
      requestKind: 'ERASURE',
    });
    const second = logicalRequestDigest({
      tenantId: tenant,
      subjectRef: 'subj-1',
      requestKind: 'ERASURE',
    });
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });

  it('BP-RIGHTS-INTAKE-AC-001: a different request kind for the same subject is a different logical request', () => {
    const access = logicalRequestDigest({
      tenantId: tenant,
      subjectRef: 'subj-1',
      requestKind: 'ACCESS',
    });
    const erase = logicalRequestDigest({
      tenantId: tenant,
      subjectRef: 'subj-1',
      requestKind: 'ERASURE',
    });
    expect(access).not.toBe(erase);
  });

  it('BP-RIGHTS-INTAKE-AC-001: an unsupported request kind is refused', () => {
    expect(() =>
      logicalRequestDigest({
        tenantId: tenant,
        subjectRef: 'subj-1',
        requestKind: 'DELETE_ALL' as never,
      }),
    ).toThrow('unsupported rights request kind');
  });

  it('BP-RIGHTS-INTAKE-AC-001: the deadline clock does not start without a jurisdiction profile, and no day count is assumed', () => {
    expect(deadlineClockFor(null)).toEqual({
      status: 'UNAVAILABLE_PENDING_MATRIX',
    });
    expect(deadlineClockFor({ rights_deadline_policy_ref: '  ' })).toEqual({
      status: 'UNAVAILABLE_PENDING_MATRIX',
    });
    expect(
      deadlineClockFor({ rights_deadline_policy_ref: 'REF-DEADLINE-1' }),
    ).toEqual({
      status: 'STARTED',
      policyRef: 'REF-DEADLINE-1',
    });
  });

  it('FR-010 static check: the privacy intake helper contains no numeric day, hour or month deadline constant', () => {
    const source = readFileSync(
      join(__dirname, 'privacy-rights-intake.helper.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/\b\d+\s*(days?|hours?|hrs?|months?|weeks?)\b/i);
  });

  it('planning limits are recorded as provisional values, not product defaults', () => {
    expect(RIGHTS_INTAKE_PLANNING_LIMITS).toEqual({
      perPrincipalPerHour: 5,
      perProxyAddressPerHour: 20,
      perLogicalDigestPerDay: 3,
    });
  });
});
