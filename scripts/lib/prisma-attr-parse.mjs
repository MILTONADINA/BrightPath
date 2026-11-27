// Argument-level parsing of Prisma attributes for scripts/lib/prisma-schema-drift.mjs.
// Quote- and bracket-aware, so nested parens such as `x(ops: raw("gin_trgm_ops"))` and
// `where: "a, b"` are never cut apart by a regex.

// Split on commas at depth 0 (outside "...", (...) and [...]).
export function splitTop(s) {
  const out = [];
  let depth = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== '\\') q = !q;
    if (!q) {
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Remove whitespace outside quoted strings.
export const squash = (s) => {
  let out = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== '\\') q = !q;
    if (q || !/\s/.test(c)) out += c;
  }
  return out;
};

// All `@name(args)` / `@@name(args)` attributes in a string: [{ name, args, raw }].
// `name` keeps dots (db.VarChar); `args` is null when there are no parens.
export function extractAttrs(s) {
  const out = [];
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== '\\') { q = !q; continue; }
    if (q || c !== '@') continue;
    const start = i;
    let j = i + 1;
    if (s[j] === '@') j++;
    const m = s.slice(j).match(/^[\w.]+/);
    if (!m) continue;
    const name = m[0];
    j += name.length;
    let args = null;
    if (s[j] === '(') {
      let depth = 0, qq = false;
      const from = j + 1;
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === '"' && s[j - 1] !== '\\') qq = !qq;
        else if (!qq && d === '(') depth++;
        else if (!qq && d === ')' && --depth === 0) break;
      }
      args = s.slice(from, j);
      j++;
    }
    out.push({ name, args, raw: s.slice(start, j) });
    i = j - 1;
  }
  return out;
}

// Collapse whitespace runs to one space OUTSIDE "..." only, then trim: a default, `where:`
// predicate or dbgenerated() body that differs in inner whitespace is a real difference.
export const collapse = (s) => {
  let out = '', q = false, ws = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== '\\') q = !q;
    if (!q && /\s/.test(c)) { ws = true; continue; }
    if (ws) { out += ' '; ws = false; }
    out += c;
  }
  return out.trim();
};

// Remove the named TOP-LEVEL attributes and nothing else. Quote-aware, so attribute text
// that merely appears inside a quoted argument (a default such as "@db.Text", a
// dbgenerated cast such as `'@db.Text'::text` or "@updatedAt") is never touched.
export const stripAttrs = (s, names) => {
  let out = '', i = 0, q = false;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== '\\') q = !q;
    if (q || c !== '@') { out += c; i++; continue; }
    const start = i;
    let j = i + 1;
    if (s[j] === '@') j++;
    const m = s.slice(j).match(/^[\w.]+/);
    if (m) {
      j += m[0].length;
      if (s[j] === '(') {
        let depth = 0, qq = false;
        for (; j < s.length; j++) {
          const d = s[j];
          if (d === '"' && s[j - 1] !== '\\') qq = !qq;
          else if (!qq && d === '(') depth++;
          else if (!qq && d === ')' && --depth === 0) break;
        }
        j++;
      }
      if (names.includes(m[0])) { i = j; continue; }
    }
    out += s.slice(start, j);
    i = j;
  }
  return collapse(out);
};

const named = (arg) => arg.match(/^(\w+)\s*:\s*([\s\S]*)$/);

// Options of one column reference or of a field-level @id/@unique: sort, length, ops,
// clustered ... `map`/`name` (constraint and client names) are dropped; defaults
// (sort: Asc, clustered: false) are dropped because Prisma omits them.
export function normOpts(argsStr) {
  const parts = [];
  for (const a of splitTop(argsStr ?? '')) {
    const m = named(a);
    if (!m) continue;
    const k = m[1], v = squash(m[2]);
    if (k === 'map' || k === 'name') continue;
    if ((k === 'sort' && v === 'Asc') || (k === 'clustered' && v === 'false')) continue;
    parts.push(`${k}: ${v}`);
  }
  return parts.sort().join(', ');
}

// `[a, b(sort: Desc), c(ops: raw("x"))]` -> `a,b(sort: Desc),c(ops: raw("x"))`
// `renames` maps a Prisma field name to its database column name (field-level @map).
export function colList(listStr, renames) {
  const inner = listStr.trim().replace(/^\[/, '').replace(/\]$/, '');
  return splitTop(inner).map((c) => {
    const m = c.match(/^(\w+)\s*(?:\(([\s\S]*)\))?$/);
    if (!m) return squash(c);
    const name = renames?.get(m[1]) ?? m[1];
    const o = normOpts(m[2]);
    return o ? `${name}(${o})` : name;
  }).join(',');
}

// Canonical key for @@index/@@unique/@@id (and any other model-level attribute with a
// field list): `@@index([a,b(sort: Desc)], type: Gin, where: "x")`. Every named
// argument is kept except map/name; BTree and Asc/false defaults are dropped.
export function indexKey(attrName, argsStr, renames) {
  const args = splitTop(argsStr ?? '');
  let list = null;
  const extras = [];
  for (const a of args) {
    const m = named(a);
    if (!m) { if (list === null) list = a; continue; }
    const [, k, vRaw] = m;
    const v = vRaw.trim();
    if (k === 'fields') list = v;
    else if (k === 'map' || k === 'name') continue;
    else if (k === 'type' && v.toLowerCase() === 'btree') continue;
    else if (k === 'clustered' && v === 'false') continue;
    else extras.push(`${k}: ${k === 'where' ? v : squash(v)}`);
  }
  extras.sort();
  return `@@${attrName}([${colList(list ?? '[]', renames)}]${extras.map((e) => `, ${e}`).join('')})`;
}
