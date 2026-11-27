import { format, type Logform } from 'winston';
import {
  isDeviceStatusField,
  scrubDeviceStatusFields,
} from '../graph-security-operations-incidents-policy-helper';

/**
 * FR-006 (feature 81): no root, debug or device-status field may reach a log
 * line until feature 83 approves an exact field inventory (none exists, so the
 * inventory is empty). Winston keeps its level/message bookkeeping on symbol
 * keys of the SAME info object, so this removes string keys in place instead
 * of rebuilding the object; nested values are replaced by scrubbed copies.
 */
export function scrubLogInfoInPlace<T extends Record<string, unknown>>(
  info: T,
): T {
  for (const key of Object.keys(info)) {
    if (isDeviceStatusField(key)) {
      delete info[key];
      continue;
    }
    const value = info[key];
    if (value !== null && typeof value === 'object') {
      (info as Record<string, unknown>)[key] = scrubDeviceStatusFields(value);
    }
  }
  return info;
}

export const deviceStatusScrubFormat: Logform.FormatWrap = format(
  (info) => scrubLogInfoInPlace(info as Record<string, unknown>) as typeof info,
);

/**
 * FR-006: the crash payload (Sentry event) loses every device-status field,
 * e.g. `contexts.os.rooted`, before it leaves the process.
 */
export function scrubCrashEventDeviceStatus<T>(event: T): T {
  return scrubDeviceStatusFields(event);
}
