import { ForbiddenException } from '@nestjs/common';
import type { PayrollGrantSource } from './payroll-capability.guard';
import { PAYROLL_APPROVER_FAMILY } from './payroll-run-authority';

/** Stored grants and nominations of a test school; a run request adds nothing. */
export function storedPayrollAuthority() {
  const held = new Set<string>();
  const named = new Set<string>();
  const key = (...parts: string[]) => parts.join('|').toLowerCase();
  const refuseUnless = (school: string, family: string, person: string) => {
    if (family === PAYROLL_APPROVER_FAMILY && named.has(key(school, person)))
      return Promise.resolve();
    throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
  };
  const grants: PayrollGrantSource = {
    schoolsHolding: ({ principalId, capability }) =>
      Promise.resolve(
        [...held]
          .map((entry) => entry.split('|'))
          .filter(
            ([, person, one]) =>
              person === principalId.toLowerCase() && one === capability,
          )
          .map(([school]) => school),
      ),
    capabilitiesAt: ({ principalId, organizationId }) =>
      Promise.resolve(
        [...held]
          .map((entry) => entry.split('|'))
          .filter(
            ([school, person]) =>
              school === organizationId.toLowerCase() &&
              person === principalId.toLowerCase(),
          )
          .map(([, , one]) => one),
      ),
  };
  return {
    grants,
    approvers: {
      requireNamedApprover: refuseUnless,
      requireNamedApproverInTransaction: (
        _tx: unknown,
        _tenantId: string,
        school: string,
        family: string,
        person: string,
      ) => refuseUnless(school, family, person),
    },
    grant(school: string, person: string, ...capabilities: string[]) {
      for (const one of capabilities) held.add(key(school, person, one));
    },
    name(school: string, person: string) {
      named.add(key(school, person));
    },
  };
}
