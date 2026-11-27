/**
 * FR-007 plain-language labels and locale-neutral formatting for ICT views.
 * Labels are whole phrases (no concatenated sentences) so they can move to the
 * message catalogue unchanged; dates use Intl in the school timezone with the
 * user's locale, never a hard-coded Western format.
 */
import { useMemo } from 'react';
import { useTenantTimezone } from '@/lib/utils/timezone';
import type {
  IctDeviceStatus, IctIntegrationState, IctServiceStatus, IctTicketCategory, IctTicketPriority, IctTicketStatus,
} from './ict-types';

export const ICT_STATUS_LABEL: Readonly<Record<IctTicketStatus, string>> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const ICT_PRIORITY_LABEL: Readonly<Record<IctTicketPriority, string>> = {
  low: 'Low priority',
  normal: 'Normal priority',
  high: 'High priority',
  critical: 'Critical priority',
};

export const ICT_CATEGORY_LABEL: Readonly<Record<IctTicketCategory, string>> = {
  hardware: 'Hardware',
  software: 'Software',
  network: 'Network',
  email: 'Email',
  security: 'Security',
  account: 'Account or access',
  other: 'Other',
};

export const ICT_DEVICE_STATUS_LABEL: Readonly<Record<IctDeviceStatus, string>> = {
  active: 'Active',
  in_repair: 'In repair',
  retired: 'Retired',
  lost: 'Lost',
};

export const ICT_SERVICE_STATUS_LABEL: Readonly<Record<IctServiceStatus, string>> = {
  planned: 'Planned',
  in_use: 'In use',
  retired: 'Retired',
};

export const ICT_INTEGRATION_STATE_LABEL: Readonly<Record<IctIntegrationState, string>> = {
  proposed: 'Waiting for review',
  approved: 'Approved, not applied',
  rejected: 'Rejected',
  applied: 'Applied',
};

/** Unknown values from a newer server are shown as-is, never hidden. */
export function labelOf<K extends string>(table: Readonly<Record<K, string>>, value: string): string {
  return (table as Record<string, string>)[value] ?? value;
}

export function useIctDateFormatter(): (iso: string | null | undefined) => string {
  const timeZone = useTenantTimezone();
  return useMemo(() => {
    let formatter: Intl.DateTimeFormat;
    try {
      formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone });
    } catch {
      formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    }
    return (iso) => {
      if (!iso) return 'Not recorded';
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? 'Not recorded' : formatter.format(date);
    };
  }, [timeZone]);
}

/** Opaque ids are shortened for display only; never used as authority. */
export function shortRef(id: string | null | undefined): string {
  if (!id) return 'None';
  return id.length > 8 ? id.slice(0, 8) : id;
}
