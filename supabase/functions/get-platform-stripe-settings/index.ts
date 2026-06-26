import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
    try {
        // --- JWT authentication ---
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                status: 401,
                headers: { "Content-Type": "application/json" },
            });
        }

        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authError } = await supabase.auth.getUser(token);
        if (authError || !user) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                status: 401,
                headers: { "Content-Type": "application/json" },
            });
        }

        // --- Platform admin authorization ---
        // Role lives in the canonical user_roles table, NOT on profiles
        // (profiles has no `role` column). Count fails closed to null/0 on
        // error or no matching role, so non-admins and errors get 403.
        const { count: isPlatformAdmin } = await supabase
            .from('user_roles')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .eq('role', 'platform_admin');

        if (!isPlatformAdmin) {
            return new Response(JSON.stringify({ error: 'Forbidden' }), {
                status: 403,
                headers: { "Content-Type": "application/json" },
            });
        }

        // Get platform Stripe settings — only return safe-to-expose values.
        // NEVER return secret_key or webhook_secret to clients.
        const settings = {
            publishable_key: Deno.env.get("STRIPE_PUBLISHABLE_KEY") || "pk_test_mock",
            currency: "usd",
            enabled: !!Deno.env.get("STRIPE_SECRET_KEY"),
        };

        return new Response(
            JSON.stringify({
                success: true,
                data: settings,
            }),
            { headers: { "Content-Type": "application/json" } }
        );
    } catch (error) {
        console.error("Get platform Stripe settings error:", error);
        return new Response(
            JSON.stringify({
                success: false,
                error: "Internal server error",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } }
        );
    }
});
