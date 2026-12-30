/**
 * Ordered-migration facts for the feature 14 persistence-contract gate
 * (US-14.1, FR-001, FR-014). Replays statically visible column DDL of
 * supabase/migrations in filename order and reads the closed scope-class
 * declarations that migration headers carry. Pure: callers pass file text.
 *
 * Only `public` tables are tracked. A dynamically built statement (inside a
 * dollar-quoted body or EXECUTE) is invisible here by design: the RLS lint
 * (scripts/check-migration-rls.mjs) already refuses dynamic table DDL.
 */

import { SCOPE_CLASSES } from '../graph-domain-persistence-policy-helper';

export interface MigrationFile {
  name: string;
  text: string;
}

const CONSTRAINT_HEADS =
  /^(constraint|primary\s+key|unique|check|foreign\s+key|exclude|like)\b/i;

function stripSqlNoise(text: string): string {
  return text
    .replace(/\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/g, "''")
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/'(?:[^']|'')*'/g, "''");
}

function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === separator && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

function ident(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith('"')
    ? trimmed.replace(/"/g, '')
    : trimmed.toLowerCase();
}

/** `public.x`, `"public"."x"` or bare `x` -> `x`; another schema -> null. */
export function publicTableName(qualified: string): string | null {
  const parts = qualified.trim().split('.').map(ident);
  if (parts.length === 1) return parts[0];
  return parts[0] === 'public' ? parts[parts.length - 1] : null;
}

const NAME = '((?:"[^"]+"|\\w+)(?:\\.(?:"[^"]+"|\\w+))?)';

function applyAlter(
  tables: Map<string, string[]>,
  table: string,
  actions: string,
): void {
  const renameTable = new RegExp(`^rename\\s+to\\s+${NAME}$`, 'is').exec(
    actions,
  );
  if (renameTable) {
    const columns = tables.get(table);
    tables.delete(table);
    if (columns) tables.set(ident(renameTable[1]), columns);
    return;
  }
  const columns = tables.get(table);
  if (!columns) return;
  for (const action of splitTopLevel(actions, ',')) {
    const add =
      /^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?("[^"]+"|\w+)/i.exec(
        action,
      );
    if (add && !CONSTRAINT_HEADS.test(action.replace(/^add\s+/i, ''))) {
      const column = ident(add[1]);
      if (!columns.includes(column)) columns.push(column);
      continue;
    }
    const drop = /^drop\s+(?:column\s+)?(?:if\s+exists\s+)?("[^"]+"|\w+)/i.exec(
      action,
    );
    if (drop && !/^drop\s+constraint\b/i.test(action)) {
      const column = ident(drop[1]);
      const at = columns.indexOf(column);
      if (at !== -1) columns.splice(at, 1);
      continue;
    }
    const rename =
      /^rename\s+(?:column\s+)?("[^"]+"|\w+)\s+to\s+("[^"]+"|\w+)$/i.exec(
        action,
      );
    if (rename) {
      const at = columns.indexOf(ident(rename[1]));
      if (at !== -1) columns[at] = ident(rename[2]);
    }
  }
}

/** Replay CREATE / ALTER / DROP TABLE column DDL in filename order. */
export function replayMigrationColumns(
  files: readonly MigrationFile[],
): Map<string, string[]> {
  const tables = new Map<string, string[]>();
  const ordered = [...files].sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const file of ordered) {
    for (const raw of splitTopLevel(stripSqlNoise(file.text), ';')) {
      const statement = raw.replace(/\s+/g, ' ').trim();
      const create = new RegExp(
        `^create\\s+(?:unlogged\\s+)?table\\s+(if\\s+not\\s+exists\\s+)?${NAME}\\s*\\((.*)\\)`,
        'is',
      ).exec(statement);
      if (create) {
        const table = publicTableName(create[2]);
        if (table === null) continue;
        if (create[1] && tables.has(table)) continue;
        const columns = splitTopLevel(create[3], ',')
          .filter((element) => !CONSTRAINT_HEADS.test(element))
          .map((element) => ident(element.split(/\s+/)[0]));
        tables.set(table, columns);
        continue;
      }
      const alter = new RegExp(
        `^alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:only\\s+)?${NAME}\\s+(.*)$`,
        'is',
      ).exec(statement);
      if (alter) {
        const table = publicTableName(alter[1]);
        if (table !== null) applyAlter(tables, table, alter[2]);
        continue;
      }
      const drop =
        /^drop\s+table\s+(?:if\s+exists\s+)?(.*?)(?:\s+(?:cascade|restrict))?$/is.exec(
          statement,
        );
      if (drop) {
        for (const name of splitTopLevel(drop[1], ',')) {
          const table = publicTableName(name);
          if (table !== null) tables.delete(table);
        }
      }
    }
  }
  return tables;
}

export interface ScopeClassDeclaration {
  table: string;
  declaredClass: string;
  owner: string | null;
  file: string;
}

/**
 * Header syntax (feature 14 migration 20261110124419_14_domain_persistence.sql):
 *
 *   -- Scope classes (...):
 *   --   <table>   <CLASS>   owner: <owner>; <notes>
 *
 * The block ends at the first bare `--` line or non-comment line. A later
 * migration's declaration for the same table supersedes an earlier one. An
 * uppercase word that is not a ScopeClass is kept verbatim so the scope check
 * can reject it as UNKNOWN_SCOPE_CLASS instead of silently ignoring it.
 */
export function parseScopeClassDeclarations(
  files: readonly MigrationFile[],
): Map<string, ScopeClassDeclaration> {
  const declarations = new Map<string, ScopeClassDeclaration>();
  const ordered = [...files].sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const file of ordered) {
    let inBlock = false;
    for (const line of file.text.split('\n')) {
      if (/^--\s*Scope classes\b/i.test(line)) {
        inBlock = true;
        continue;
      }
      if (!inBlock) continue;
      if (!line.startsWith('--') || /^--\s*$/.test(line)) {
        inBlock = false;
        continue;
      }
      const entry = /^--\s+([a-z_][a-z0-9_]*)\s+([A-Z][A-Z_]*)\b(.*)$/.exec(
        line,
      );
      if (!entry) continue;
      const owner = /owner:\s*([^;]+)/i.exec(entry[3]);
      declarations.set(entry[1], {
        table: entry[1],
        declaredClass: entry[2],
        owner: owner ? owner[1].trim() : null,
        file: file.name,
      });
    }
  }
  return declarations;
}

export function isKnownScopeClass(value: string): boolean {
  return (SCOPE_CLASSES as readonly string[]).includes(value);
}
