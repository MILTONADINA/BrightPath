const fs = require('fs');
const path = require('path');

const inputFile = 'supabase/migrations/20240101000000_complete_schema.sql';
const outputFile = 'supabase/migrations/20240104000001_security_hardening_core.sql';

const content = fs.readFileSync(inputFile, 'utf8');

// Regex to find CREATE TABLE blocks
const tableRegex = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?("?\w+"?)\s*\(([\s\S]*?)\);/g;

let match;
let sqlOutput = `-- ============================================================================
-- Security Hardening Part 2: Core Tables
-- Enables RLS on original 38 core tables
-- ============================================================================

`;

let stats = {
  total: 0,
  withTenant: 0,
  withUser: 0,
  other: 0
};

while ((match = tableRegex.exec(content)) !== null) {
  let tableName = match[1].replace(/"/g, ''); // Remove quotes if present
  const body = match[2];
  
  // Skip if already secured (though unlikely for this file)
  if (['pg_stat_statements'].includes(tableName)) continue;
  
  stats.total++;

  sqlOutput += `\n-- Secure table: ${tableName}\n`;
  sqlOutput += `ALTER TABLE "${tableName}" ENABLE ROW LEVEL SECURITY;\n`;

  // Determine policy based on columns
  const hasTenant = body.includes('tenant_id UUID');
  const hasUser = body.includes('user_id UUID') || tableName === 'profiles'; // profiles has id refs auth.users
  const hasOrg = body.includes('organization_id UUID');

  // Special cases for Core Tables
  
  if (tableName === 'profiles') {
    stats.withUser++;
    sqlOutput += `
CREATE POLICY "profiles_user_isolation" ON "profiles"
  USING (id = auth.uid());
CREATE POLICY "profiles_view_tenant" ON "profiles"
  FOR SELECT
  USING (tenant_id = (SELECT public.current_tenant_id()));
`;
  }
  else if (tableName === 'user_roles') {
    stats.withUser++;
    sqlOutput += `
CREATE POLICY "user_roles_user_isolation" ON "user_roles"
  USING (user_id = auth.uid());
CREATE POLICY "user_roles_view_tenant" ON "user_roles"
  FOR SELECT
  USING (tenant_id = (SELECT public.current_tenant_id()));
`;
  }
  else if (tableName === 'organizations') {
    // Public read for login/signup flows might be needed OR generic auth read
    stats.other++;
    sqlOutput += `
CREATE POLICY "organizations_auth_read" ON "organizations"
  FOR SELECT
  TO authenticated
  USING (true);
`;
  }
  else if (tableName === 'tenants') {
    stats.other++;
    sqlOutput += `
CREATE POLICY "tenants_auth_read" ON "tenants"
  FOR SELECT
  TO authenticated
  USING (true);
`;
  }
  else if (hasTenant) {
    stats.withTenant++;
    sqlOutput += `
CREATE POLICY "${tableName}_tenant_isolation" ON "${tableName}"
  USING (tenant_id = (SELECT public.current_tenant_id()));
`;
  } 
  else if (hasUser) {
    stats.withUser++;
    sqlOutput += `
CREATE POLICY "${tableName}_user_isolation" ON "${tableName}"
  USING (user_id = auth.uid());
`;
  }
  else {
    stats.other++;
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

fs.writeFileSync(outputFile, sqlOutput);

console.log('Migration generated:', outputFile);
console.log('Stats:', stats);
