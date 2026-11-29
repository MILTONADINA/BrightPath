import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from './finance-adjustments.catalogue';

jest.mock('./finance-adjustments.catalogue', () => ({
  findFinanceAdjustmentsOperation: jest.fn(),
  isFinanceAdjustmentsOperationAdmitted: jest.fn(),
}));
jest.mock('./finance-legacy-writers.inventory', () => ({
  legacyFinanceWritersDisposed: jest.fn(() => true),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: jest.fn(),
  grantSchools: jest.fn((g: Array<{ school: string }>) =>
    g.map((x) => x.school),
  ),
}));
jest.mock('../auth/role-grants/role-grant-module-adapters', () => ({
  FINANCE_ADJUSTMENTS_LIST_A: { 'op.write': ['cap.a'] },
}));

// INV-TENANCY-002 / ADR-006 (triage row 91a): feature 18 takes its one school
// from the grant store; no request field can name another. This proves both
// halves: the guard's principal ignores a named sibling, and no feature-18
// request DTO declares a school field a handler could honour.
const LEAF = '11111111-1111-4111-8111-111111111111';
const SIBLING = '22222222-2222-4222-8222-222222222222';

describe('feature 18 school comes from the grant, never the request (row 91a)', () => {
  it('derives the leaf from grants and ignores a sibling named in query, body and headers', async () => {
    (findFinanceAdjustmentsOperation as jest.Mock).mockImplementation(
      (id: string) => ({ id }),
    );
    (isFinanceAdjustmentsOperationAdmitted as jest.Mock).mockReturnValue(true);
    (schoolCapabilityGrants as jest.Mock).mockResolvedValue([{ school: LEAF }]);
    const guard = new FinanceAdjustmentsAdmissionGuard(
      { get: () => 'op.write' } as unknown as Reflector,
      {} as never,
    );
    const req: Record<string, unknown> = {
      user: { sub: 'u1', tenant_id: 't1' },
      query: { organization_id: SIBLING },
      body: { organization_id: SIBLING, school_id: SIBLING },
      headers: { 'x-organization-id': SIBLING },
    };
    const ctx = {
      getHandler: () => 'h',
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.financeAdjustmentsPrincipal).toMatchObject({
      tenantId: 't1',
      organizationId: LEAF,
    });
    expect(JSON.stringify(req.financeAdjustmentsPrincipal)).not.toContain(
      SIBLING,
    );
  });

  it('no feature-18 request DTO declares a school or organization field', () => {
    const dir = join(__dirname, 'dto');
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.dto.ts'))
      .filter((f) =>
        /\b(organization_id|organizationId|school_id|schoolId|orgId)\b/.test(
          readFileSync(join(dir, f), 'utf8'),
        ),
      );
    expect(offenders).toEqual([]);
  });
});
