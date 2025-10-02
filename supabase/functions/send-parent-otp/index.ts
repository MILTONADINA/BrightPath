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

    const { parentId, method, contact } = await req.json()

    console.log('Generating OTP for parent:', { parentId, method, contact })

    // Check rate limiting (60-second cooldown)
    const { data: recentOtp } = await supabase
      .from('otp_codes')
      .select('created_at')
      .eq('parent_id', parentId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (recentOtp) {
      const timeSinceLastOtp = Date.now() - new Date(recentOtp.created_at).getTime()
      if (timeSinceLastOtp < 60000) { // 60 seconds
        const remainingSeconds = Math.ceil((60000 - timeSinceLastOtp) / 1000)
        console.log('Rate limit hit, cooldown remaining:', remainingSeconds)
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
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000) // 15 minutes

    // Store OTP in database
    const { error: insertError } = await supabase.from('otp_codes').insert({
      parent_id: parentId,
      code,
      expires_at: expiresAt.toISOString(),
      verification_method: method,
      used: false,
    })

    if (insertError) {
      console.error('Failed to store OTP:', insertError)
      throw insertError
    }

    // Send OTP via selected method
    if (method === 'email') {
      try {
        // Create HTML email directly
        const htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #2563eb; margin-bottom: 20px;">Your Verification Code</h1>
            <p style="font-size: 16px; color: #374151; margin-bottom: 20px;">Your SchoolHub parent portal verification code is:</p>
            <div style="background: #f3f4f6; padding: 24px; text-align: center; border-radius: 8px; margin: 24px 0;">
              <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1f2937;">${code}</div>
            </div>
            <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">This code will expire in <strong>15 minutes</strong>.</p>
            <p style="font-size: 14px; color: #9ca3af; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
              If you didn't request this code, please ignore this email.
            </p>
          </div>
        `

        await supabase.functions.invoke('send-email', {
          body: {
            recipientId: parentId,
            variables: {
              subject: 'Your Parent Portal Verification Code',
              body: htmlBody
            }
          }
        })
      } catch (emailError) {
        console.error('Failed to send email:', emailError)
        throw new Error('Failed to send verification email')
      }
    } else if (method === 'phone') {
      try {
        await supabase.functions.invoke('send-sms', {
          body: {
            to: contact,
            message: `Your SchoolHub verification code is: ${code}. Valid for 15 minutes.`,
          },
        })
      } catch (smsError) {
        console.error('Failed to send SMS:', smsError)
        throw new Error('Failed to send verification SMS')
      }
    }

    console.log('OTP sent successfully')

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Send OTP error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
