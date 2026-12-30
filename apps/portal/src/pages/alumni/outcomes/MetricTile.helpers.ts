import type { AlumniMetricRead } from '@/lib/api/alumni-outcomes';
import type { TileLabel } from './MetricTile';

/** The label a tile may carry; "Complete" needs denominator AND nonresponse. */
export function tileLabel(metric: AlumniMetricRead | null, withdrawn = false): TileLabel {
  if (withdrawn || metric?.state === 'WITHDRAWN') return 'Withdrawn';
  if (!metric) return 'Not measured';
  if (metric.suppressed) return 'Hidden';
  if (metric.completeness === 'NOT_MEASURED') return 'Not measured';
  if (metric.denominator === null || metric.numerator === null) return 'Not measured';
  if (metric.completeness === 'COMPLETE' && metric.nonresponse_count !== null) return 'Complete';
  return 'Incomplete';
}
