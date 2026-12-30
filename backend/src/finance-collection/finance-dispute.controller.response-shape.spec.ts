import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../assets/asset-response-shape.spec-helper';
import { FinanceDisputeController } from './finance-dispute.controller';
import { FinanceDisputeService } from './finance-dispute.service';

/** INV-CONTRACT-023: the dispute list publishes the page `listDisputes` returns. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

describe('INV-CONTRACT-023 dispute list response matches its published DTO', () => {
  it.each([
    ['a further page', 1],
    ['the last page', 5],
  ])('list (%s), with and without a response deadline', async (_l, limit) => {
    const prisma = fakePrisma();
    prisma.finance_payment_disputes.findMany.mockResolvedValue([
      modelRow('finance_payment_disputes', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        id: uuid(10),
        status: 'open',
      }),
      modelRow(
        'finance_payment_disputes',
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          id: uuid(11),
          status: 'open',
        },
        { fillNullable: true },
      ),
    ]);
    const svc = new FinanceDisputeService(prisma as never);
    const page = await svc.list(TENANT, scope, { limit });
    expect(page.complete).toBe(limit > 1);
    expect(
      routeResponseMismatches(FinanceDisputeController, 'list', page),
    ).toEqual([]);
  });
});
