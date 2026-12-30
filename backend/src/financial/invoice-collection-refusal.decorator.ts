import { ValidateBy } from 'class-validator';

/** Reject presence, not just non-empty values; collection uses audited writers. */
export function RefuseInvoiceCollection(): PropertyDecorator {
  return ValidateBy({
    name: 'refuseInvoiceCollection',
    validator: {
      validate: (_value: unknown, args) =>
        args !== undefined &&
        !Object.prototype.hasOwnProperty.call(args.object, args.property),
      defaultMessage: () =>
        'amount_paid is refused; record collection through payment or receipt operations',
    },
  });
}
