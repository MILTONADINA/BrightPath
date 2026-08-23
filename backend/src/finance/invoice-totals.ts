import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { InvoiceItemDto } from './invoices.service';

export interface DerivedInvoiceTotals {
  subtotal: string;
  discount_amount: string;
  total_amount: string;
}

const decimal = (value: Prisma.Decimal.Value): Prisma.Decimal =>
  new Prisma.Decimal(value).toDecimalPlaces(2);

/** Derive and validate invoice totals using Decimal end to end. */
export function deriveInvoiceTotals(
  items: InvoiceItemDto[] | undefined,
  clientSubtotal: string | undefined,
  clientDiscount: string | undefined,
  clientTotal: string | undefined,
): DerivedInvoiceTotals {
  const hasItems = Array.isArray(items) && items.length > 0;
  let itemsSum: Prisma.Decimal | undefined;
  if (hasItems) {
    try {
      itemsSum = items.reduce(
        (sum, item) => sum.plus(decimal(item.amount)),
        new Prisma.Decimal(0),
      );
    } catch {
      throw new BadRequestException('Invoice item amount must be exact money');
    }
  }

  const subtotal = decimal(itemsSum ?? clientSubtotal ?? clientTotal ?? '0');
  const discount = decimal(clientDiscount ?? '0');
  if (discount.greaterThan(subtotal)) {
    throw new BadRequestException(
      `discount_amount (${discount.toFixed(2)}) cannot exceed subtotal (${subtotal.toFixed(2)})`,
    );
  }
  const derivedTotal = subtotal.minus(discount).toDecimalPlaces(2);

  if (clientTotal !== undefined && !decimal(clientTotal).equals(derivedTotal)) {
    throw new BadRequestException(
      `total_amount (${decimal(clientTotal).toFixed(2)}) is inconsistent with subtotal - discount_amount (${derivedTotal.toFixed(2)})`,
    );
  }
  if (
    itemsSum !== undefined &&
    clientSubtotal !== undefined &&
    !decimal(clientSubtotal).equals(itemsSum)
  ) {
    throw new BadRequestException(
      `subtotal (${decimal(clientSubtotal).toFixed(2)}) does not match the sum of line items (${itemsSum.toFixed(2)})`,
    );
  }

  return {
    subtotal: subtotal.toFixed(2),
    discount_amount: discount.toFixed(2),
    total_amount: derivedTotal.toFixed(2),
  };
}
