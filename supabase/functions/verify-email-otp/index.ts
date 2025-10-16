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

    const { verificationId, code, email } = await req.json()

    console.log('Verifying OTP for verification ID:', verificationId)

    // Get verification record
    const { data: verification, error: fetchError } = await supabase
      .from('otp_verifications')
      .select('*')
      .eq('id', verificationId)
      .eq('phone', email) // Ensure email matches
      .maybeSingle()

    if (fetchError || !verification) {
      return new Response(
        JSON.stringify({ success: false, error: 'Verification not found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 }
      )
    }

    // Check if expired
    if (new Date(verification.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ success: false, error: 'OTP expired. Please request a new code.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // Check if already verified
    if (verification.verified) {
      return new Response(
        JSON.stringify({ success: false, error: 'This code has already been used' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // Check attempts
    if (verification.attempts >= 5) {
      return new Response(
        JSON.stringify({ success: false, error: 'Too many attempts. Please request a new code.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
      )
    }

    // Verify code
    if (code !== verification.code) {
      // Increment attempts
      await supabase
        .from('otp_verifications')
        .update({ attempts: verification.attempts + 1 })
        .eq('id', verificationId)

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Invalid code. Please try again.',
          attemptsRemaining: 5 - (verification.attempts + 1)
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // Mark as verified
    await supabase
      .from('otp_verifications')
      .update({ 
        verified: true, 
        verified_at: new Date().toISOString() 
      })
      .eq('id', verificationId)

    console.log('OTP verified successfully')

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Verify email OTP error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
