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
        await supabase.functions.invoke('send-email', {
          body: {
            to: contact,
            subject: 'Your Parent Portal Verification Code',
            template: 'parent-otp',
            data: {
              code,
              expiresIn: '15 minutes',
            },
          },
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
