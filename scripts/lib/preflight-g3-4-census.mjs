// PREFLIGHT G3.4 / INV-TENANCY-010: conservative source-bound query census.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import ts from 'typescript';
import { loadCatalogueEntries } from '../check-release-catalogue.mjs';
import { expectedColumns } from './pglite-whole-chain-replay.mjs';

export const ROOT = resolve(import.meta.dirname, '../..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

export function censusSources() {
  const models = expectedColumns(read('backend/prisma/schema.prisma')).models;
  const tables = new Map(models.map((m) => [m.table, m]));
  const inventory = JSON.parse(read('backend/operation-catalogue.json')).operations;
  const entries = loadCatalogueEntries(
    resolve(ROOT, 'backend/src/release-catalogue/release-catalogue.entries.ts')
  );
  const hits = new Map();
  const operations = [];
  const parsed = new Map();
  for (const entry of entries) {
    const routes = inventory.filter((r) => r.id === `backend:${entry.binding}`);
    assert.equal(routes.length, 1, entry.binding);
    const visited = new Set();
    const walk = (path) => {
      if (visited.has(path)) return;
      visited.add(path);
      if (parsed.has(path)) {
        const cached = parsed.get(path);
        for (const [table, line] of cached.notes) {
          if (!hits.has(table)) hits.set(table, new Map());
          const key = `${path}:${line}`;
          if (!hits.get(table).has(key)) hits.get(table).set(key, new Set());
          hits.get(table).get(key).add(entry.catalogue_operation_id);
        }
        for (const target of cached.imports) walk(target);
        return;
      }
      const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
      const cached = { notes: [], imports: [] };
      parsed.set(path, cached);
      const note = (table, line) => {
        if (!tables.has(table)) return;
        cached.notes.push([table, line]);
        if (!hits.has(table)) hits.set(table, new Map());
        const key = `${path}:${line}`;
        if (!hits.get(table).has(key)) hits.get(table).set(key, new Set());
        hits.get(table).get(key).add(entry.catalogue_operation_id);
      };
      const visit = (node) => {
        // Includes Prisma delegates, transaction delegates, nested relation keys,
        // and literal raw SQL. Deliberately over-approximates a whole controller's
        // import closure rather than claiming method-level data-flow precision.
        if (ts.isIdentifier(node))
          note(node.text, source.getLineAndCharacterOfPosition(node.pos).line + 1);
        if (
          ts.isStringLiteralLike(node) ||
          ts.isTemplateHead(node) ||
          ts.isTemplateMiddle(node) ||
          ts.isTemplateTail(node)
        ) {
          for (const m of node.text.matchAll(
            /\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+(?:public\.)?"?([a-z_][a-z0-9_]*)"?/gi
          )) {
            note(m[1], source.getLineAndCharacterOfPosition(node.pos).line + 1);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
      for (const stmt of source.statements) {
        if (
          !(ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) ||
          !stmt.moduleSpecifier
        )
          continue;
        const name = stmt.moduleSpecifier.text;
        if (!name.startsWith('.')) continue;
        const base = resolve(ROOT, dirname(path), name);
        const target = [base + '.ts', resolve(base, 'index.ts')].find(existsSync);
        assert.ok(target, `${path}: unresolved ${name}`);
        const rel = relative(ROOT, target);
        if (
          rel.endsWith('.module.ts') ||
          rel.endsWith('.spec.ts') ||
          rel === 'backend/src/prisma/prisma.service.ts'
        )
          continue;
        cached.imports.push(rel);
        walk(rel);
      }
    };
    walk(routes[0].source);
    operations.push({
      id: entry.catalogue_operation_id,
      binding: entry.binding,
      root: routes[0].source,
      sources: [...visited].sort(),
    });
  }
  const allow = JSON.parse(read('scripts/migration-rls-control-plane-allowlist.json'));
  const classes = new Map(allow.entries.map((r) => [r.table, r.class]));
  return {
    operations,
    tables: [...hits]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([table, refs]) => {
        const cols = tables.get(table).cols.map((c) => c.column);
        const scope = cols.includes('tenant_id')
          ? cols.includes('organization_id') || cols.includes('school_id')
            ? 'school-scoped'
            : 'tenant-scoped'
          : classes.get(table);
        assert.ok(scope, `unclassified ${table}`);
        const domain =
          /^(fee|finance|payment|invoice|credit|refund|aid|ledger|settlement|receipt|debt|collection|provider|bank|cash|manual|dispute|allocation)/.test(
            table
          )
            ? 'finance'
            : /^(academic|student|learner|enrol|grade|class|cohort|subject|assessment|attendance|transcript|result|term)/.test(
                  table
                )
              ? 'academic'
              : 'identity-platform';
        return {
          table,
          domain,
          scope,
          tenantColumn: cols.includes('tenant_id'),
          schoolColumn: cols.includes('organization_id')
            ? 'organization_id'
            : cols.includes('school_id')
              ? 'school_id'
              : null,
          references: [...refs].map(([source, ids]) => ({ source, operations: [...ids].sort() })),
        };
      }),
  };
}

export async function replayedCensus(db) {
  const census = censusSources();
  for (const row of census.tables) {
    const meta = await db.query(
      `SELECT relrowsecurity, relkind FROM pg_class WHERE oid = to_regclass($1)`,
      [`public.${row.table}`]
    );
    assert.equal(meta.rows.length, 1, `missing replayed table ${row.table}`);
    row.rls = meta.rows[0].relrowsecurity;
    row.kind = meta.rows[0].relkind;
    row.policies = (
      await db.query(
        `SELECT policyname, permissive, roles::text, cmd, qual, with_check FROM pg_policies WHERE schemaname='public' AND tablename=$1 ORDER BY policyname`,
        [row.table]
      )
    ).rows;
    row.grants = (
      await db.query(
        `SELECT grantee, privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name=$1 AND grantee IN ('anon','authenticated','PUBLIC','service_role') ORDER BY grantee, privilege_type`,
        [row.table]
      )
    ).rows;
  }
  return census;
}
