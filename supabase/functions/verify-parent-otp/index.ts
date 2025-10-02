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

    const { parentId, code, method } = await req.json()

    console.log('Verifying OTP for parent:', { parentId, code, method })

    // Check for lockout (5 failed attempts in 15 minutes)
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
    const { data: recentAttempts } = await supabase
      .from('otp_attempts')
      .select('success')
      .eq('parent_id', parentId)
      .eq('verification_method', method)
      .gte('attempt_time', fifteenMinutesAgo.toISOString())

    const failedAttempts = recentAttempts?.filter(a => !a.success).length || 0

    if (failedAttempts >= 5) {
      // Log this locked attempt
      await supabase.from('otp_attempts').insert({
        parent_id: parentId,
        verification_method: method,
        success: false,
        ip_address: req.headers.get('x-forwarded-for') || 'unknown'
      })

      console.log('Account locked due to too many failed attempts')
      const lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString()
      return new Response(
        JSON.stringify({ 
          error: 'Too many failed attempts. Please try again in 15 minutes or contact support.',
          lockedUntil
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
      )
    }

    // Find valid OTP
    const { data: otpRecord, error: otpError } = await supabase
      .from('otp_codes')
      .select('*')
      .eq('parent_id', parentId)
      .eq('code', code)
      .eq('verification_method', method)
      .eq('used', false)
      .gte('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (otpError) {
      console.error('OTP lookup error:', otpError)
      // Log failed attempt
      await supabase.from('otp_attempts').insert({
        parent_id: parentId,
        verification_method: method,
        success: false,
        ip_address: req.headers.get('x-forwarded-for') || 'unknown'
      })
      throw otpError
    }

    if (!otpRecord) {
      // Log failed attempt
      await supabase.from('otp_attempts').insert({
        parent_id: parentId,
        verification_method: method,
        success: false,
        ip_address: req.headers.get('x-forwarded-for') || 'unknown'
      })
      throw new Error('Invalid or expired verification code')
    }

    // Log successful attempt
    await supabase.from('otp_attempts').insert({
      parent_id: parentId,
      verification_method: method,
      success: true,
      ip_address: req.headers.get('x-forwarded-for') || 'unknown'
    })

    // Mark OTP as used
    await supabase
      .from('otp_codes')
      .update({ used: true })
      .eq('id', otpRecord.id)

    // Get parent's profile to find student
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, tenant_id')
      .eq('id', parentId)
      .single()

    if (!profile) {
      throw new Error('Parent profile not found')
    }

    // Find student linked to this parent (via guardian email/phone)
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .or(`guardian_email.eq.${profile.id},guardian_phone.eq.${profile.id}`)
      .eq('profile_id', profile.tenant_id)
      .limit(1)
      .maybeSingle()

    // Create or update verification record
    const verificationData = {
      parent_id: parentId,
      student_id: student?.id,
      verification_method: method,
      verified_at: new Date().toISOString(),
      verified_ip: req.headers.get('x-forwarded-for') || 'unknown',
      expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(), // 1 year
    }

    const { error: verifyError } = await supabase
      .from('parent_verifications')
      .upsert(verificationData, {
        onConflict: 'parent_id,student_id',
      })

    if (verifyError) {
      console.error('Failed to create verification:', verifyError)
      throw verifyError
    }

    console.log('Parent verified successfully')

    return new Response(
      JSON.stringify({ success: true, verified: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Verify OTP error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
