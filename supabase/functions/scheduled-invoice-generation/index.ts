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

    console.log('Starting scheduled invoice generation...')

    // Get all active plan instances
    const { data: planInstances, error: planError } = await supabase
      .from('plan_instances')
      .select('*')
      .eq('status', 'active')

    if (planError) throw planError

    console.log(`Found ${planInstances?.length || 0} active plan instances`)

    const today = new Date()
    const results = []

    for (const instance of planInstances || []) {
      try {
        // Determine billing period based on cadence
        const periodStart = new Date(today.getFullYear(), today.getMonth(), 1)
        const periodEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0)

        // Check if invoice already exists for this period
        const { data: existing } = await supabase
          .from('subscription_invoices')
          .select('id')
          .eq('plan_instance_id', instance.id)
          .eq('billing_period_start', periodStart.toISOString().split('T')[0])
          .eq('billing_period_end', periodEnd.toISOString().split('T')[0])
          .single()

        if (existing) {
          console.log(`Invoice already exists for plan instance ${instance.id}`)
          continue
        }

        // Generate invoice
        const { data, error } = await supabase.functions.invoke('generate-subscription-invoice', {
          body: {
            planInstanceId: instance.id,
            billingPeriodStart: periodStart.toISOString().split('T')[0],
            billingPeriodEnd: periodEnd.toISOString().split('T')[0],
          },
        })

        if (error) {
          console.error(`Failed to generate invoice for ${instance.id}:`, error)
          results.push({ planInstanceId: instance.id, success: false, error: error.message })
        } else {
          console.log(`Successfully generated invoice for ${instance.id}`)
          results.push({ planInstanceId: instance.id, success: true, invoiceId: data.invoiceId })
        }
      } catch (err) {
        console.error(`Error processing plan instance ${instance.id}:`, err)
        const errorMessage = err instanceof Error ? err.message : 'Unknown error'
        results.push({ planInstanceId: instance.id, success: false, error: errorMessage })
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Scheduled invoice generation error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
