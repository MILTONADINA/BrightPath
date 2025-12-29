import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: cors Headers })
    }

    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)

        const checks = {
            database: await checkDatabase(supabase),
            storage: await checkStorage(supabase),
            timestamp: new Date().toISOString(),
            version: '1.0.0',
        }

        const healthy = Object.values(checks).every(c =>
            typeof c === 'object' ? c.status === 'ok' : true
        )

        return new Response(
            JSON.stringify({
                status: healthy ? 'healthy' : 'degraded',
                checks,
            }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: healthy ? 200 : 503,
            }
        )
    } catch (error) {
        return new Response(
            JSON.stringify({
                status: 'error',
                error: error.message,
            }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 500,
            }
        )
    }
})

async function checkDatabase(supabase: any) {
    try {
        const start = Date.now()
        const { data, error } = await supabase
            .from('tenants')
            .select('count')
            .limit(1)

        const latency = Date.now() - start

        return {
            status: error ? 'error' : 'ok',
            latency: `${latency}ms`,
            error: error?.message,
        }
    } catch (e) {
        return {
            status: 'error',
            error: e.message,
        }
    }
}

async function checkStorage(supabase: any) {
    try {
        const { data, error } = await supabase.storage.listBuckets()
        return {
            status: error ? 'error' : 'ok',
            buckets: data?.length || 0,
        }
    } catch (e) {
        return {
            status: 'error',
            error: e.message,
        }
    }
}
