import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: unknown;
}

interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ValidationError[];
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; message: string }>;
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

    const body = await req.json();
    const { entityType, rows, isDryRun = true } = body;

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No data provided');
    }

    const result: ValidationResult = {
      valid: true,
      totalRows: rows.length,
      validRows: 0,
      invalidRows: 0,
      errors: [],
      duplicates: [],
      warnings: []
    };

    // Validate each row
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // +2 for header and 0-index
      let rowValid = true;

      if (entityType === 'students') {
        // Required fields
        if (!row.full_name?.trim()) {
          result.errors.push({ row: rowNum, field: 'full_name', message: 'Full name is required' });
          rowValid = false;
        }
        if (!row.admission_number?.trim()) {
          result.errors.push({ row: rowNum, field: 'admission_number', message: 'Admission number is required' });
          rowValid = false;
        }

        // Email validation
        if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
          result.errors.push({ row: rowNum, field: 'email', message: 'Invalid email format', value: '[REDACTED]' });
          rowValid = false;
        }

        // Phone validation (E.164)
        if (row.phone && !/^\+?[1-9]\d{1,14}$/.test(row.phone.replace(/[\s()-]/g, ''))) {
          result.errors.push({ row: rowNum, field: 'phone', message: 'Invalid phone format (use E.164)', value: '[REDACTED]' });
          rowValid = false;
        }

        // Guardian email validation
        if (row.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.guardian_email)) {
          result.errors.push({ row: rowNum, field: 'guardian_email', message: 'Invalid guardian email format', value: '[REDACTED]' });
          rowValid = false;
        }

        // Check for duplicate admission numbers in file
        const dupeAdmissionInFile = rows.findIndex((r, idx) =>
          idx < i && r.admission_number === row.admission_number
        );
        if (dupeAdmissionInFile !== -1) {
          result.duplicates.push({
            row: rowNum,
            type: 'admission_number',
            key: row.admission_number
          });
          rowValid = false;
        }

        // Check DB for existing admission number
        if (isDryRun && row.admission_number) {
          const { data: existing } = await supabase
            .from('students')
            .select('id, admission_number')
            .eq('admission_number', row.admission_number)
            .maybeSingle();

          if (existing) {
            result.warnings.push({
              row: rowNum,
              message: `Admission number ${row.admission_number} already exists - will update`
            });
          }
        }
      } else if (entityType === 'staff') {
        // Required fields
        if (!row.full_name?.trim()) {
          result.errors.push({ row: rowNum, field: 'full_name', message: 'Full name is required' });
          rowValid = false;
        }
        if (!row.role?.trim()) {
          result.errors.push({ row: rowNum, field: 'role', message: 'Role is required' });
          rowValid = false;
        }

        // Role validation
        const validRoles = ['admin', 'principal', 'teacher', 'finance', 'exam_officer', 'hod'];
        if (row.role && !validRoles.includes(row.role.toLowerCase())) {
          result.errors.push({
            row: rowNum,
            field: 'role',
            message: `Invalid role. Must be one of: ${validRoles.join(', ')}`,
            value: row.role
          });
          rowValid = false;
        }

        // Email validation
        if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
          result.errors.push({ row: rowNum, field: 'email', message: 'Invalid email format', value: '[REDACTED]' });
          rowValid = false;
        }

        // Check for duplicate emails in file
        if (row.email) {
          const dupeEmailInFile = rows.findIndex((r, idx) =>
            idx < i && r.email?.toLowerCase() === row.email.toLowerCase()
          );
          if (dupeEmailInFile !== -1) {
            result.duplicates.push({
              row: rowNum,
              type: 'email',
              key: '[REDACTED]'
            });
            rowValid = false;
          }
        }
      }

      if (rowValid) {
        result.validRows++;
      } else {
        result.invalidRows++;
      }
    }

    result.valid = result.invalidRows === 0 && result.duplicates.length === 0;

    console.log(`Validation complete: ${result.validRows}/${result.totalRows} valid`);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Validation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Validation failed';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
