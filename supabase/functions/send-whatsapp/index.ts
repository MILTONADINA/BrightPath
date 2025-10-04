import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendWhatsAppRequest {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { tenant_id, to, message, notification_id, media_url } = await req.json() as SendWhatsAppRequest;

    // Get tenant's WhatsApp settings
    const { data: settings, error: settingsError } = await supabase
      .from('whatsapp_settings')
      .select('*')
      .eq('tenant_id', tenant_id)
      .eq('is_enabled', true)
      .single();

    if (settingsError || !settings) {
      console.error('WhatsApp settings not configured:', settingsError);
      throw new Error('WhatsApp integration not configured or not enabled for this tenant');
    }

    if (!settings.access_token || !settings.phone_number_id) {
      throw new Error('WhatsApp credentials not configured');
    }

    // Format phone numbers
    const recipients = Array.isArray(to) ? to : [to];
    const results = [];

    for (const phone of recipients) {
      // Remove any non-digit characters and + sign for WhatsApp API
      const formattedPhone = phone.replace(/\D/g, '');

      // Prepare message payload
      const messagePayload: any = {
        messaging_product: 'whatsapp',
        to: formattedPhone,
        type: media_url ? 'image' : 'text',
      };

      if (media_url) {
        messagePayload.image = {
          link: media_url,
          caption: message,
        };
      } else {
        messagePayload.text = {
          body: message,
        };
      }

      // Call WhatsApp Business API
      const apiUrl = `${edgeConfig.whatsapp.apiBaseUrl}/${edgeConfig.whatsapp.apiVersion}/${settings.phone_number_id}/messages`;

      const response = await fetchWithTimeout(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.access_token}`,
        },
        body: JSON.stringify(messagePayload),
      }, edgeConfig.timeouts.default);

      const result = await response.json();

      if (!response.ok) {
        throw new Error(`WhatsApp API error: ${JSON.stringify(result)}`);
      }

      results.push({
        phone: formattedPhone,
        result: result,
      });
    }

    // Update notification status if notification_id provided
    if (notification_id) {
      await supabase
        .from('notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          metadata: results,
        })
        .eq('id', notification_id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        results: results,
        count: results.length,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('WhatsApp sending error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
