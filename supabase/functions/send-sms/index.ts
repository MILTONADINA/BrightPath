import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { withCors } from "../_shared/cors-guard.ts";

interface SendSMSRequest {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
}

serve(withCors(async (req) => {

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { tenant_id, to, message, notification_id } = await req.json() as SendSMSRequest;

    // Check SMS quota before sending
    const recipients = Array.isArray(to) ? to : [to];
    const messageCount = recipients.length;

    const { data: quotaCheck, error: quotaError } = await supabase.rpc('check_quota_available', {
      p_tenant_id: tenant_id,
      p_counter_key: 'sms_messages',
      p_increment: messageCount
    });

    if (quotaError) {
      console.error('Quota check error:', quotaError);
      // Fail open for now, but log the error
    } else if (quotaCheck && !quotaCheck.allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'SMS quota exceeded',
          details: quotaCheck
        }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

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

    const provider = settings.provider || 'africas_talking';

    // Format phone numbers (E.164 format)
    const recipients = Array.isArray(to) ? to : [to];
    const formattedRecipients = recipients.map(phone => {
      // Remove any non-digit characters except +
      let cleaned = phone.replace(/[^\d+]/g, '');
      // Ensure + prefix
      if (!cleaned.startsWith('+')) {
        // Add country code if not present (assuming Kenya +254 for Africa's Talking)
        cleaned = cleaned.startsWith('254') ? `+${cleaned}` : `+254${cleaned}`;
      }
      return cleaned;
    });

    let result;
    let response;

    if (provider === 'africas_talking') {
      if (!settings.api_key || !settings.username) {
        throw new Error('Africa\'s Talking credentials not configured');
      }

      // Call Africa's Talking API
      const apiUrl = `${edgeConfig.sms.apiBaseUrl}/version1/messaging`;

      response = await fetchWithTimeout(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'apiKey': settings.api_key,
          'Accept': 'application/json',
        },
        body: new URLSearchParams({
          username: settings.username,
          to: formattedRecipients.join(','),
          message: message,
          from: settings.sender_id || '',
        }),
      }, edgeConfig.timeouts.default);

      result = await response.json();

      if (!response.ok) {
        throw new Error(`Africa's Talking API error: ${JSON.stringify(result)}`);
      }
    } else if (provider === 'twilio') {
      if (!settings.account_sid || !settings.auth_token || !settings.sender_id) {
        throw new Error('Twilio credentials not configured');
      }

      // Send SMS via Twilio API (one message per recipient)
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${settings.account_sid}/Messages.json`;
      const results = [];

      for (const recipient of formattedRecipients) {
        const authString = btoa(`${settings.account_sid}:${settings.auth_token}`);

        const twilioResponse = await fetchWithTimeout(twilioUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': `Basic ${authString}`,
          },
          body: new URLSearchParams({
            From: settings.sender_id,
            To: recipient,
            Body: message,
          }),
        }, edgeConfig.timeouts.default);

        const twilioResult = await twilioResponse.json();

        if (!twilioResponse.ok) {
          throw new Error(`Twilio API error: ${twilioResult.message || JSON.stringify(twilioResult)}`);
        }

        results.push(twilioResult);
      }

      result = {
        success: true,
        messages: results,
        count: results.length,
      };
    } else {
      throw new Error(`Unsupported SMS provider: ${provider}`);
    }

    // Increment SMS usage counter after successful send
    if (quotaCheck && quotaCheck.allowed && !quotaCheck.unlimited) {
      await supabase.rpc('increment_usage_counter', {
        p_tenant_id: tenant_id,
        p_counter_key: 'sms_messages',
        p_increment: messageCount
      });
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
        provider: provider,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
}));
