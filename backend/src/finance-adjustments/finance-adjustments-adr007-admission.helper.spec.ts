import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { RELEASE_AUTHORITY_ADMISSION } from '../release-authority/release-authority-gate.helper';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  FINANCE_ADJUSTMENTS_OPERATION_KEY,
  FinanceAdjustmentsAdmissionGuard,
  type FinanceAdjustmentsRequest,
} from './finance-adjustments-admission.guard';
import { adr007AdmittedFinanceOperation } from './finance-adjustments-adr007-admission.helper';
import * as catalogue from './finance-adjustments.catalogue';

jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: jest.fn(),
  grantSchools: jest.fn((g: Array<{ school: string }>) =>
    g.map((x) => x.school),
  ),
}));

const VIEW_ROUTE = '/api/v1/finance/ledger-reports/:kind';
const VIEW_ID = `backend:GET ${VIEW_ROUTE}`;
const AC_005 = 4;

function decision(operation_id: string) {
  return {
    target_key: 't',
    manifest_digest: null,
    generation: 1n,
    operation_id,
    stream_bound: null,
  };
}

function viewRequest(operationId?: string): FinanceAdjustmentsRequest {
  return {
    method: 'GET',
    route: { path: VIEW_ROUTE },
    user: { sub: 'actor-1', tenant_id: 'tenant-1' },
    ...(operationId
      ? { [RELEASE_AUTHORITY_ADMISSION]: decision(operationId) }
      : {}),
  };
}

/** A staging set that WOULD admit the row and clear its PENDING cell. */
const STAGING: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  finance: {
    admitted: new Set(['BP-FIN-VIEW-001']),
    cellOverrides: { 'BP-FIN-VIEW-001': { BP_GLOBAL_AC_005: 'APPLIES' } },
  },
};

function view() {
  return 'view';
}
Reflect.defineMetadata(
  FINANCE_ADJUSTMENTS_OPERATION_KEY,
  'finance.report.view',
  view,
);

const ctxOf = (req: FinanceAdjustmentsRequest) =>
  ({
    getHandler: () => view,
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return ((e as DomainException).getResponse() as { code: string }).code;
  }
  return 'no-throw';
};

describe('adr007AdmittedFinanceOperation (restricted-runtime admission term)', () => {
  it('admits the row only when the ADR-007 decision names this operation binding', () => {
    expect(
      adr007AdmittedFinanceOperation('finance.report.view', viewRequest()),
    ).toBeUndefined();
    expect(
      adr007AdmittedFinanceOperation(
        'finance.report.view',
        viewRequest('backend:GET /api/v1/finance/exports/:id'),
      ),
    ).toBeUndefined();
    expect(
      adr007AdmittedFinanceOperation(undefined, viewRequest(VIEW_ID)),
    ).toBeUndefined();
    expect(
      adr007AdmittedFinanceOperation('no.such.op', viewRequest(VIEW_ID)),
    ).toBeUndefined();
    // A decision for this route does not admit a differently bound operation.
    expect(
      adr007AdmittedFinanceOperation(
        'finance.export.retrieve',
        viewRequest(VIEW_ID),
      ),
    ).toBeUndefined();
    expect(
      adr007AdmittedFinanceOperation('finance.report.view', { method: 'GET' }),
    ).toBeUndefined();
    const admitted = adr007AdmittedFinanceOperation(
      'finance.report.view',
      viewRequest(VIEW_ID),
    );
    expect(admitted).toMatchObject({
      id: 'finance.report.view',
      row: 'BP-FIN-VIEW-001',
      release: 'ENABLED',
    });
    // Register cells with no signed override: BP_GLOBAL_AC_005 stays PENDING (FR-008).
    expect(admitted?.globalAc[AC_005]).toBe('PENDING');
  });
});

describe('FinanceAdjustmentsAdmissionGuard in a release-restricted runtime', () => {
  const saved = { ...process.env };
  const grants = schoolCapabilityGrants as jest.Mock;
  const guard = new FinanceAdjustmentsAdmissionGuard(
    new Reflector(),
    {} as never,
    STAGING,
  );
  const quiet = (g: FinanceAdjustmentsAdmissionGuard) =>
    jest
      .spyOn((g as never as { logger: { warn: () => void } }).logger, 'warn')
      .mockImplementation(() => undefined);

  beforeEach(() => {
    quiet(guard);
    process.env.NODE_ENV = 'production';
    grants.mockResolvedValue([{ school: 'leaf-1' }]);
  });
  afterEach(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  it('the staging admission set is not the authority: no ADR-007 decision answers 404', async () => {
    expect(await code(guard.canActivate(ctxOf(viewRequest())))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });

  it('with the ADR-007 decision the PENDING register cell still denies (deny-only precondition)', async () => {
    const admitted = jest.spyOn(
      catalogue,
      'isFinanceAdjustmentsOperationAdmitted',
    );
    expect(await code(guard.canActivate(ctxOf(viewRequest(VIEW_ID))))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(admitted).toHaveBeenCalledWith(
      expect.objectContaining({
        release: 'ENABLED',
        globalAc: expect.arrayContaining(['PENDING']),
      }),
      true,
    );
    expect(admitted).toHaveReturnedWith(false);
  });

  it('once every deny-only check passes, the ADR-007 decision is the grant and the principal is derived', async () => {
    jest
      .spyOn(catalogue, 'isFinanceAdjustmentsOperationAdmitted')
      .mockReturnValueOnce(true);
    const req = viewRequest(VIEW_ID);
    await expect(guard.canActivate(ctxOf(req))).resolves.toBe(true);
    expect(req.financeAdjustmentsPrincipal).toEqual({
      tenantId: 'tenant-1',
      organizationId: 'leaf-1',
      actorId: 'actor-1',
      operationId: 'finance.report.view',
    });
  });

  it('outside a restricted runtime the staging set still decides (unchanged)', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    const staged = new FinanceAdjustmentsAdmissionGuard(
      new Reflector(),
      {} as never,
      STAGING,
    );
    quiet(staged);
    const req = viewRequest();
    await expect(staged.canActivate(ctxOf(req))).resolves.toBe(true);
    expect(req.financeAdjustmentsPrincipal?.operationId).toBe(
      'finance.report.view',
    );
  });
});
