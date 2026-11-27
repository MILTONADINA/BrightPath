import type { Prisma } from '@prisma/client';
import type { BoardingExeatService } from './boarding-exeat.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

/** Mess-bill delegates of BoardingService, split out for the service line cap. */
export abstract class BoardingMessBillFacade {
  protected abstract exeat: BoardingExeatService;

  createMessBill(
    data: Prisma.mess_billsUncheckedCreateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.createMessBill(data, scope);
  }
  findMessBills(
    tenantId: string,
    filters?: Parameters<BoardingExeatService['findMessBills']>[1],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.findMessBills(tenantId, filters, scope);
  }
  updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.updateMessBill(id, data, tenantId, scope);
  }
}
