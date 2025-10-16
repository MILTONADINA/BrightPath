import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const { email } = await req.json()

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Valid email address is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log('Generating OTP for email:', email)

    // Check rate limiting (60-second cooldown)
    const { data: recentOtp } = await supabase
      .from('otp_verifications')
      .select('created_at')
      .eq('phone', email)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (recentOtp) {
      const timeSinceLastOtp = Date.now() - new Date(recentOtp.created_at).getTime()
      if (timeSinceLastOtp < 60000) {
        const remainingSeconds = Math.ceil((60000 - timeSinceLastOtp) / 1000)
        return new Response(
          JSON.stringify({ 
            error: 'Please wait before requesting another code', 
            cooldownRemaining: remainingSeconds 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
        )
      }
    }

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Store OTP in database
    const verificationId = crypto.randomUUID()
    const { error: insertError } = await supabase.from('otp_verifications').insert({
      id: verificationId,
      phone: email, // Reusing phone field for email
      code,
      expires_at: expiresAt.toISOString(),
      provider: 'email',
      attempts: 0,
      verified: false,
    })

    if (insertError) {
      console.error('Failed to store OTP:', insertError)
      throw insertError
    }

    // Send OTP via email
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #2563eb; margin-bottom: 20px;">Email Verification</h1>
        <p style="font-size: 16px; color: #374151; margin-bottom: 20px;">Your SchoolHub verification code is:</p>
        <div style="background: #f3f4f6; padding: 24px; text-align: center; border-radius: 8px; margin: 24px 0;">
          <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1f2937;">${code}</div>
        </div>
        <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">This code will expire in <strong>10 minutes</strong>.</p>
        <p style="font-size: 14px; color: #9ca3af; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
          If you didn't request this code, please ignore this email.
        </p>
      </div>
    `

    await supabase.functions.invoke('send-email', {
      body: {
        to: email,
        subject: 'Your SchoolHub Verification Code',
        html: htmlBody
      }
    })

    console.log('OTP sent successfully to:', email)

    return new Response(
      JSON.stringify({ success: true, verificationId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Send email OTP error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
