/**
 * E9 (ADR-007 section 2a, INV-AUTHZ-045): a locally signed staging boot policy
 * may admit the feature-19 list-A rows, and only those, as cell overrides. The
 * production default (empty admission) is the unchanged frozen-register
 * decision: every feature-19 row still answers 404 RELEASE.OPERATION.DISABLED
 * while BP_GLOBAL_AC_005 (or 001..012) remains PENDING (owner decisions O5/O6).
 */
import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import * as loader from '../../release-authority/staging-boot-policy.loader';
import {
  RELEASE_ADMISSION_SET,
  ReleaseAdmissionSetModule,
} from '../../release-authority/release-admission-set.provider';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from './finance-collection-applicability.guard';
import { FINANCE_COLLECTION_APPLICABILITY } from './finance-collection-applicability.register';
import {
  EMPTY_FINANCE_RELEASE_ADMISSION,
  FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS,
  buildFinanceReleaseAdmission,
  financeCollectionReleaseDecision,
  isFinanceReleaseRowSigned,
} from './finance-collection-release-admission.helper';

const contextFor = (requirementId: string): ExecutionContext => {
  const handler = () => undefined;
  FinanceCollectionRequirement(requirementId)(handler);
  return {
    getHandler: () => handler,
    getClass: () => class Undecorated {},
  } as unknown as ExecutionContext;
};

describe('E9 staging admission of feature-19 rows', () => {
  it('E9 the allow-list is the derived FIRST_SCHOOL_PORTAL_V1 list-A intersection', () => {
    expect([...FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS]).toEqual([
      'BP-FEE-ITEM-001',
      'BP-INVOICE-ISSUE-001',
      'BP-PAYMENT-ALLOCATE-001',
    ]);
    for (const id of FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS) {
      expect(LIST_A_OPERATION_IDS).toContain(id);
      expect(Object.keys(FINANCE_COLLECTION_APPLICABILITY)).toContain(id);
    }
    // A feature-19 row the owner has NOT placed in list A is never admissible.
    expect(FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS).not.toContain(
      'BP-PAYMENT-REVERSAL-001',
    );
    // A list-A row with no feature-19 register row is never admissible here.
    expect(FINANCE_COLLECTION_RELEASE_REQUIREMENT_IDS).not.toContain(
      'BP-FIN-VIEW-001',
    );
  });

  it('E9 a signed manifest admits only the allow-listed rows it names', () => {
    const admission = buildFinanceReleaseAdmission(
      ['BP-FEE-ITEM-001', 'BP-PAYMENT-REVERSAL-001', 'BP-NOT-A-ROW-001'],
      { 'BP-FEE-ITEM-001': { '005': 'APPLIES' } },
    );
    expect([...admission.admitted]).toEqual(['BP-FEE-ITEM-001']);
    expect(isFinanceReleaseRowSigned('BP-FEE-ITEM-001', admission)).toBe(true);
    expect(
      isFinanceReleaseRowSigned('BP-PAYMENT-REVERSAL-001', admission),
    ).toBe(false);
  });

  it('E9 signed APPLIES cells satisfy a list-A row; the production default does not', () => {
    const admission = buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {
      'BP-FEE-ITEM-001': { '005': 'APPLIES' },
    });
    expect(
      financeCollectionReleaseDecision('BP-FEE-ITEM-001', admission),
    ).toEqual({ activatable: true, refusal: null, pendingCells: [] });
    expect(financeCollectionReleaseDecision('BP-FEE-ITEM-001')).toEqual({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
    expect(EMPTY_FINANCE_RELEASE_ADMISSION.admitted.size).toBe(0);
  });

  it('E9 a signed PENDING cell still refuses the row', () => {
    const admission = buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {
      'BP-FEE-ITEM-001': { '005': 'PENDING' },
    });
    expect(
      financeCollectionReleaseDecision('BP-FEE-ITEM-001', admission).refusal,
    ).toBe('PENDING_CELL');
  });

  it('E9 an admitted row with no signed cell leaves the frozen PENDING cell refusing', () => {
    const admission = buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {});
    expect(
      financeCollectionReleaseDecision('BP-FEE-ITEM-001', admission),
    ).toMatchObject({ activatable: false, refusal: 'PENDING_CELL' });
  });

  it('E9 an override for a row the manifest does not admit is ignored', () => {
    const admission = buildFinanceReleaseAdmission([], {
      'BP-FEE-ITEM-001': { '005': 'APPLIES' },
    });
    expect(admission.cellOverrides).toEqual({});
    expect(
      financeCollectionReleaseDecision('BP-FEE-ITEM-001', admission).refusal,
    ).toBe('PENDING_CELL');
  });

  it('E9 a full-scope row needs every one of its PENDING cells overridden', () => {
    const admission = buildFinanceReleaseAdmission(
      ['BP-FEE-POLICY-DRAFT-001'],
      { 'BP-FEE-POLICY-DRAFT-001': { '005': 'APPLIES' } },
    );
    // BP-FEE-POLICY-DRAFT-001 is not list A, so even a full override set is
    // dropped; the frozen 12 PENDING cells keep refusing the row.
    expect(admission.admitted.size).toBe(0);
    expect(
      financeCollectionReleaseDecision('BP-FEE-POLICY-DRAFT-001', admission),
    ).toMatchObject({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: expect.arrayContaining(['BP_GLOBAL_AC_001']),
    });
  });

  it('E9 unknown rows and malformed signed cells fail closed', () => {
    expect(
      financeCollectionReleaseDecision(
        'BP-NOT-A-ROW-001',
        buildFinanceReleaseAdmission(['BP-NOT-A-ROW-001'], {}),
      ).refusal,
    ).toBe('UNKNOWN_ROW');
    expect(() =>
      buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {
        'BP-FEE-ITEM-001': { '999': 'APPLIES' },
      }),
    ).toThrow();
    expect(() =>
      buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {
        'BP-FEE-ITEM-001': { '005': 'UNKNOWN' },
      }),
    ).toThrow();
  });

  it('INV-AUTHZ-045 the startup provider injects the signed admission into the real finance guard', async () => {
    const snapshot: loader.ReleaseAdmissionSet = {
      ...loader.EMPTY_RELEASE_ADMISSION,
      finance: buildFinanceReleaseAdmission(['BP-FEE-ITEM-001'], {
        'BP-FEE-ITEM-001': { '005': 'APPLIES' },
      }),
    };
    const resolve = jest
      .spyOn(loader, 'resolveStagingReleaseAdmission')
      .mockReturnValue(snapshot);
    const module = await Test.createTestingModule({
      imports: [ReleaseAdmissionSetModule],
      providers: [FinanceCollectionApplicabilityGuard],
    }).compile();
    try {
      const guard = module.get(FinanceCollectionApplicabilityGuard);
      expect(module.get(RELEASE_ADMISSION_SET)).toBe(snapshot);
      expect(guard.canActivate(contextFor('BP-FEE-ITEM-001'))).toBe(true);
      // A second guard instance in the same module gets the same snapshot.
      expect(resolve).toHaveBeenCalledTimes(1);
    } finally {
      await module.close();
      resolve.mockRestore();
    }
  });
});
