import type { CohortProfilesRecordBudgetDto } from './dto/cohort-profiles-evidence.dto';

/**
 * Performance-claim methodology (feature 08 FR-002, BP-BLUEPRINT-0023-001). A
 * budget is valid only with named physical device (exact model, OS, memory,
 * storage, browser), network profile (name plus measured downlink and RTT, so a
 * bare "3G" label is refused), power and storage conditions, percentile,
 * sample size and a closed measurement window. Pure.
 */
export function missingBudgetMethodology(
  dto: CohortProfilesRecordBudgetDto,
): string[] {
  const missing: string[] = [];
  const device = dto.device ?? {};
  const network = dto.network ?? {};
  const need = (present: unknown, field: string) => {
    if (present === undefined || present === null || present === '')
      missing.push(field);
  };
  need(device.model, 'device.model');
  need(device.os, 'device.os');
  need(device.ram_mb, 'device.ram_mb');
  need(device.storage_gb, 'device.storage_gb');
  need(device.browser, 'device.browser');
  need(network.name, 'network.name');
  need(network.downlink_kbps, 'network.downlink_kbps');
  need(network.rtt_ms, 'network.rtt_ms');
  need(dto.power_condition, 'power_condition');
  need(dto.storage_condition, 'storage_condition');
  need(dto.percentile, 'percentile');
  need(dto.sample_size, 'sample_size');
  need(dto.window_start, 'window_start');
  need(dto.window_end, 'window_end');
  if (
    dto.window_start &&
    dto.window_end &&
    Date.parse(dto.window_end) <= Date.parse(dto.window_start)
  ) {
    missing.push('window');
  }
  return missing;
}
