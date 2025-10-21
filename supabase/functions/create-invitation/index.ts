import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const {
      username,
      display_name,
      email,
      phone,
      role,
      department_id,
      class_id,
      temp_password,
      invitation_token,
      expires_at,
      tenant_note
    } = await req.json();

    console.log('Creating invitation for username:', username);

    // Get user's tenant
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // Hash password using Web Crypto API (compatible with Deno)
    const encoder = new TextEncoder();
    const data = encoder.encode(temp_password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const temp_password_hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Create invitation
    const { data: invitation, error: inviteError } = await supabaseClient
      .from('user_invitations_v2')
      .insert({
        tenant_id: profile.tenant_id,
        invited_by: user.id,
        username,
        display_name,
        email,
        phone,
        role,
        department_id,
        class_id,
        temp_password_hash,
        temp_password, // Store plaintext for display (cleared on acceptance)
        invitation_token,
        expires_at,
        tenant_note,
        status: 'pending'
      })
      .select()
      .single();

    if (inviteError) {
      console.error('Error creating invitation:', inviteError);
      throw inviteError;
    }

    // Log audit event
    await supabaseClient
      .from('audit_logs')
      .insert({
        tenant_id: profile.tenant_id,
        user_id: user.id,
        action: 'INVITATION_CREATED',
        entity_type: 'user_invitation',
        entity_id: invitation.id,
        new_values: {
          username,
          role,
          display_name
        },
        metadata: {
          invitation_token: invitation_token.substring(0, 8) + '...' // Partial token for audit
        }
      });

    console.log('Invitation created successfully:', invitation.id);

    // Auto-send email if email is provided and RESEND_API_KEY is configured
    if (email && Deno.env.get('RESEND_API_KEY')) {
      try {
        const invitationLink = `${req.headers.get('origin') || 'https://yourapp.com'}/accept-invite?token=${invitation_token}`;
        
        const emailResult = await supabaseClient.functions.invoke('send-invitation-email', {
          body: {
            invitation_id: invitation.id,
            invitation_link: invitationLink,
            temp_password: temp_password
          }
        });

        if (emailResult.error) {
          console.error('Failed to send invitation email:', emailResult.error);
          // Don't fail the invitation creation if email fails
        } else {
          console.log('Invitation email sent successfully');
        }
      } catch (emailError) {
        console.error('Error sending invitation email:', emailError);
        // Don't fail the invitation creation if email fails
      }
    }

    return new Response(
      JSON.stringify({ success: true, invitation }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-invitation:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
