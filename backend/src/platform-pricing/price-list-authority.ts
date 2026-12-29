import { Injectable } from '@nestjs/common';
import { livePlatformRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';

/** The existing catalogue capability names: draft is manage, approve is approve. */
export type PriceListCapability =
  'saas.catalog.manage' | 'saas.catalog.approve';

export const PRICE_LIST_AUTHORITY = Symbol('PRICE_LIST_AUTHORITY');

/**
 * FR-032: who may draft and who may approve. The approver-differs-from-drafter
 * rule needs the stored draft, so it is enforced where the draft is read (the
 * database functions), not here.
 */
export interface PriceListAuthorityPort {
  assert(actorId: string, capability: PriceListCapability): Promise<void>;
}

const refused = (capability: PriceListCapability) =>
  new DomainException(
    ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    'This price list operation is not granted',
    { capability },
  );

/** Default: grants nothing. */
@Injectable()
export class DenyAllPriceListAuthority implements PriceListAuthorityPort {
  assert(_actorId: string, capability: PriceListCapability): Promise<void> {
    return Promise.reject(refused(capability));
  }
}

/**
 * INV-AUTHZ-044: a LIVE platform-operator grant in the grant store, read on
 * every request. A role label alone never admits.
 */
@Injectable()
export class OperatorGrantPriceListAuthority implements PriceListAuthorityPort {
  constructor(private readonly prisma: PrismaService) {}

  async assert(
    actorId: string,
    capability: PriceListCapability,
  ): Promise<void> {
    const grants = await livePlatformRoleGrants(this.prisma, {
      principalId: actorId,
      now: new Date(),
    });
    if (grants.length === 0) throw refused(capability);
  }
}
