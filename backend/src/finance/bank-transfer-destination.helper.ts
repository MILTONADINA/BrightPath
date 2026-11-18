import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { exactCurrencyWhere } from './currency-default';

export function payableBankAccountWhere(
  tenantId: string,
  currency: string,
): Prisma.bank_accountsWhereInput {
  // FR-009: an account with no recorded currency accepts no currency; it was
  // previously treated as KES and offered for any KES invoice.
  return {
    tenant_id: tenantId,
    is_active: true,
    ...exactCurrencyWhere(currency, 'invoice'),
  };
}

/** INV-MONEY-007: a destination is valid only in the invoice's exact unit. */
export async function assertPayableBankDestination(
  prisma: PrismaService,
  tenantId: string,
  bankAccountId: string,
  currency: string,
): Promise<void> {
  const account = await prisma.bank_accounts.findFirst({
    where: {
      id: bankAccountId,
      ...payableBankAccountWhere(tenantId, currency),
    },
    select: { id: true },
  });
  if (!account) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'The selected bank account is unavailable or does not accept the invoice currency',
      { field: 'bank_account_id', currency: currency.toUpperCase() },
    );
  }
}
