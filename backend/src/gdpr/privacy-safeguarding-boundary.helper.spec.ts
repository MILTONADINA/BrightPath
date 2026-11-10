import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  PROHIBITED_DERIVED_OUTPUTS,
  SAFEGUARDING_CAPABILITY,
  SAFEGUARDING_DENIAL_EVENT,
  SAFEGUARDING_DOMAINS,
  assertNoDerivedSafeguardingLabel,
  decideCombinedRead,
  decideDomainRead,
  enforceSafeguardingDecision,
} from './privacy-safeguarding-boundary.helper';

// US-24.5 / FR-016 / BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 / BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001.
describe('US-24.5 / FR-016: safeguarding domain boundary', () => {
  const OP = 'safeguarding.read';

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: each domain needs its own capability and no other domain grants it', () => {
    for (const domain of SAFEGUARDING_DOMAINS) {
      expect(
        decideDomainRead([SAFEGUARDING_CAPABILITY[domain]], domain, OP),
      ).toEqual({ allowed: true });
      for (const other of SAFEGUARDING_DOMAINS) {
        if (other === domain) continue;
        const decision = decideDomainRead(
          [SAFEGUARDING_CAPABILITY[other]],
          domain,
          OP,
        );
        expect(decision.allowed).toBe(false);
      }
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: holding every capability except the requested one is still denied', () => {
    const all = SAFEGUARDING_DOMAINS.filter((d) => d !== 'HEALTH').map(
      (d) => SAFEGUARDING_CAPABILITY[d],
    );
    expect(decideDomainRead(all, 'HEALTH', OP).allowed).toBe(false);
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: a read naming two domains is refused before any data is read', () => {
    const decision = decideCombinedRead(
      ['TRANSPORT_LOCATION', 'COUNSELLING'],
      OP,
    );
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.audit.reason_class).toBe('CROSS_DOMAIN_REQUEST');
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: a single-domain read is not treated as combined', () => {
    expect(decideCombinedRead(['CONDUCT', 'CONDUCT'], OP)).toEqual({
      allowed: true,
    });
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: a denial writes an identifier-free audit fact', () => {
    const decision = decideDomainRead([], 'CONDUCT', OP);
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.audit).toEqual({
        event: SAFEGUARDING_DENIAL_EVENT,
        operation_id: OP,
        outcome: 'DENIED',
        reason_class: 'MISSING_DOMAIN_CAPABILITY',
      });
      expect(Object.keys(decision.audit).sort()).toEqual([
        'event',
        'operation_id',
        'outcome',
        'reason_class',
      ]);
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: a denied decision raises a 403 whose message names no domain or record', () => {
    const decision = decideDomainRead([], 'COUNSELLING', OP);
    expect(() => enforceSafeguardingDecision(decision)).toThrow(
      ForbiddenException,
    );
    try {
      enforceSafeguardingDecision(decision);
    } catch (error) {
      expect((error as ForbiddenException).message).not.toMatch(
        /counsell|learner|safeguard/i,
      );
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: no dangerousness label, truancy inference or automatic report is an allowed output', () => {
    for (const kind of PROHIBITED_DERIVED_OUTPUTS) {
      expect(() => assertNoDerivedSafeguardingLabel(kind)).toThrow(
        BadRequestException,
      );
    }
    expect(() =>
      assertNoDerivedSafeguardingLabel('ATTENDANCE_SUMMARY'),
    ).not.toThrow();
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001: no capability string names more than one domain', () => {
    for (const capability of Object.values(SAFEGUARDING_CAPABILITY)) {
      const named = SAFEGUARDING_DOMAINS.filter((d) =>
        capability.includes(d.toLowerCase()),
      );
      expect(named.length).toBe(1);
    }
  });
});
