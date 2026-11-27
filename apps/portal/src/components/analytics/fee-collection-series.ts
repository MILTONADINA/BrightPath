import { exactMoneyDisplayNumber } from '@/lib/exact-money';

/**
 * The three buckets the Fee Collection card plots.
 *
 * Extracted so the composition is testable: Recharts renders nothing
 * measurable in jsdom, so an assertion against the rendered chart passes
 * whatever the series contains — including the literal `overdue: 0` this
 * card used to plot while every unpaid shilling, past due or not, sat in
 * Pending.
 */
export interface CollectionBuckets {
  paid: string;
  pending: string;
  /** `null` when no comparable overdue aggregate could be read. */
  overdue: string | null;
}

export interface CollectionSeriesPoint {
  name: string;
  value: number | null;
  fill: string;
}

export function feeCollectionSeries(
  breakdown: CollectionBuckets,
): CollectionSeriesPoint[] {
  return [
    {
      name: 'Paid',
      value: exactMoneyDisplayNumber(breakdown.paid),
      fill: 'hsl(var(--success))',
    },
    {
      name: 'Pending',
      value: exactMoneyDisplayNumber(breakdown.pending),
      fill: 'hsl(var(--warning))',
    },
    // A bucket nobody measured is OMITTED, not drawn at zero: an empty
    // destructive-coloured bar reads as "nothing is overdue".
    ...(breakdown.overdue === null
      ? []
      : [
          {
            name: 'Overdue',
            value: exactMoneyDisplayNumber(breakdown.overdue),
            fill: 'hsl(var(--destructive))',
          },
        ]),
  ];
}
