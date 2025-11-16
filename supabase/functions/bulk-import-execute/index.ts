import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const logger = (context: string) => ({
  log: (message: string, data?: unknown) => {
    console.log(`[${context}] ${message}`, data || "");
  },
  error: (message: string, error: unknown) => {
    console.error(`[${context}] ${message}`, error);
  },
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ExecuteRequest {
  entityType: 'students' | 'staff';
  rows: (StudentRow | StaffRow)[];
  idempotencyKey: string;
  mapping?: Record<string, string>;
}

interface StudentRow {
  admission_number: string;
  full_name: string;
  email?: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
  external_system_id?: string;
  external_source?: string;
  admission_date?: string;
  guardian_name?: string;
  guardian_phone?: string;
  guardian_email?: string;
  guardian_relationship?: string;
  medical_info?: string;
}

interface StaffRow {
  full_name: string;
  email: string;
  phone?: string;
  external_system_id?: string;
  external_source?: string;
  hire_date?: string;
  role?: string;
}

interface Profile {
  tenant_id: string;
  school_id: string;
}

interface ExecuteResult {
  success: boolean;
  totalRows: number;
  created: number;
  updated: number;
  failed: number;
  errors: Array<{ row: number; message: string }>;
  auditLogId?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    // Rate limiting: Check tenant quota before processing
    const tenantId = req.headers.get('X-Tenant-Id');
    if (!tenantId) {
      throw new Error('Missing tenant ID');
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id, school_id')
      .eq('id', user.id)
      .single();

    if (!profile?.tenant_id || !profile?.school_id) {
      throw new Error('User profile incomplete');
    }

    const body: ExecuteRequest = await req.json();
    const { entityType, rows, idempotencyKey, mapping } = body;

    // Rate limiting: Check import quota
    const { data: quotaCheck } = await supabase.rpc('check_quota_available', {
      p_tenant_id: profile.tenant_id,
      p_counter_key: `bulk_import_${entityType}`,
      p_increment: rows.length
    });

    if (quotaCheck && !quotaCheck.allowed) {
      return new Response(JSON.stringify({
        error: 'Import quota exceeded',
        details: quotaCheck
      }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check idempotency
    const { data: existing } = await supabase
      .from('import_idempotency_keys')
      .select('result')
      .eq('idempotency_key', idempotencyKey)
      .eq('tenant_id', profile.tenant_id)
      .maybeSingle();

    if (existing) {
      logger("serve").log('Returning cached result for idempotency key:', idempotencyKey);
      return new Response(JSON.stringify(existing.result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const result: ExecuteResult = {
      success: true,
      totalRows: rows.length,
      created: 0,
      updated: 0,
      failed: 0,
      errors: []
    };

    // Create audit log entry
    const { data: auditLog } = await supabase
      .from('import_audit_log')
      .insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        entity_type: entityType,
        imported_by: user.id,
        total_rows: rows.length,
        status: 'processing',
        file_hash: idempotencyKey
      })
      .select()
      .single();

    result.auditLogId = auditLog?.id;

    // Process in chunks for better performance
    const CHUNK_SIZE = 500;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, Math.min(i + CHUNK_SIZE, rows.length));

      for (let j = 0; j < chunk.length; j++) {
        const row = chunk[j];
        const rowNum = i + j + 2; // +2 for header and 0-index

        try {
          if (entityType === 'students') {
            await processStudentRow(supabase, row as StudentRow, profile, result);
          } else if (entityType === 'staff') {
            await processStaffRow(supabase, row as StaffRow, profile, result);
          }
        } catch (error) {
          result.failed++;
          const errorMessage = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error';
          result.errors.push({
            row: rowNum,
            message: errorMessage
          });
          logger("serve").error(`Row ${rowNum} failed:`, errorMessage);
        }
      }
    }

    // Update audit log
    await supabase
      .from('import_audit_log')
      .update({
        status: result.failed === 0 ? 'completed' : 'partial',
        rows_created: result.created,
        rows_updated: result.updated,
        rows_failed: result.failed,
        completed_at: new Date().toISOString()
      })
      .eq('id', auditLog?.id);

    // Store idempotency result
    await supabase
      .from('import_idempotency_keys')
      .insert({
        tenant_id: profile.tenant_id,
        idempotency_key: idempotencyKey,
        entity_type: entityType,
        result: result
      });

    result.success = result.failed < result.totalRows;

    logger("serve").log(`Import complete: ${result.created} created, ${result.updated} updated, ${result.failed} failed`);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    logger("serve").error('Import execution error:', error);
    const errorMessage = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Import failed';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function processStudentRow(supabase: SupabaseClient, row: StudentRow, profile: Profile, result: ExecuteResult) {
  // Check for existing student by admission_number or external_system_id
  const { data: existing } = await supabase
    .from('students')
    .select('id, profile_id')
    .eq('admission_number', row.admission_number)
    .maybeSingle();

  let profileId: string;

  if (existing) {
    // Update existing
    await supabase
      .from('profiles')
      .update({
        full_name: row.full_name,
        email: row.email || null,
        phone: row.phone || null,
        date_of_birth: row.date_of_birth || null,
        gender: row.gender || null
      })
      .eq('id', existing.profile_id);

    await supabase
      .from('students')
      .update({
        external_system_id: row.external_system_id || null,
        external_source: row.external_source || null
      })
      .eq('id', existing.id);

    result.updated++;
    profileId = existing.profile_id;
  } else {
    // Create new
    const { data: newProfile } = await supabase
      .from('profiles')
      .insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        full_name: row.full_name,
        email: row.email || null,
        phone: row.phone || null,
        date_of_birth: row.date_of_birth || null,
        gender: row.gender || null
      })
      .select()
      .single();

    if (!newProfile) throw new Error('Failed to create profile');
    profileId = newProfile.id;

    await supabase
      .from('students')
      .insert({
        profile_id: profileId,
        admission_number: row.admission_number,
        admission_date: row.admission_date || new Date().toISOString().split('T')[0],
        status: 'active',
        guardian_name: row.guardian_name || null,
        guardian_phone: row.guardian_phone || null,
        guardian_email: row.guardian_email || null,
        guardian_relationship: row.guardian_relationship || null,
        medical_info: row.medical_info || null,
        external_system_id: row.external_system_id || null,
        external_source: row.external_source || null
      });

    result.created++;
  }

  // Handle guardian linking if provided
  if (row.guardian_email || row.guardian_phone) {
    await linkGuardian(supabase, profileId, {
      full_name: row.guardian_name,
      email: row.guardian_email,
      phone: row.guardian_phone,
      relationship: row.guardian_relationship,
      tenant_id: profile.tenant_id,
      school_id: profile.school_id
    });
  }
}

async function processStaffRow(supabase: SupabaseClient, row: StaffRow, profile: Profile, result: ExecuteResult) {
  // Check for existing staff by email or external_system_id
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', row.email)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (existingProfile) {
    // Update existing
    await supabase
      .from('profiles')
      .update({
        full_name: row.full_name,
        phone: row.phone || null
      })
      .eq('id', existingProfile.id);

    const { data: staff } = await supabase
      .from('staff')
      .select('id')
      .eq('profile_id', existingProfile.id)
      .maybeSingle();

    if (staff) {
      await supabase
        .from('staff')
        .update({
          external_system_id: row.external_system_id || null,
          external_source: row.external_source || null
        })
        .eq('id', staff.id);
    }

    result.updated++;
  } else {
    // Create new
    const { data: newProfile } = await supabase
      .from('profiles')
      .insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        full_name: row.full_name,
        email: row.email,
        phone: row.phone || null
      })
      .select()
      .single();

    if (!newProfile) throw new Error('Failed to create profile');

    // Generate employee number
    const { count } = await supabase
      .from('staff')
      .select('*', { count: 'exact', head: true })
      .eq('profile_id', newProfile.id);

    const empNumber = `EMP-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${String((count || 0) + 1).padStart(3, '0')}`;

    await supabase
      .from('staff')
      .insert({
        profile_id: newProfile.id,
        employee_number: empNumber,
        hire_date: row.hire_date || new Date().toISOString().split('T')[0],
        external_system_id: row.external_system_id || null,
        external_source: row.external_source || null
      });

    // Assign role if provided
    if (row.role) {
      await supabase
        .from('user_roles')
        .insert({
          user_id: newProfile.id,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          role: row.role
        });
    }

    result.created++;
  }
}

async function linkGuardian(supabase: SupabaseClient, studentProfileId: string, guardianData: {
  full_name?: string;
  email?: string;
  phone?: string;
  relationship?: string;
  tenant_id: string;
  school_id: string;
}) {
  // Find or create guardian by email/phone
  let guardianId: string;

  if (guardianData.email) {
    const { data: existing } = await supabase
      .from('guardians')
      .select('id')
      .eq('email', guardianData.email)
      .eq('tenant_id', guardianData.tenant_id)
      .maybeSingle();

    if (existing) {
      guardianId = existing.id;
    } else {
      const { data: newGuardian } = await supabase
        .from('guardians')
        .insert({
          tenant_id: guardianData.tenant_id,
          school_id: guardianData.school_id,
          full_name: guardianData.full_name,
          email: guardianData.email,
          phone: guardianData.phone
        })
        .select()
        .single();

      guardianId = newGuardian.id;
    }
  } else {
    return; // Skip if no email
  }

  // Link guardian to student
  await supabase
    .from('student_guardians')
    .upsert({
      student_profile_id: studentProfileId,
      guardian_id: guardianId,
      relationship: guardianData.relationship || 'parent',
      is_primary: true,
      can_receive_sms: true,
      can_receive_email: true
    }, {
      onConflict: 'student_profile_id,guardian_id'
    });
}
