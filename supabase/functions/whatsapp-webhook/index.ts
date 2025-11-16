import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withCors } from "../_shared/cors-guard.ts";
import { withRateLimit } from "../_shared/rate-limiter-edge.ts";

/**
 * WhatsApp Business API Webhook Handler
 * Handles incoming messages, message status updates, and conversation threads
 */

interface WhatsAppWebhookEntry {
  id: string;
  changes: Array<{
    value: {
      messaging_product?: string;
      metadata?: {
        phone_number_id: string;
        display_phone_number: string;
      };
      contacts?: Array<{
        profile: { name: string };
        wa_id: string;
      }>;
      messages?: Array<{
        from: string;
        id: string;
        timestamp: string;
        type: string;
        text?: { body: string };
        image?: { caption?: string; id: string };
        video?: { caption?: string; id: string };
        document?: { caption?: string; filename: string; id: string };
        context?: { from: string; id: string };
      }>;
      statuses?: Array<{
        id: string;
        status: "sent" | "delivered" | "read" | "failed";
        timestamp: string;
        recipient_id: string;
      }>;
    };
    field: string;
  }>;
}

serve(withRateLimit(withCors(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Handle webhook verification (GET request)
    if (req.method === 'GET') {
      const mode = new URL(req.url).searchParams.get('hub.mode');
      const token = new URL(req.url).searchParams.get('hub.verify_token');
      const challenge = new URL(req.url).searchParams.get('hub.challenge');

      // Get webhook verify token from any tenant's settings (for verification)
      // In production, you'd want to verify against the specific tenant
      const { data: settings } = await supabase
        .from('whatsapp_settings')
        .select('webhook_verify_token')
        .eq('is_enabled', true)
        .limit(1)
        .maybeSingle();

      if (mode === 'subscribe' && token === settings?.webhook_verify_token) {
        return new Response(challenge, { status: 200 });
      }

      return new Response('Forbidden', { status: 403 });
    }

    // Handle webhook events (POST request)
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const body = await req.json() as { object?: string; entry?: WhatsAppWebhookEntry[] };

    // Verify this is a WhatsApp webhook
    if (body.object !== 'whatsapp_business_account') {
      return new Response(JSON.stringify({ error: 'Invalid webhook object' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!body.entry || body.entry.length === 0) {
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Process each entry
    for (const entry of body.entry) {
      for (const change of entry.changes) {
        const { value } = change;

        // Handle incoming messages
        if (value.messages && value.messages.length > 0) {
          for (const message of value.messages) {
            // Find tenant by phone_number_id
            const { data: tenantSettings } = await supabase
              .from('whatsapp_settings')
              .select('tenant_id')
              .eq('phone_number_id', value.metadata?.phone_number_id || '')
              .eq('is_enabled', true)
              .maybeSingle();

            if (!tenantSettings) {
              console.warn('No tenant found for phone_number_id:', value.metadata?.phone_number_id);
              continue;
            }

            // Get contact info
            const contact = value.contacts?.[0];
            const senderPhone = message.from;
            const senderName = contact?.profile?.name || senderPhone;

            // Extract message content
            let messageText = '';
            if (message.text) {
              messageText = message.text.body;
            } else if (message.image?.caption) {
              messageText = message.image.caption;
            } else if (message.video?.caption) {
              messageText = message.video.caption;
            } else if (message.document?.caption) {
              messageText = message.document.caption;
            }

            // Find parent profile by phone number
            const { data: parentProfile } = await supabase
              .from('profiles')
              .select('id, tenant_id')
              .eq('phone', senderPhone)
              .eq('tenant_id', tenantSettings.tenant_id)
              .maybeSingle();

            if (!parentProfile) {
              console.warn('No parent profile found for phone:', senderPhone);
              continue;
            }

            // Check if this is a reply to an existing conversation
            const isReply = !!message.context;

            // Create notification for incoming message
            const notificationData: {
              recipient_id: string;
              sender_id?: string;
              subject: string;
              body: string;
              channel: string;
              status: string;
              tenant_id: string;
              metadata?: Record<string, unknown>;
            } = {
              recipient_id: parentProfile.id, // Parent receives their own message notification
              subject: `WhatsApp message from ${senderName}`,
              body: messageText || '[Media message]',
              channel: 'whatsapp',
              status: 'received',
              tenant_id: tenantSettings.tenant_id,
              metadata: {
                whatsapp_message_id: message.id,
                sender_phone: senderPhone,
                sender_name: senderName,
                message_type: message.type,
                timestamp: message.timestamp,
                is_reply: isReply,
                reply_to: message.context?.id,
              },
            };

            // If this is a reply, try to find the original message sender (teacher/admin)
            if (isReply && message.context) {
              // Find the original notification that was replied to
              const { data: originalNotification } = await supabase
                .from('notifications')
                .select('sender_id')
                .eq('metadata->>whatsapp_message_id', message.context.id)
                .maybeSingle();

              if (originalNotification?.sender_id) {
                notificationData.sender_id = originalNotification.sender_id;
                // Also create a notification for the original sender
                await supabase.from('notifications').insert({
                  recipient_id: originalNotification.sender_id,
                  sender_id: parentProfile.id,
                  subject: `WhatsApp reply from ${senderName}`,
                  body: messageText || '[Media message]',
                  channel: 'whatsapp',
                  status: 'received',
                  tenant_id: tenantSettings.tenant_id,
                  metadata: {
                    whatsapp_message_id: message.id,
                    sender_phone: senderPhone,
                    sender_name: senderName,
                    message_type: message.type,
                    timestamp: message.timestamp,
                    is_reply: true,
                    reply_to: message.context.id,
                  },
                });
              }
            } else {
              // New message - send to school admin/principal
              const { data: adminProfile } = await supabase
                .from('user_roles')
                .select('user_id')
                .in('role', ['principal', 'admin'])
                .eq('tenant_id', tenantSettings.tenant_id)
                .limit(1)
                .maybeSingle();

              if (adminProfile) {
                notificationData.recipient_id = adminProfile.user_id;
                notificationData.sender_id = parentProfile.id;
              }
            }

            await supabase.from('notifications').insert(notificationData);
          }
        }

        // Handle message status updates
        if (value.statuses && value.statuses.length > 0) {
          for (const status of value.statuses) {
            // Update notification status based on WhatsApp message ID
            const statusMap: Record<string, string> = {
              'sent': 'sent',
              'delivered': 'delivered',
              'read': 'read',
              'failed': 'failed',
            };

            await supabase
              .from('notifications')
              .update({
                status: statusMap[status.status] || 'sent',
                metadata: {
                  whatsapp_status: status.status,
                  whatsapp_status_timestamp: status.timestamp,
                },
              })
              .eq('metadata->>whatsapp_message_id', status.id);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ received: true }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
}), { maxRequests: 100, windowMs: 60000, keyPrefix: 'whatsapp-webhook' }));

