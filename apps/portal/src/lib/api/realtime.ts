/**
 * Realtime API Service
 * 
 * Handles Supabase realtime subscriptions.
 */

import { supabase } from "@/integrations/supabase/client";
import { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Subscribe to generic table changes
 */
export function subscribeToTableChanges(
  table: string,
  filter: Record<string, unknown> | undefined,
  callback: (payload: unknown) => void
): RealtimeChannel {
  return supabase
    .channel(`${table}-changes`)
    .on(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      "postgres_changes" as any, // justified: supabase-js .on() overloads lack a public literal type for the postgres_changes event name; cast is the only reachable path to the channel callback signature.
      {
        event: "*",
        schema: "public",
        table: table,
        filter: filter ? Object.entries(filter).map(([k, v]) => `${k}=eq.${v}`).join(',') : undefined 
      } as unknown as { event: string; schema: string; table: string; filter?: string },
      callback
    )
    .subscribe();
}

/**
 * Subscribe to notifications for a user
 */
export function subscribeToNotifications(
  userId: string,
  callback: (payload: unknown) => void
): RealtimeChannel {
  return supabase
    .channel('notifications-realtime')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${userId}`
      },
      callback
    )
    .subscribe();
}

/**
 * Unsubscribe from channel
 */
export function unsubscribe(channel: RealtimeChannel) {
  supabase.removeChannel(channel);
}
