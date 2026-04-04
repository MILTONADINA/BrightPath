import { serve } from "https://deno.land/std@0.220.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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

interface GroupOrgRequest {
  action: 'create-org' | 'add-schools'
  name?: string
  billing_email?: string
  billing_phone?: string
  currency?: string
  region?: string
  organization_id?: string
  schools?: Array<{
    name: string
    country_code: string
    region: string
    institution_level: string
    principal_email: string
  }>
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    const {
      data: { user },
    } = await supabaseClient.auth.getUser()

    if (!user) {
      throw new Error('Not authenticated')
    }

    const body: GroupOrgRequest = await req.json()

    if (body.action === 'create-org') {
      // Get user's tenant (created during signup)
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single()

      if (!profile?.tenant_id) {
        throw new Error('Profile not found')
      }

      // Create organization
      const { data: org, error: orgError } = await supabaseClient
        .from('organizations')
        .insert({
          tenant_id: profile.tenant_id,
          name: body.name || 'My Organization',
          type: 'group',
          country_code: 'KE',
          currency: body.currency || 'KES',
          region: body.region,
          billing_email: body.billing_email,
          billing_phone: body.billing_phone,
        })
        .select()
        .single()

      if (orgError) {
        throw new Error(`Failed to create organization: ${orgError.message}`)
      }

      return new Response(
        JSON.stringify({
          success: true,
          organization_id: org.id,
        }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' } }
      )
    } else if (body.action === 'add-schools') {
      if (!body.organization_id || !body.schools) {
        throw new Error('Missing organization_id or schools')
      }

      // Get user's tenant
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single()

      if (!profile?.tenant_id) {
        throw new Error('Profile not found')
      }

      // Create schools and invitations
      const results = []
      for (const school of body.schools) {
        // Create school (organization record with type='school')
        const { data: newSchool, error: schoolError } = await supabaseClient
          .from('organizations')
          .insert({
            tenant_id: profile.tenant_id,
            parent_organization_id: body.organization_id,
            name: school.name,
            type: 'school',
            country_code: school.country_code,
            region: school.region,
            institution_level: school.institution_level,
          })
          .select()
          .single()

        if (schoolError) {
          console.error(`Failed to create school ${school.name}:`, schoolError)
          continue
        }

        // Create invitation for principal
        const { error: inviteError } = await supabaseClient.rpc('create_user_invitation', {
          p_tenant_id: profile.tenant_id,
          p_school_id: newSchool.id,
          p_username: school.principal_email.split('@')[0],
          p_display_name: 'Principal',
          p_email: school.principal_email,
          p_role: 'principal',
          p_expires_in_days: 14,
          p_note: `Invited as Principal for ${school.name}`,
        })

        if (inviteError) {
          console.error(`Failed to create invitation for ${school.principal_email}:`, inviteError)
        }

        results.push({ school_id: newSchool.id, principal_invited: !inviteError })
      }

      // Mark onboarding complete
      await supabaseClient
        .from('profiles')
        .update({ onboarding_complete: true })
        .eq('id', user.id)

      return new Response(
        JSON.stringify({
          success: true,
          schools_created: results,
        }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' } }
      )
    } else {
      throw new Error('Invalid action')
    }
  } catch (error) {
    console.error('Error in onboarding-group:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
