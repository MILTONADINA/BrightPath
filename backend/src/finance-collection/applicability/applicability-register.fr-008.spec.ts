import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { FINANCE_COLLECTION_PENDING_CELLS } from '../finance-collection-activation.register';
import {
  FINANCE_COLLECTION_APPLICABILITY,
  GLOBAL_ACCEPTANCE_CRITERIA,
  financeCollectionApplicabilityDecision,
  financeCollectionPendingCriteria,
  financeCollectionRowApplicable,
} from './finance-collection-applicability.register';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from './finance-collection-applicability.guard';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import { buildFinanceReleaseAdmission } from './finance-collection-release-admission.helper';

const cells = (...n: number[]) =>
  n.map((i) => `BP_GLOBAL_AC_${String(i).padStart(3, '0')}`);

/** FR-008 (BP-GLOBAL-AC-013): one explicit cell per row x criterion. */
describe('FR-008 finance-collection applicability register', () => {
  const rows = Object.keys(FINANCE_COLLECTION_APPLICABILITY);

  it('registers the same 16 rows as the FR-030 activation register', () => {
    expect(rows).toHaveLength(16);
    expect([...rows].sort()).toEqual(
      Object.keys(FINANCE_COLLECTION_PENDING_CELLS).sort(),
    );
  });

  it('carries exactly one APPLIES/PENDING value for each of 13 criteria', () => {
    expect(GLOBAL_ACCEPTANCE_CRITERIA).toHaveLength(13);
    for (const id of rows) {
      const entry = FINANCE_COLLECTION_APPLICABILITY[id];
      expect(Object.keys(entry.cells).sort()).toEqual(
        [...GLOBAL_ACCEPTANCE_CRITERIA].sort(),
      );
      for (const c of GLOBAL_ACCEPTANCE_CRITERIA) {
        expect(['APPLIES', 'PENDING']).toContain(entry.cells[c]);
      }
    }
  });

  it('transcribes the four spec table shapes exactly', () => {
    expect(financeCollectionPendingCriteria('BP-FEE-ITEM-001')).toEqual(
      cells(5),
    );
    expect(
      financeCollectionPendingCriteria('BP-PAYMENT-RECONCILE-001'),
    ).toEqual(cells(5, 8, 9));
    expect(financeCollectionPendingCriteria('BP-PAYMENT-SETTLE-001')).toEqual(
      cells(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12),
    );
    const control =
      FINANCE_COLLECTION_APPLICABILITY['BP-PAYMENT-ACCESSIBLE-UX-001'];
    expect(control.recordKind).toBe('CONTROL_PREREQUISITE');
    expect(control.profile).toBe('FULL_SCOPE_PROPOSAL_UNAPPROVED');
    expect(control.cells.BP_GLOBAL_AC_013).toBe('APPLIES');
    expect(
      FINANCE_COLLECTION_APPLICABILITY['BP-PAYMENT-CALLBACK-001'].profile,
    ).toBe('PILOT_TEMPLATE_UNAPPROVED');
  });

  it('agrees with the FR-030 PENDING register for every row', () => {
    expect(Array.from(rows).length).toBeGreaterThan(0);
    for (const id of rows) {
      expect([...financeCollectionPendingCriteria(id)].sort()).toEqual(
        [...FINANCE_COLLECTION_PENDING_CELLS[id]].sort(),
      );
    }
  });

  it('refuses activation of every row while a PENDING cell remains', () => {
    expect(Array.from(rows).length).toBeGreaterThan(0);
    for (const id of rows) {
      const decision = financeCollectionApplicabilityDecision(id);
      expect(decision.activatable).toBe(false);
      expect(decision.refusal).toBe('PENDING_CELL');
      expect(financeCollectionRowApplicable(id)).toBe(false);
    }
  });

  it('fails closed for an unknown or empty row id', () => {
    expect(financeCollectionApplicabilityDecision('BP-NOT-A-ROW').refusal).toBe(
      'UNKNOWN_ROW',
    );
    expect(financeCollectionRowApplicable('')).toBe(false);
  });

  it('is frozen so a runtime write cannot flip a cell', () => {
    const entry = FINANCE_COLLECTION_APPLICABILITY['BP-FEE-ITEM-001'];
    expect(Object.isFrozen(FINANCE_COLLECTION_APPLICABILITY)).toBe(true);
    expect(Object.isFrozen(entry.cells)).toBe(true);
  });
});

describe('FR-008 FinanceCollectionApplicabilityGuard', () => {
  const contextFor = (requirementId: string | undefined): ExecutionContext => {
    const handler = () => undefined;
    if (requirementId) {
      FinanceCollectionRequirement(requirementId)(handler);
    }
    return {
      getHandler: () => handler,
      getClass: () => class Undecorated {},
    } as unknown as ExecutionContext;
  };

  const guard = new FinanceCollectionApplicabilityGuard(new Reflector());
  const withStaging = (requested: string[], cells: Record<string, unknown>) =>
    new FinanceCollectionApplicabilityGuard(new Reflector(), {
      ...EMPTY_RELEASE_ADMISSION,
      finance: buildFinanceReleaseAdmission(requested, cells),
    });

  const refusalOf = (requirementId: string): DomainException => {
    try {
      guard.canActivate(contextFor(requirementId));
    } catch (error) {
      return error as DomainException;
    }
    throw new Error('guard admitted a PENDING row');
  };

  it('O-53-4 / DC-5 refuses a row with a PENDING cell with 404 RELEASE.OPERATION.DISABLED', () => {
    const error = refusalOf('BP-PAYMENT-RECONCILE-001');
    expect(error).toBeInstanceOf(DomainException);
    expect(error.getStatus()).toBe(404);
    expect(error.getResponse()).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });

  it('refuses a handler that declares no requirement row', () => {
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      DomainException,
    );
  });

  it('E9 / INV-AUTHZ-045 admits a list-A row only when a signed staging manifest covers every PENDING cell', () => {
    const staging = withStaging(['BP-FEE-ITEM-001'], {
      'BP-FEE-ITEM-001': { '005': 'APPLIES' },
    });
    expect(staging.canActivate(contextFor('BP-FEE-ITEM-001'))).toBe(true);
    // The production default (no signed profile) still refuses the same row.
    expect(() => guard.canActivate(contextFor('BP-FEE-ITEM-001'))).toThrow(
      DomainException,
    );
  });

  it('E9 a signed admission that leaves the PENDING cell pending still refuses', () => {
    const staging = withStaging(['BP-FEE-ITEM-001'], {});
    expect(() => staging.canActivate(contextFor('BP-FEE-ITEM-001'))).toThrow(
      DomainException,
    );
  });
});
