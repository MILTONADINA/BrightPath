import { serve } from "https://deno.land/std@0.220.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const ALLOWED_ORIGINS = [
  'https://bright-path-ten.vercel.app',
  'https://marketing-plum-sigma.vercel.app',
  'http://localhost:8080',
  'http://localhost:3000',
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-idempotency-key',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  };
};

interface EmailRequest {
  to: string
  code: string
  firstName?: string
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) })
  }

  try {
    // --- Auth check: require API key ---
    const apiKey = req.headers.get("apikey");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing API key" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' },
        }
      );
    }

    const { to, code, firstName }: EmailRequest = await req.json()

    // Validate inputs
    if (!to || !code) {
      throw new Error('Missing required fields: to, code')
    }

    if (!/^\d{6}$/.test(code)) {
      throw new Error('Invalid code format. Must be 6 digits')
    }

    // Get Resend API key from environment
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    
    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY not configured')
    }

    // Send email using Resend API
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'BrightPath <noreply@brightpath.africa>',
        to: [to],
        subject: 'Verify your email for BrightPath',
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center;">
              <h1 style="color: #0066CC; margin: 0; font-size: 28px;">BrightPath</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 0 40px 40px;">
              <h2 style="color: #333; margin: 0 0 20px; font-size: 24px;">Verify Your Email Address</h2>
              
              <p style="color: #666; margin: 0 0 20px; line-height: 1.6;">
                ${firstName ? `Hello ${firstName},` : 'Hello,'}<br><br>
                Thank you for signing up for BrightPath! To complete your registration, please verify your email address using the code below:
              </p>
              
              <!-- Verification Code -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                <tr>
                  <td align="center" style="background: #f5f5f5; padding: 30px; border-radius: 8px;">
                    <div style="font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #0066CC; font-family: 'Courier New', monospace;">
                      ${code}
                    </div>
                  </td>
                </tr>
              </table>
              
              <p style="color: #666; margin: 20px 0; line-height: 1.6;">
                This code will expire in <strong>24 hours</strong>.
              </p>
              
              <p style="color: #999; margin: 20px 0; font-size: 14px; line-height: 1.6;">
                If you didn't create an account with BrightPath, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 40px; border-top: 1px solid #e0e0e0; text-align: center;">
              <p style="color: #999; margin: 0; font-size: 12px;">
                BrightPath School Management System<br>
                Built for African Education
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `,
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Resend API error: ${error}`)
    }

    const data = await response.json()

    return new Response(
      JSON.stringify({
        success: true,
        messageId: data.id,
      }),
      {
        headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('Error sending verification email:', error)
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
      }),
      {
        headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
