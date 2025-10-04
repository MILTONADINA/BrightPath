import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendSMSRequest {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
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

    const { tenant_id, to, message, notification_id } = await req.json() as SendSMSRequest;

    // Get tenant's SMS settings
    const { data: settings, error: settingsError } = await supabase
      .from('sms_settings')
      .select('*')
      .eq('tenant_id', tenant_id)
      .eq('is_enabled', true)
      .single();

    if (settingsError || !settings) {
      console.error('SMS settings not configured:', settingsError);
      throw new Error('SMS integration not configured or not enabled for this tenant');
    }

    if (!settings.api_key || !settings.username) {
      throw new Error('SMS credentials not configured');
    }

    // Format phone numbers
    const recipients = Array.isArray(to) ? to : [to];
    const formattedRecipients = recipients.map(phone => {
      // Remove any non-digit characters
      const cleaned = phone.replace(/\D/g, '');
      // Add country code if not present (assuming Kenya +254)
      return cleaned.startsWith('254') ? `+${cleaned}` : `+254${cleaned}`;
    }).join(',');

    // Call Africa's Talking API
    const apiUrl = `${edgeConfig.sms.apiBaseUrl}/version1/messaging`;

    const response = await fetchWithTimeout(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'apiKey': settings.api_key,
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        username: settings.username,
        to: formattedRecipients,
        message: message,
        from: settings.sender_id || '',
      }),
    }, edgeConfig.timeouts.default);

    const result = await response.json();

    if (!response.ok) {
      throw new Error(`SMS API error: ${JSON.stringify(result)}`);
    }

    // Update notification status if notification_id provided
    if (notification_id) {
      await supabase
        .from('notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          metadata: result,
        })
        .eq('id', notification_id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        result: result,
        recipients: formattedRecipients,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('SMS sending error:', error);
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
