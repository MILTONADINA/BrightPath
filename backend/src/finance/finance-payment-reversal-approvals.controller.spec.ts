import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { FinancePaymentReversalApprovalsController } from './finance-payment-reversal-approvals.controller';
import { PendingPaymentReversalsQueryDto } from './dto/pending-payment-reversals-query.dto';
import { PaymentReversalService } from './payment-reversal.service';

const TENANT = 'tenant-1';
const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };

function request(tenantId: string | null = TENANT): RoleScopedRequest {
  return {
    user: { tenant_id: tenantId ?? undefined, sub: 'user-1' },
    organizationScope: SCOPE,
  };
}

function queryDto(input: Record<string, unknown>) {
  const dto = plainToInstance(PendingPaymentReversalsQueryDto, input);
  return validateSync(dto);
}

describe('FinancePaymentReversalApprovalsController (approver queue)', () => {
  // The service is real; only its list method is replaced, so no cast is needed.
  const reversals = new PaymentReversalService({} as PrismaService);
  const listPending = jest.spyOn(reversals, 'listPending').mockResolvedValue({
    items: [],
    total: 0,
    limit: 25,
    offset: 0,
  });
  const controller = new FinancePaymentReversalApprovalsController(reversals);

  beforeEach(() => {
    listPending.mockClear();
  });

  it('is limited to the decision roles (bursar and principal), not preparers', () => {
    const roles: string[] = Reflect.getMetadata(
      ROLES_KEY,
      FinancePaymentReversalApprovalsController.prototype.listPending,
    );
    expect(roles).toEqual([UserRole.BURSAR, UserRole.PRINCIPAL]);
    expect(roles).not.toContain(UserRole.FINANCE);
  });

  it('forwards the tenant, approver, bounded query and school scope', async () => {
    await controller.listPending(request(), { limit: 10, offset: 20 });
    expect(listPending).toHaveBeenCalledWith(
      TENANT,
      'user-1',
      { limit: 10, offset: 20 },
      SCOPE,
    );
  });

  it('refuses a request without a tenant before any query runs', async () => {
    await expect(
      controller.listPending(request(null), { limit: 10, offset: 0 }),
    ).rejects.toThrow('Tenant context required');
    expect(listPending).not.toHaveBeenCalled();
  });
});

describe('PendingPaymentReversalsQueryDto', () => {
  it('accepts a page of up to 100 rows from offset 0', () => {
    expect(queryDto({ limit: '100', offset: '0' })).toHaveLength(0);
    expect(queryDto({})).toHaveLength(0);
  });

  it('refuses more than 100 rows per page', () => {
    expect(queryDto({ limit: '101' })).not.toHaveLength(0);
  });

  it('refuses a zero page size and a negative offset', () => {
    expect(queryDto({ limit: '0' })).not.toHaveLength(0);
    expect(queryDto({ offset: '-1' })).not.toHaveLength(0);
  });
});
