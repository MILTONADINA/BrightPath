/**
 * Feature 37 FR-005 (BP-BLUEPRINT-0080-001): the review half of the RLS rule.
 *
 * A static reviewer over one migration's SQL text. It fails:
 * - a SECURITY DEFINER function without a fixed `SET search_path` (an unsafe
 *   search_path lets a caller shadow objects the definer resolves);
 * - a SECURITY DEFINER function whose arguments carry no tenant or purpose
 *   scope (it would act for every tenant with the definer's rights);
 * - a CREATE TABLE in the file with no matching ENABLE ROW LEVEL SECURITY;
 * - an INSERT/UPDATE/ALL policy that grants rows with no WITH CHECK, or a
 *   SELECT/UPDATE/DELETE/ALL policy without USING.
 *
 * The real-role half (USING/WITH CHECK exercised under the client and
 * maintenance roles) needs a live Postgres and lives in the migration replay
 * suite; this reviewer is the deterministic gate input.
 */
export type RlsReviewFinding =
  | { kind: 'DEFINER_UNSAFE_SEARCH_PATH'; name: string }
  | { kind: 'DEFINER_MISSING_SCOPE_ARGUMENT'; name: string }
  | { kind: 'TABLE_WITHOUT_RLS'; name: string }
  | { kind: 'POLICY_MISSING_WITH_CHECK'; name: string }
  | { kind: 'POLICY_MISSING_USING'; name: string };

const strip = (sql: string) =>
  sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');

function unquote(identifier: string): string {
  return identifier
    .split('.')
    .map((part) => part.replace(/^"|"$/g, ''))
    .join('.')
    .replace(/^public\./, '');
}

/** Split into statements, ignoring semicolons inside $$ bodies. */
export function splitStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inDollar = false;
  const text = strip(sql);
  for (let i = 0; i < text.length; i += 1) {
    if (text.startsWith('$$', i)) {
      inDollar = !inDollar;
      current += '$$';
      i += 1;
      continue;
    }
    if (text[i] === ';' && !inDollar) {
      if (current.trim()) statements.push(current.trim());
      current = '';
      continue;
    }
    current += text[i];
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

const SCOPE_ARG = /\b(p_|_)?(tenant_id|tenant|purpose|organization_id)\b/i;

function reviewFunction(stmt: string, findings: RlsReviewFinding[]): void {
  const header =
    /create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\(([^)]*)\)/i.exec(
      stmt,
    );
  if (!header || !/\bsecurity\s+definer\b/i.test(stmt)) return;
  const name = unquote(header[1]);
  // Only a search_path pinned outside the body counts (proconfig).
  const outside = stmt.replace(/\$\$[\s\S]*?\$\$/g, ' ');
  const path = /\bset\s+search_path\s*(?:=|to)\s*([^\n]+)/i.exec(outside);
  if (!path || /\$user|"\$user"/i.test(path[1])) {
    findings.push({ kind: 'DEFINER_UNSAFE_SEARCH_PATH', name });
  }
  if (!SCOPE_ARG.test(header[2])) {
    findings.push({ kind: 'DEFINER_MISSING_SCOPE_ARGUMENT', name });
  }
}

function reviewPolicy(stmt: string, findings: RlsReviewFinding[]): void {
  const match = /create\s+policy\s+("[^"]+"|\w+)\s+on\s+([\w."]+)/i.exec(stmt);
  if (!match) return;
  const name = `${unquote(match[2])}.${match[1].replace(/"/g, '')}`;
  const command = (
    /\bfor\s+(all|select|insert|update|delete)\b/i.exec(stmt)?.[1] ?? 'all'
  ).toLowerCase();
  const hasUsing = /\busing\s*\(/i.test(stmt);
  const hasCheck = /\bwith\s+check\s*\(/i.test(stmt);
  if (['insert', 'update', 'all'].includes(command) && !hasCheck) {
    // A FOR ALL/UPDATE policy without WITH CHECK reuses USING in Postgres;
    // the spec requires both to be stated so each is reviewed and tested.
    findings.push({ kind: 'POLICY_MISSING_WITH_CHECK', name });
  }
  if (['select', 'update', 'delete', 'all'].includes(command) && !hasUsing) {
    findings.push({ kind: 'POLICY_MISSING_USING', name });
  }
}

export function reviewMigrationSql(sql: string): RlsReviewFinding[] {
  const findings: RlsReviewFinding[] = [];
  const created = new Set<string>();
  const secured = new Set<string>();
  for (const stmt of splitStatements(sql)) {
    const table = /^create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."]+)/i.exec(
      stmt,
    );
    if (table) created.add(unquote(table[1]));
    const rls =
      /^alter\s+table\s+(?:only\s+)?([\w."]+)\s+enable\s+row\s+level\s+security/i.exec(
        stmt,
      );
    if (rls) secured.add(unquote(rls[1]));
    reviewFunction(stmt, findings);
    reviewPolicy(stmt, findings);
  }
  for (const name of created) {
    if (!secured.has(name)) findings.push({ kind: 'TABLE_WITHOUT_RLS', name });
  }
  return findings;
}
