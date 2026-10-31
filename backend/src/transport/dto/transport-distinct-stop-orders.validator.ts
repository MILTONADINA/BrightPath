import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * A reorder batch must name each stop once and give each stop a distinct
 * order: a repeat would either race itself inside the transaction or collide
 * on `@@unique([route_id, stop_order])`.
 */
@ValidatorConstraint({ name: 'distinctStopOrders', async: false })
export class DistinctStopOrdersConstraint implements ValidatorConstraintInterface {
  validate(items: unknown): boolean {
    if (!Array.isArray(items)) return true;
    const ids = new Set<unknown>();
    const orders = new Set<unknown>();
    for (const item of items as { stopId?: unknown; order?: unknown }[]) {
      ids.add(item?.stopId);
      orders.add(item?.order);
    }
    return ids.size === items.length && orders.size === items.length;
  }

  defaultMessage(): string {
    return 'stops must not repeat a stopId or an order';
  }
}
