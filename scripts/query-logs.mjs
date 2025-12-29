// Query Supabase logs via API to see actual database errors
import fetch from 'node-fetch';
import * as dotenv from 'dotenv';

dotenv.config();

const projectRef = 'goyccjlekcczyyjipcqx';
const serviceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTczMzc2MDE2MiwiZXhwIjoyMDQ5MzM2MTYyfQ.TcSYO0lDxOoGFCWY-ikH_YcNI9Cvm9cAr2c_QJAtBBo';

async function checkLogs() {
  console.log('🔍 Querying Supabase Postgres logs...\n');
  
  // Get logs from the last hour
  const sql = `
    SELECT 
      error_severity,
      message,
      detail,
      hint
    FROM postgres_logs
    WHERE timestamp > now() - interval '1 hour'
      AND (error_severity = 'ERROR' OR error_severity = 'FATAL')
      AND message LIKE '%profiles%'
    ORDER BY timestamp DESC
    LIMIT 20;
  `;
  
  try {
    const response = await fetch(`https://${projectRef}.supabase.co/rest/v1/rpc/exec`, {
      method: 'POST',
      headers: {
        'apikey':  serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ sql })
    });
    
    if (!response.ok) {
      console.log('❌ Logs API not available');
      console.log('\n💡 MANUAL CHECK NEEDED:');
      console.log('1. Go to: https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx/logs/postgres-logs');
      console.log('2. Filter: error_severity = ERROR');
      console.log('3. Search for "profiles"');
      console.log('4. Look for the INSERT error message\n');
      console.log('Common issues to look for:');
      console.log('- "violates foreign key constraint" = school_id/tenant_id reference issue');
      console.log('- "null value in column" = missing required field');
      console.log('- "violates check constraint" = invalid value for a field\n');
    } else {
      const data = await response.json();
      console.log('📋 Recent errors:', JSON.stringify(data, null, 2));
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkLogs();
