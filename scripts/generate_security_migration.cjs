const fs = require('fs');
const path = require('path');

const inputFile = 'supabase/migrations/20240102000000_complete_missing_tables.sql';
const outputFile = 'supabase/migrations/20240104000000_security_hardening.sql';

const content = fs.readFileSync(inputFile, 'utf8');

// Regex to find CREATE TABLE blocks
// Matches: CREATE TABLE IF NOT EXISTS tableName ( body );
const tableRegex = /CREATE TABLE IF NOT EXISTS (\w+)\s*\(([\s\S]*?)\);/g;

let match;
let sqlOutput = `-- ============================================================================
-- Security Hardening Migration
-- Enables RLS and adds policies for all 200+ tables
-- ============================================================================

`;

let stats = {
  total: 0,
  withTenant: 0,
  withUser: 0,
  other: 0
};

while ((match = tableRegex.exec(content)) !== null) {
  const tableName = match[1];
  const body = match[2];
  stats.total++;

  sqlOutput += `\n-- Secure table: ${tableName}\n`;
  sqlOutput += `ALTER TABLE "${tableName}" ENABLE ROW LEVEL SECURITY;\n`;

  // Determine policy based on columns
  const hasTenant = body.includes('tenant_id UUID');
  const hasUser = body.includes('user_id UUID');
  const hasOrg = body.includes('organization_id UUID');

  if (hasTenant) {
    stats.withTenant++;
    // Tenant Isolation Policy
    sqlOutput += `
CREATE POLICY "${tableName}_tenant_isolation" ON "${tableName}"
  USING (tenant_id = (SELECT auth.session_tenant_id()));
`;
  } 
  else if (hasUser) {
    stats.withUser++;
     // User Isolation Policy
    sqlOutput += `
CREATE POLICY "${tableName}_user_isolation" ON "${tableName}"
  USING (user_id = auth.uid());
`;
  }
  else if (hasOrg) {
     stats.other++; // count as handled
      sqlOutput += `
CREATE POLICY "${tableName}_org_isolation" ON "${tableName}"
  USING (organization_id IN (SELECT organization_id FROM user_roles WHERE user_id = auth.uid()));
`;
  }
  else {
    stats.other++;
    // Fallback: Authenticated users can view (modify as needed)
    sqlOutput += `
CREATE POLICY "${tableName}_auth_read" ON "${tableName}"
  FOR SELECT
  TO authenticated
  USING (true);
  
CREATE POLICY "${tableName}_admin_all" ON "${tableName}"
  TO service_role
  USING (true)
  WITH CHECK (true);
`;
  }
}

// Replace the placeholder above with proper function call
sqlOutput = sqlOutput.replace(/auth\.session_tenant_id\(\)/g, 'public.current_tenant_id()');

fs.writeFileSync(outputFile, sqlOutput);

console.log('Migration generated:', outputFile);
console.log('Stats:', stats);
