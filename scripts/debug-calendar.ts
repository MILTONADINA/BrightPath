
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function debugInsert() {
  const tenantId = '11111111-1111-1111-1111-111111111111';
  
  console.log('--- Debugging Calendar Insert ---');
  console.log('Supabase URL:', supabaseUrl);
  
  // 1. Ensure tenant exists
  console.log('Checking/Upserting tenant...');
  const { error: tenantError } = await supabase.from('tenants').upsert({
    id: tenantId,
    name: 'Debug Tenant',
    type: 'standalone',
    slug: `debug-${Date.now()}`,
    country_code: 'KE',
    currency: 'KES',
    status: 'active'
  }, { onConflict: 'id' });
  
  if (tenantError) {
    console.error('Tenant Upsert Error:', tenantError);
    return;
  }
  
  // 2. Try to list columns for calendar_events via introspection
  console.log('Inspecting calendar_events columns...');
  const { data: columns, error: colError } = await supabase.rpc('get_table_columns', { table_name: 'calendar_events' });
  if (colError) {
     // If RPC doesn't exist, try direct query
     const { data: colData, error: directColError } = await supabase.from('information_schema.columns').select('column_name, is_nullable').eq('table_name', 'calendar_events');
     console.log('Columns (from information_schema):', colData || directColError);
  } else {
     console.log('Columns (from RPC):', columns);
  }

  // 3. Perform Insert
  console.log('Attempting insert into calendar_events...');
  const { data, error } = await supabase.from('calendar_events').insert([{
    tenant_id: tenantId,
    title: 'Debug Event',
    description: 'Debug Description',
    start_date: new Date().toISOString(),
    end_date: new Date().toISOString(),
    event_type: 'meeting',
    location: 'Debug Location',
    target_audience: 'all',
  }]).select();
  
  if (error) {
    console.error('INSERT FAILED:', error);
    console.error('Error Code:', error.code);
    console.error('Error Details:', error.details);
    console.error('Error Hint:', error.hint);
  } else {
    console.log('INSERT SUCCESSFUL!', data);
  }
}

debugInsert();
