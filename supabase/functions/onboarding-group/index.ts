import { serve } from "https://deno.land/std@0.220.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

import { corsHeaders } from "../_shared/cors.ts";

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
      // NOTE: `organizations` has no currency/region/billing_*/country_code
      // columns — those live in the `settings` JSONB. Sending them as top-level
      // columns returned PGRST204 (400) on every call.
      const { data: org, error: orgError } = await supabaseClient
        .from('organizations')
        .insert({
          tenant_id: profile.tenant_id,
          name: body.name || 'My Organization',
          type: 'group',
          settings: {
            country_code: 'KE',
            currency: body.currency || 'KES',
            region: body.region,
            billing_email: body.billing_email,
            billing_phone: body.billing_phone,
          },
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

      // Validate the supplied parent organization belongs to the caller's
      // tenant and is a group. Without this, a crafted request could point a
      // new school at a FOREIGN tenant's organization (dangling cross-tenant
      // FK). The SELECT is itself RLS-scoped, so a foreign id returns no row
      // and fails closed — the explicit tenant_id/type check makes intent
      // unambiguous and robust if the SELECT policy ever changes.
      const { data: parentOrg, error: parentErr } = await supabaseClient
        .from('organizations')
        .select('id, tenant_id, type')
        .eq('id', body.organization_id)
        .single()

      if (
        parentErr ||
        !parentOrg ||
        parentOrg.tenant_id !== profile.tenant_id ||
        parentOrg.type !== 'group'
      ) {
        throw new Error('Invalid organization_id')
      }

      // Create schools and invitations
      const results = []
      for (const school of body.schools) {
        // Create school (organization record with type='school')
        // Same as above: country_code/region/institution_level are not real
        // columns on `organizations` — persist them under `settings` JSONB.
        const { data: newSchool, error: schoolError } = await supabaseClient
          .from('organizations')
          .insert({
            tenant_id: profile.tenant_id,
            parent_organization_id: parentOrg.id,
            name: school.name,
            type: 'school',
            settings: {
              country_code: school.country_code,
              region: school.region,
              institution_level: school.institution_level,
            },
          })
          .select()
          .single()

        if (schoolError) {
          console.error(`Failed to create school ${school.name}:`, schoolError)
          continue
        }

        // Create the principal invitation via a DIRECT insert into `invitations`
        // (the canonical path used by create-invitation). The old
        // create_user_invitation RPC does not exist anywhere → every call errored
        // and no principal was ever invited while the portal reported success.
        const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, '')
        const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        const { error: inviteError } = await supabaseClient
          .from('user_invitations')
          .insert({
            email: school.principal_email.toLowerCase(),
            role: 'principal',
            tenant_id: profile.tenant_id,
            invited_by: user.id,
            token,
            expires_at: expiresAt.toISOString(),
            status: 'pending',
            metadata: { school_id: newSchool.id, display_name: 'Principal' },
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
