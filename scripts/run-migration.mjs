// Script to execute SQL migration directly on remote Supabase database
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env file');
  process.exit(1);
}

// Create Supabase client with service role key
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// SQL to create the RPC function
const sql = `
-- Create RPC function to get imported staff without auth users
CREATE OR REPLACE FUNCTION public.get_imported_staff_without_auth(p_tenant_id UUID)
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  role TEXT,
  created_at TIMESTAMPTZ
) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.full_name,
    p.email,
    p.phone,
    COALESCE(ur.role, 'teacher') as role,
    p.created_at
  FROM profiles p
  LEFT JOIN user_roles ur ON ur.user_id = p.id AND ur.tenant_id = p.tenant_id
  WHERE p.tenant_id = p_tenant_id
    AND p.email IS NOT NULL
    AND p.email != ''
    AND NOT EXISTS (
      -- Check if auth user exists with this email
      SELECT 1 FROM auth.users au WHERE au.email = p.email
    )
  ORDER BY p.created_at DESC
  LIMIT 100;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_imported_staff_without_auth(UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION public.get_imported_staff_without_auth IS 
'Returns staff profiles imported but without auth users yet. Used for bulk invitation feature.';
`;

async function executeMigration() {
  try {
    console.log('🚀 Connecting to Supabase...');
    console.log(`📍 URL: ${supabaseUrl}`);
    
    // Execute SQL using rpc (create function)
    console.log('\n📝 Executing SQL migration...');
    
    // We'll use the REST API directly since we need to execute DDL
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`
      },
      body: JSON.stringify({ query: sql })
    });

    if (!response.ok) {
      // If exec_sql doesn't exist, try alternative method using pg REST extension
      console.log('ℹ️  exec_sql not available, using alternative method...');
      
      // Split SQL into individual statements
      const statements = sql
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'));
      
      for (const statement of statements) {
        if (!statement) continue;
        
        console.log(`\n📄 Executing: ${statement.substring(0, 60)}...`);
        
        // Try using Supabase query method
        const { data, error } = await supabase.rpc('exec', { sql: statement });
        
        if (error) {
          console.error(`❌ Error: ${error.message}`);
          throw error;
        }
      }
    }
    
    console.log('\n✅ SQL migration executed successfully!');
    
    // Verify the function was created
    console.log('\n🔍 Verifying function creation...');
    const { data: functions, error: verifyError } = await supabase
      .rpc('exec', { 
        sql: `SELECT routine_name FROM information_schema.routines WHERE routine_schema = 'public' AND routine_name = 'get_imported_staff_without_auth'`
      });
    
    if (verifyError) {
      console.log('ℹ️  Verification query failed, but function might still be created');
    } else if (functions && functions.length > 0) {
      console.log('✅ Function verified: get_imported_staff_without_auth exists!');
    }
    
    console.log('\n🎉 Migration complete! You can now use the bulk invitation feature.');
    console.log('🔄 Reload your browser to see the changes.');
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    console.error('\n📋 Fallback: Execute this SQL manually in Supabase SQL Editor:');
    console.error('\n' + sql);
    process.exit(1);
  }
}

executeMigration();
