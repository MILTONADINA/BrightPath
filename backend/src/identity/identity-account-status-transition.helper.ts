import type { PrismaService } from '../prisma/prisma.service';
import type { IdentityAccountStatusTransitionDto } from './dto/identity-account.dto';
import type { AccountStatusCaller } from './identity-account-status-check.helper';
import type { AccountStatusEdges } from './identity-account-status-edges.token';
import type { AccountStatus } from './identity-account-status.rules';

export interface AccountStatusAnswer {
  principal_id: string;
  from_status: AccountStatus;
  to_status: AccountStatus;
  effective_at: string;
}

export interface AccountStatusDeps {
  prisma: PrismaService;
  edges: AccountStatusEdges;
}

export function applyAccountStatusTransition(
  _deps: AccountStatusDeps,
  _caller: AccountStatusCaller,
  _principalId: string,
  _body: IdentityAccountStatusTransitionDto,
): Promise<AccountStatusAnswer> {
  return Promise.reject(new Error('applyStatusTransition is not built yet'));
}
