import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  FinanceAdjustmentsAdmissionGuard,
  FinanceAdjustmentsOperation,
} from '../finance-adjustments-admission.guard';
import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  financeAdjustmentsOperations,
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from '../finance-adjustments.catalogue';
import {
  financeAdjustmentsProfileAdmission,
  type FinanceAdjustmentsProfileAdmission,
} from '../finance-adjustments-profile-admission';
import { GLOBAL_CRITERIA } from '../../identity/identity-requirement-gate';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../../release-authority/staging-boot-policy.loader';
import { buildFinanceReleaseAdmission } from '../../finance-collection/applicability/finance-collection-release-admission.helper';
import { prismaMock } from './row-fixtures';

jest.mock('../../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: jest.fn(),
  grantSchools: (grants: Array<{ school: string }>) =>
    grants.map((grant) => grant.school),
}));
jest.mock('../finance-legacy-writers.inventory', () => ({
  legacyFinanceWritersDisposed: jest.fn(() => true),
}));

const { schoolCapabilityGrants } = jest.requireMock(
  '../../auth/role-grants/school-capability-grants.helper',
) as { schoolCapabilityGrants: jest.Mock };

/** What a staging manifest signs for an exercised row: every criterion APPLIES. */
const SIGNED_APPLIES_ALL: Readonly<Record<string, 'APPLIES'>> = Object.freeze(
  Object.fromEntries(
    GLOBAL_CRITERIA.map((criterion) => [criterion, 'APPLIES']),
  ),
);

/**
 * The startup admission set exactly as the staging loader resolves it: the
 * closed list-A register-backed finance allow-list filters the requested ids,
 * so a request for a row outside that set admits nothing.
 */
function loaderAdmission(
  admitted: string[] = [],
  cells: Record<string, Record<string, 'APPLIES' | 'PENDING'>> = {},
): ReleaseAdmissionSet {
  return {
    ...EMPTY_RELEASE_ADMISSION,
    finance: buildFinanceReleaseAdmission(admitted, cells),
  };
}

/** The same set projected into this feature's criterion vocabulary. */
function stagingProfile(
  admitted: string[] = [],
  cells: Record<string, Record<string, 'APPLIES' | 'PENDING'>> = {},
): FinanceAdjustmentsProfileAdmission {
  return financeAdjustmentsProfileAdmission(
    loaderAdmission(admitted, cells).finance,
  );
}

/** A real Nest execution context whose handler carries the catalogue metadata. */
function contextOf(): ExecutionContextHost {
  const handler = (): undefined => undefined;
  FinanceAdjustmentsOperation('finance.report.view')(handler);
  return new ExecutionContextHost(
    [{ user: { sub: 'u', tenant_id: 'tenant' } }],
    class TestController {},
    handler,
  );
}

function guardFor(release: ReleaseAdmissionSet) {
  return new FinanceAdjustmentsAdmissionGuard(
    new Reflector(),
    prismaMock() as never,
    release,
  );
}

/**
 * FR-005 / ADR-007 section 2a: feature-18 `release` is resolved from the one
 * signed-profile admission set the identity release gates consume, never from a
 * compile-time literal. The route is admitted only while that profile admits
 * the row and the register row has no PENDING cell left; deleting the profile
 * entry puts the route back behind 404 RELEASE.OPERATION.DISABLED.
 */
describe('FR-005 finance-adjustments release driven by the signed profile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    schoolCapabilityGrants.mockResolvedValue([{ school: 'leaf-1' }]);
  });

  it('ships every operation DISABLED with no signed profile (INV-AUTHZ-045)', () => {
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.every((op) => op.release === 'DISABLED'),
    ).toBe(true);
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(isFinanceAdjustmentsOperationAdmitted(op, true)).toBe(false);
    }
  });

  it('refuses the route with 404 while no profile entry exists', async () => {
    const guard = guardFor(loaderAdmission());
    await expect(guard.canActivate(contextOf())).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    expect(schoolCapabilityGrants).not.toHaveBeenCalled();
  });

  it('flips release to ENABLED only for the rows the profile admits', () => {
    const [admitted] = financeAdjustmentsOperations(
      stagingProfile(['BP-FIN-VIEW-001'], {
        'BP-FIN-VIEW-001': { ...SIGNED_APPLIES_ALL },
      }),
    ).filter((op) => op.id === 'finance.report.view');
    expect(admitted).toMatchObject({
      row: 'BP-FIN-VIEW-001',
      release: 'ENABLED',
    });
    expect(admitted.globalAc.every((cell) => cell === 'APPLIES')).toBe(true);
    expect(isFinanceAdjustmentsOperationAdmitted(admitted, true)).toBe(true);

    const others = financeAdjustmentsOperations(
      stagingProfile(['BP-FIN-VIEW-001']),
    ).filter((op) => op.row !== 'BP-FIN-VIEW-001');
    expect(others.every((op) => op.release === 'DISABLED')).toBe(true);
  });

  it('admits only list-A register-backed rows, not any id the manifest names', () => {
    // BP-FIN-EXPORT-001 is a feature-18 row of the same catalogue, but it is
    // list B (OWNER-EXPORT-001) and has no register row, so the closed
    // allow-list drops it even when the signed manifest requests it.
    const projected = stagingProfile(['BP-FIN-EXPORT-001'], {
      'BP-FIN-EXPORT-001': { ...SIGNED_APPLIES_ALL },
    });
    expect(projected.admitted.has('BP-FIN-EXPORT-001')).toBe(false);
    expect(projected.cellOverrides).toEqual({});
    expect(
      financeAdjustmentsOperations(projected).every(
        (op) => op.release === 'DISABLED',
      ),
    ).toBe(true);
  });

  it('still refuses an admitted row whose PENDING cell has no signed override (INV-AUTHZ-045)', async () => {
    const guard = guardFor(loaderAdmission(['BP-FIN-VIEW-001']));
    await expect(guard.canActivate(contextOf())).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    expect(schoolCapabilityGrants).not.toHaveBeenCalled();
  });

  it('admits the route once the signed profile signs the row and its cells', async () => {
    const guard = guardFor(
      loaderAdmission(['BP-FIN-VIEW-001'], {
        'BP-FIN-VIEW-001': { ...SIGNED_APPLIES_ALL },
      }),
    );
    await expect(guard.canActivate(contextOf())).resolves.toBe(true);
  });

  it('puts the route back behind 404 when the profile entry is removed', async () => {
    const signed = {
      'BP-FIN-VIEW-001': { ...SIGNED_APPLIES_ALL },
    };
    const withEntry = guardFor(loaderAdmission(['BP-FIN-VIEW-001'], signed));
    await expect(withEntry.canActivate(contextOf())).resolves.toBe(true);

    // Same signed cells, no admitted row: only the profile entry differs.
    const withoutEntry = guardFor(loaderAdmission([], signed));
    await expect(withoutEntry.canActivate(contextOf())).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    expect(
      findFinanceAdjustmentsOperation(
        'finance.report.view',
        stagingProfile([], signed),
      )?.release,
    ).toBe('DISABLED');
    expect(schoolCapabilityGrants).toHaveBeenCalledTimes(1);
  });

  it('drops a cell override for a row the manifest does not admit', () => {
    const projected = stagingProfile([], {
      'BP-FIN-VIEW-001': { '005': 'APPLIES' },
    });
    expect(projected.cellOverrides).toEqual({});
    expect(projected.admitted.has('BP-FIN-VIEW-001')).toBe(false);
  });
});
