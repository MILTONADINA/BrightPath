import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import {
  attributeMatchOutcome,
  decideEmploymentTerms,
  exitFencingDue,
  hireEffects,
  payrollFamilyEnabled,
  projectEmployment,
} from './graph-employment-relationships-policy-helper';
import {
  EMPLOYMENT_OPERATIONS,
  STAFF_DATA_PARTITIONS,
} from './capabilities/employment-relationships.capabilities';
import {
  EmploymentAdmissionGuard,
  EMPLOYMENT_OPERATION_KEY,
} from '../staff/employment-relationships-capability.guard';

/**
 * PRODUCT-D5 acceptance and adverse-case proofs for feature 17. Every row is a
 * control prerequisite that stays disabled: the adverse case in each test is
 * that no release-profile admission exists, so every operation answers the
 * registered disabled response before any domain read.
 */
function disabledFor(operation: string): unknown {
  const handler = () => undefined;
  Reflect.defineMetadata(
    EMPLOYMENT_OPERATION_KEY,
    { operation, capability: 'hr.employment.read' },
    handler,
  );
  const ctx = {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
  try {
    const guard = new EmploymentAdmissionGuard(new Reflector());
    guard.restricted = () => true;
    guard.canActivate(ctx);
    return null;
  } catch (error) {
    return (error as { getResponse(): unknown }).getResponse();
  }
}

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe('EmploymentRelationships acceptance', () => {
  it('BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll', () => {
    expect(
      payrollFamilyEnabled({
        hrStaffRecordExists: true,
        subscriptionMentionsPayroll: true,
        payrollProfileRowApproved: true,
      }),
    ).toBe(false);
    for (const op of Object.values(EMPLOYMENT_OPERATIONS)) {
      expect(op).not.toMatch(/payroll/i);
      expect(disabledFor(op)).toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
  });

  it('BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles', () => {
    expect(hireEffects('admin')).toMatchObject({
      grantsCreated: [],
      sessionsCreated: [],
      proposedRole: 'admin',
    });
    const exit = {
      state: 'scheduled' as const,
      effective_at: new Date('2027-03-01T12:00:00Z'),
    };
    expect(exitFencingDue(exit, new Date('2027-03-01T11:59:59Z'))).toBe(false);
    expect(exitFencingDue(exit, new Date('2027-03-01T12:00:00Z'))).toBe(true);
    expect(disabledFor(EMPLOYMENT_OPERATIONS.EXIT_SCHEDULE)).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields', () => {
    const fixture: Record<string, unknown> = {
      id: 'e',
      organization_id: 'o',
      status: 'active',
      assignments: [],
      contact: {},
    };
    for (const p of STAFF_DATA_PARTITIONS) fixture[p] = { sensitive: true };
    const projected = projectEmployment(fixture, new Set(['contact']));
    for (const p of STAFF_DATA_PARTITIONS.filter((x) => x !== 'contact')) {
      expect(projected).not.toHaveProperty(p);
    }
    expect(projected).toHaveProperty('assignments');
    expect(disabledFor(EMPLOYMENT_OPERATIONS.PARTITION_READ)).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier', () => {
    const outcome = attributeMatchOutcome(['email', 'name', 'government_id']);
    expect(outcome).toMatchObject({
      possibleDuplicate: true,
      merges: [],
      accountsCreated: [],
      payeesCreated: [],
      bankDestinationsCreated: [],
    });
    expect(disabledFor(EMPLOYMENT_OPERATIONS.LINKAGE_RECORD)).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf', () => {
    const period = { from: d('2027-01-01'), to: null };
    expect(
      decideEmploymentTerms({
        leafInScope: false,
        proofPresent: true,
        period,
        activePeriods: [],
      }),
    ).toMatchObject({ ok: false });
    expect(
      decideEmploymentTerms({
        leafInScope: true,
        proofPresent: true,
        period,
        activePeriods: [period],
      }),
    ).toMatchObject({ ok: false, reason: 'OVERLAP' });
    expect(disabledFor(EMPLOYMENT_OPERATIONS.CREATE)).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(disabledFor(EMPLOYMENT_OPERATIONS.VERSION)).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });
});
