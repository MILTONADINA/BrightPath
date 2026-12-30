import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../assets/asset-response-shape.spec-helper';
import { FinanceWaiverController } from './finance-waiver.controller';
import { FinanceWaiverService } from './finance-waiver.service';

/** INV-CONTRACT-023: the waiver list publishes the page `listWaivers` returns. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

describe('INV-CONTRACT-023 waiver list response matches its published DTO', () => {
  it.each([
    ['a further page', 1],
    ['the last page', 5],
  ])('list (%s)', async (_l, limit) => {
    const prisma = fakePrisma();
    prisma.finance_waivers.findMany.mockResolvedValue([
      modelRow('finance_waivers', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        id: uuid(10),
        status: 'requested',
      }),
      modelRow(
        'finance_waivers',
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          id: uuid(11),
          status: 'requested',
        },
        { fillNullable: true },
      ),
    ]);
    const svc = new FinanceWaiverService(prisma as never);
    const page = await svc.list(TENANT, scope, { limit });
    expect(page.complete).toBe(limit > 1);
    expect(
      routeResponseMismatches(FinanceWaiverController, 'list', page),
    ).toEqual([]);
  });
});
