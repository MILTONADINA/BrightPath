import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get all active tenants
    const { data: tenants, error: tenantsError } = await supabaseClient
      .from('tenants')
      .select('id')

    if (tenantsError) throw tenantsError

    const snapshots = []
    const snapshotDate = new Date().toISOString().split('T')[0]

    for (const tenant of tenants || []) {
      // Get tenant profile IDs first
      const { data: profiles } = await supabaseClient
        .from('profiles')
        .select('id')
        .eq('tenant_id', tenant.id)
      
      const profileIds = profiles?.map(p => p.id) || []

      // Count active students (seats)
      const { count: studentCount } = await supabaseClient
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .in('profile_id', profileIds)

      // Count staff
      const { count: staffCount } = await supabaseClient
        .from('user_roles')
        .select('user_id', { count: 'exact', head: true })
        .in('role', ['teacher', 'admin', 'principal'])
        .in('user_id', profileIds)

      // Count SMS sent today (from notifications table)
      const { count: smsCount } = await supabaseClient
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id)
        .eq('channel', 'sms')
        .gte('created_at', `${snapshotDate}T00:00:00Z`)
        .lte('created_at', `${snapshotDate}T23:59:59Z`)

      // Count WhatsApp messages today
      const { count: whatsappCount } = await supabaseClient
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id)
        .eq('channel', 'whatsapp')
        .gte('created_at', `${snapshotDate}T00:00:00Z`)
        .lte('created_at', `${snapshotDate}T23:59:59Z`)

      // Estimate storage (sum of avatar sizes, could be expanded)
      // For now, we'll use a placeholder
      const storageUsedMb = 0

      snapshots.push({
        tenant_id: tenant.id,
        snapshot_date: snapshotDate,
        seats_used: studentCount || 0,
        staff_count: staffCount || 0,
        sms_sent: smsCount || 0,
        whatsapp_sent: whatsappCount || 0,
        storage_used_mb: storageUsedMb,
        api_calls: 0, // Placeholder for API call tracking
      })
    }

    // Insert snapshots (upsert to handle multiple runs per day)
    if (snapshots.length > 0) {
      const { error: insertError } = await supabaseClient
        .from('usage_snapshots_daily')
        .upsert(snapshots, {
          onConflict: 'tenant_id,snapshot_date',
          ignoreDuplicates: false,
        })

      if (insertError) throw insertError
    }

    console.log(`Computed ${snapshots.length} usage snapshots`)

    return new Response(
      JSON.stringify({ success: true, count: snapshots.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error computing usage:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
