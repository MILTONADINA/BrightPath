import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    const results: {
      platformAdmin: { userId: string; email: string } | null;
      demoNetwork: unknown;
      demoSchools: Array<{ tenant: unknown; school: unknown }>;
      mockPaymentGateway: unknown;
      sampleConsents: unknown[];
    } = {
      platformAdmin: null,
      demoNetwork: null,
      demoSchools: [],
      mockPaymentGateway: null,
      sampleConsents: [],
    };

    console.log('Starting Phase 1 seed data...');

    // 1. Create platform admin (if not exists)
    const { data: adminUser } = await supabaseAdmin.auth.admin.listUsers();
    const platformAdminEmail = 'platform@admin.local';
    
    let adminUserId = adminUser?.users.find(u => u.email === platformAdminEmail)?.id;
    
    if (!adminUserId) {
      const { data: newAdmin, error: adminError } = await supabaseAdmin.auth.admin.createUser({
        email: platformAdminEmail,
        password: 'admin123456',
        email_confirm: true,
        user_metadata: {
          full_name: 'Platform Administrator',
        }
      });

      if (adminError) throw adminError;
      adminUserId = newAdmin.user.id;
      console.log('Created platform admin user:', adminUserId);
    }

    // Insert into platform.platform_admins (skip RPC if not available)
    try {
      const { error: platformAdminError } = await supabaseAdmin.rpc('exec_sql', {
        sql: `
          INSERT INTO platform.platform_admins (user_id, is_active)
          VALUES ('${adminUserId}', true)
          ON CONFLICT (user_id) DO NOTHING;
        `
      });
      
      if (platformAdminError) {
        console.log('Note: platform_admins table not accessible via RPC');
      }
    } catch (err) {
      console.log('Note: Could not insert into platform_admins');
    }

    results.platformAdmin = { userId: adminUserId, email: platformAdminEmail };

    // 2. Create demo network
    const { data: network, error: networkError } = await supabaseAdmin
      .from('networks')
      .insert({
        name: 'Demo Network',
        billing_contact_name: 'Network Admin',
        billing_contact_email: 'network@demo.local',
        billing_contact_phone: '+254700000000',
        billing_address: 'Nairobi, Kenya',
        currency: 'KES',
      })
      .select()
      .single();

    if (networkError && networkError.code !== '23505') { // Ignore duplicate errors
      console.error('Network error:', networkError);
    } else if (network) {
      results.demoNetwork = network;
      console.log('Created demo network:', network.id);

      // 3. Create two demo schools in the network
      const schoolNames = ['Demo School A', 'Demo School B'];
      
      for (const schoolName of schoolNames) {
        // Create tenant
        const { data: tenant, error: tenantError } = await supabaseAdmin
          .from('tenants')
          .insert({
            name: schoolName,
            network_id: network.id,
            country_code: 'KE',
            currency: 'KES',
            institution_level: 'secondary',
          })
          .select()
          .single();

        if (tenantError && tenantError.code !== '23505') {
          console.error('Tenant error:', tenantError);
          continue;
        }

        if (tenant) {
          // Create organization
          const { data: org } = await supabaseAdmin
            .from('organizations')
            .insert({
              name: schoolName,
              currency: 'KES',
            })
            .select()
            .single();

          if (org) {
            // Update tenant with org_id
            await supabaseAdmin
              .from('tenants')
              .update({ organization_id: org.id })
              .eq('id', tenant.id);
          }

          // Create school
          const { data: school } = await supabaseAdmin
            .from('schools')
            .insert({
              tenant_id: tenant.id,
              name: schoolName,
              type: 'secondary',
            })
            .select()
            .single();

          if (school) {
            results.demoSchools.push({ tenant, school });
            console.log('Created demo school:', school.name);
          }
        }
      }
    }

    // 4. Create mock M-Pesa gateway for first school
    if (results.demoSchools.length > 0) {
      const firstSchool = results.demoSchools[0];
      
      const { data: gateway, error: gatewayError } = await supabaseAdmin
        .from('payment_gateways')
        .insert({
          tenant_id: firstSchool.tenant.id,
          provider: 'mpesa',
          config: {
            mock: true,
            shortcode: '123456',
            environment: 'sandbox',
          },
          is_active: true,
        })
        .select()
        .single();

      if (gatewayError && gatewayError.code !== '23505') {
        console.error('Gateway error:', gatewayError);
      } else if (gateway) {
        results.mockPaymentGateway = gateway;
        console.log('Created mock M-Pesa gateway');
      }
    }

    // 5. Create sample consent records
    if (adminUserId) {
      const channels = ['in_app', 'email', 'sms', 'whatsapp'];
      const firstSchoolTenantId = results.demoSchools[0]?.tenant.id;

      if (firstSchoolTenantId) {
        for (const channel of channels) {
          try {
            const { data: consent } = await supabaseAdmin
              .from('consents')
              .insert({
                user_id: adminUserId,
                tenant_id: firstSchoolTenantId,
                channel,
                opted_in: true,
                opted_in_at: new Date().toISOString(),
                source: 'seed_data',
              })
              .select()
              .single();

            if (consent) {
              results.sampleConsents.push(consent);
            }
          } catch (err) {
            console.log(`Failed to create consent for ${channel}`);
          }
        }
        console.log('Created sample consent records');
      }
    }

    console.log('Phase 1 seed data complete!');

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Phase 1 seed data created successfully',
        results,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error seeding data:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error?.message || 'Unknown error',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
