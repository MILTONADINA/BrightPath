import { useQuery } from '@tanstack/react-query';

export interface Notification {
  id: string;
  type: 'email' | 'sms' | 'push' | 'in-app';
  subject: string;
  recipient: string;
  tenant_name?: string;
  status: 'sent' | 'delivered' | 'failed' | 'opened';
  sent_at: string;
  opened_at?: string;
  error_message?: string;
}

export interface NotificationDailyStat {
  date: string;
  emails: number;
  sms: number;
  push: number;
}

export interface PlatformNotifications {
  available: boolean;
  unavailableReason?: string;
  notifications: Notification[];
  dailyStats: NotificationDailyStat[];
  totalSent: number;
  delivered: number;
  opened: number;
  failed: number;
}

/**
 * Delivery analytics require a sender/channel/provider-outcome ledger. The
 * existing `/notifications/sent` route has none of those semantics, so this
 * management surface stays explicitly unavailable instead of deriving
 * delivered/opened from recipient read state.
 */
export function usePlatformNotifications() {
  return useQuery<PlatformNotifications>({
    queryKey: ['platform-notifications'],
    queryFn: async () => ({
      available: false,
      unavailableReason:
        'Delivery analytics are unavailable until provider outcomes are stored in a canonical platform ledger.',
      notifications: [],
      dailyStats: [],
      totalSent: 0,
      delivered: 0,
      opened: 0,
      failed: 0,
    }),
    staleTime: Infinity,
  });
}
