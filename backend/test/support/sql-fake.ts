import { Prisma } from '@prisma/client';

/**
 * A tiny SQL evaluator for test doubles — INV-VERIFY-023.
 *
 * Why this exists
 * ---------------
 * Several of this codebase's most load-bearing decisions ARE SQL predicates:
 * the paid-AI daily cap is the WHERE clause of a guarded UPDATE, the
 * brute-force block is `WHERE hit.count > $limit` inside a CTE. The unit tests
 * for those subjects stubbed `$executeRaw`/`$queryRaw` with a fake that
 * re-implemented the predicate in JavaScript — `if (count < limit) …`,
 * `if (count > 3) …`. The mock then decided the verdict the assertions read,
 * so the statement itself had NO behavioural coverage: flipping `<` to `<=`,
 * or `> ${limit}` to `> ${limit} + 10`, left every test green while a tenant
 * billed an extra paid Anthropic call a day and every auth bucket allowed ten
 * extra attempts before blocking.
 *
 * The contract here is the opposite one: **a fake may own plumbing (rows,
 * upsert bookkeeping) but never a decision — every predicate and every stored
 * value is EVALUATED from the statement the subject actually built**, binds
 * included. A statement this evaluator does not understand throws rather than
 * being silently approximated, so a mutation can only turn a test red.
 *
 * Deliberately small: it understands exactly the constructs those statements
 * use. It is not a database.
 */

type Tok =
  | { k: 'word'; v: string }
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'op'; v: string }
  | { k: 'bind'; v: unknown };

const OPERATORS = [
  '->>',
  '->',
  '||',
  '::',
  '<=',
  '>=',
  '<>',
  '!=',
  '=',
  '<',
  '>',
  '+',
  '-',
  '*',
  '/',
  '(',
  ')',
  ',',
  ';',
];

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)*/;
const NUMBER = /^\d+(?:\.\d+)?/;

/** Tokenise one literal fragment of the template. */
function tokenizeFragment(text: string, out: Tok[]): void {
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    if (/^\s/.test(rest)) {
      i += 1;
      continue;
    }
    if (rest.startsWith('--')) {
      const nl = rest.indexOf('\n');
      i += nl === -1 ? rest.length : nl;
      continue;
    }
    if (rest[0] === "'") {
      let j = 1;
      let value = '';
      for (;;) {
        if (j >= rest.length) throw new Error(`unterminated string: ${rest}`);
        if (rest[j] === "'") {
          if (rest[j + 1] === "'") {
            value += "'";
            j += 2;
            continue;
          }
          j += 1;
          break;
        }
        value += rest[j];
        j += 1;
      }
      out.push({ k: 'str', v: value });
      i += j;
      continue;
    }
    const num = NUMBER.exec(rest);
    if (num) {
      out.push({ k: 'num', v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const ident = IDENT.exec(rest);
    if (ident) {
      out.push({ k: 'word', v: ident[0] });
      i += ident[0].length;
      continue;
    }
    const op = OPERATORS.find((o) => rest.startsWith(o));
    if (op) {
      out.push({ k: 'op', v: op });
      i += op.length;
      continue;
    }
    throw new Error(`sql-fake: cannot tokenise "${rest.slice(0, 24)}"`);
  }
}

/** Tokens of a Prisma.Sql, with every bind kept as its real JS value. */
export function tokenize(sql: Prisma.Sql): Tok[] {
  const out: Tok[] = [];
  const strings = sql.strings;
  const values = sql.values;
  strings.forEach((fragment, index) => {
    tokenizeFragment(fragment, out);
    if (index < values.length) out.push({ k: 'bind', v: values[index] });
  });
  return out;
}

function scalarText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  if (value === null || value === undefined) return String(value);
  return JSON.stringify(value) ?? '<unserializable>';
}

export interface SqlEnv {
  /** Column values visible to the expression (`settings`, `hit.count`, …). */
  columns?: Record<string, unknown>;
  /** `EXISTS (SELECT … FROM <cte>)` answers, keyed by the relation name. */
  exists?: Record<string, boolean>;
  /** `now()` / `clock_timestamp()`. */
  now?: Date;
}

const isWord = (t: Tok | undefined, w: string): boolean =>
  !!t && t.k === 'word' && t.v.toUpperCase() === w;

const isOp = (t: Tok | undefined, o: string): boolean =>
  !!t && t.k === 'op' && t.v === o;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** SQL three-valued logic: null means "unknown", and only `true` matches. */
type Bool3 = boolean | null;

function and3(a: Bool3, b: Bool3): Bool3 {
  if (a === false || b === false) return false;
  if (a === null || b === null) return null;
  return true;
}

function or3(a: Bool3, b: Bool3): Bool3 {
  if (a === true || b === true) return true;
  if (a === null || b === null) return null;
  return false;
}

function compare(op: string, left: unknown, right: unknown): Bool3 {
  if (left === null || left === undefined) return null;
  if (right === null || right === undefined) return null;
  const l = left instanceof Date ? left.getTime() : left;
  const r = right instanceof Date ? right.getTime() : right;
  switch (op) {
    case '=':
      return l === r;
    case '<>':
    case '!=':
      return l !== r;
    case '<':
      return (l as number) < (r as number);
    case '<=':
      return (l as number) <= (r as number);
    case '>':
      return (l as number) > (r as number);
    case '>=':
      return (l as number) >= (r as number);
    default:
      throw new Error(`sql-fake: unsupported comparison "${op}"`);
  }
}

function distinct(left: unknown, right: unknown): boolean {
  const nl = left === null || left === undefined;
  const nr = right === null || right === undefined;
  if (nl || nr) return nl !== nr;
  const l = left instanceof Date ? left.getTime() : left;
  const r = right instanceof Date ? right.getTime() : right;
  return l !== r;
}

function cast(value: unknown, type: string): unknown {
  if (value === null || value === undefined) return null;
  switch (type.toLowerCase()) {
    case 'int':
    case 'integer':
    case 'int4':
    case 'int8':
    case 'bigint':
    case 'numeric':
      return Number(value);
    case 'text':
    case 'varchar':
      return scalarText(value);
    case 'jsonb':
    case 'json':
      return typeof value === 'string' ? JSON.parse(value) : value;
    case 'uuid':
    case 'date':
    case 'timestamptz':
    case 'timestamp':
      return value;
    default:
      throw new Error(`sql-fake: unsupported cast "::${type}"`);
  }
}

/** Recursive-descent evaluator over the token stream. */
class Evaluator {
  private i = 0;

  constructor(
    private readonly toks: Tok[],
    private readonly env: SqlEnv,
  ) {}

  static value(toks: Tok[], env: SqlEnv): unknown {
    const e = new Evaluator(toks, env);
    const v = e.or();
    if (e.i !== toks.length) {
      throw new Error(
        `sql-fake: trailing tokens at ${e.i}/${toks.length} (${JSON.stringify(toks[e.i])})`,
      );
    }
    return v;
  }

  private peek(): Tok | undefined {
    return this.toks[this.i];
  }

  private takeWord(w: string): boolean {
    if (isWord(this.peek(), w)) {
      this.i += 1;
      return true;
    }
    return false;
  }

  private or(): unknown {
    let left = this.and();
    while (this.takeWord('OR')) {
      left = or3(left as Bool3, this.and() as Bool3);
    }
    return left;
  }

  private and(): unknown {
    let left = this.not();
    while (this.takeWord('AND')) {
      left = and3(left as Bool3, this.not() as Bool3);
    }
    return left;
  }

  private not(): unknown {
    if (this.takeWord('NOT')) {
      const v = this.not() as Bool3;
      return v === null ? null : !v;
    }
    return this.comparison();
  }

  private comparison(): unknown {
    const left = this.concat();
    const t = this.peek();
    if (
      t &&
      t.k === 'op' &&
      ['=', '<>', '!=', '<', '<=', '>', '>='].includes(t.v)
    ) {
      this.i += 1;
      return compare(t.v, left, this.concat());
    }
    if (isWord(t, 'IS')) {
      this.i += 1;
      const negated = this.takeWord('NOT');
      if (this.takeWord('NULL')) {
        const isNull = left === null || left === undefined;
        return negated ? !isNull : isNull;
      }
      if (this.takeWord('DISTINCT')) {
        if (!this.takeWord('FROM')) {
          throw new Error('sql-fake: expected FROM after IS DISTINCT');
        }
        const d = distinct(left, this.concat());
        return negated ? !d : d;
      }
      throw new Error('sql-fake: unsupported IS predicate');
    }
    return left;
  }

  private concat(): unknown {
    let left = this.additive();
    while (isOp(this.peek(), '||')) {
      this.i += 1;
      const right = this.additive();
      if (isPlainObject(left) && isPlainObject(right)) {
        left = { ...left, ...right };
      } else if (left === null || right === null) {
        left = null;
      } else {
        left = scalarText(left) + scalarText(right);
      }
    }
    return left;
  }

  private additive(): unknown {
    let left = this.postfix();
    for (;;) {
      const t = this.peek();
      if (!t || t.k !== 'op' || (t.v !== '+' && t.v !== '-' && t.v !== '*')) {
        return left;
      }
      this.i += 1;
      const right = this.postfix();
      if (left === null || right === null) {
        left = null;
      } else if (left instanceof Date) {
        left = new Date(
          left.getTime() + Number(right) * (t.v === '-' ? -1 : 1),
        );
      } else if (t.v === '+') {
        left = Number(left) + Number(right);
      } else if (t.v === '-') {
        left = Number(left) - Number(right);
      } else {
        left = Number(left) * Number(right);
      }
    }
  }

  /** A primary with its casts — the operand of a left-associative `->`. */
  private castable(): unknown {
    let value = this.primary();
    while (isOp(this.peek(), '::')) {
      this.i += 1;
      const type = this.peek();
      if (!type || type.k !== 'word') throw new Error('sql-fake: bad cast');
      this.i += 1;
      value = cast(value, type.v);
    }
    return value;
  }

  private postfix(): unknown {
    let value = this.castable();
    for (;;) {
      const t = this.peek();
      if (isOp(t, '::')) {
        this.i += 1;
        const type = this.peek();
        if (!type || type.k !== 'word') throw new Error('sql-fake: bad cast');
        this.i += 1;
        value = cast(value, type.v);
        continue;
      }
      if (isOp(t, '->') || isOp(t, '->>')) {
        this.i += 1;
        const key = this.castable();
        const child = isPlainObject(value)
          ? (value[String(key)] ?? null)
          : null;
        if ((t as { v: string }).v === '->') {
          value = child;
        } else if (child === null || child === undefined) {
          value = null;
        } else {
          value = isPlainObject(child)
            ? JSON.stringify(child)
            : scalarText(child);
        }
        continue;
      }
      return value;
    }
  }

  private args(): unknown[] {
    if (!isOp(this.peek(), '(')) throw new Error('sql-fake: expected (');
    this.i += 1;
    const out: unknown[] = [];
    if (isOp(this.peek(), ')')) {
      this.i += 1;
      return out;
    }
    for (;;) {
      out.push(this.or());
      if (isOp(this.peek(), ',')) {
        this.i += 1;
        continue;
      }
      if (isOp(this.peek(), ')')) {
        this.i += 1;
        return out;
      }
      throw new Error('sql-fake: bad argument list');
    }
  }

  /** `EXISTS (SELECT … FROM <relation> …)` — answered from `env.exists`. */
  private exists(): boolean {
    if (!isOp(this.peek(), '('))
      throw new Error('sql-fake: expected ( after EXISTS');
    let depth = 0;
    let relation: string | null = null;
    for (; this.i < this.toks.length; this.i += 1) {
      const t = this.toks[this.i];
      if (isOp(t, '(')) depth += 1;
      else if (isOp(t, ')')) {
        depth -= 1;
        if (depth === 0) {
          this.i += 1;
          break;
        }
      } else if (isWord(t, 'FROM') && relation === null) {
        const next = this.toks[this.i + 1];
        if (next?.k === 'word') relation = next.v;
      }
    }
    if (!relation) throw new Error('sql-fake: EXISTS without a FROM relation');
    const answer = this.env.exists?.[relation];
    if (answer === undefined) {
      throw new Error(`sql-fake: no EXISTS answer supplied for "${relation}"`);
    }
    return answer;
  }

  private caseExpr(): unknown {
    for (;;) {
      if (this.takeWord('WHEN')) {
        const cond = this.or();
        if (!this.takeWord('THEN'))
          throw new Error('sql-fake: CASE without THEN');
        const value = this.or();
        if (cond === true) {
          // Consume the rest of the CASE without evaluating it.
          let depth = 0;
          while (this.i < this.toks.length) {
            const t = this.toks[this.i];
            if (isWord(t, 'CASE')) depth += 1;
            if (isWord(t, 'END')) {
              if (depth === 0) {
                this.i += 1;
                return value;
              }
              depth -= 1;
            }
            this.i += 1;
          }
          throw new Error('sql-fake: CASE without END');
        }
        continue;
      }
      if (this.takeWord('ELSE')) {
        const value = this.or();
        if (!this.takeWord('END'))
          throw new Error('sql-fake: CASE without END');
        return value;
      }
      if (this.takeWord('END')) return null;
      throw new Error('sql-fake: malformed CASE');
    }
  }

  private call(name: string): unknown {
    const fn = name.toLowerCase();
    if (fn === 'now' || fn === 'clock_timestamp') {
      this.args();
      return this.env.now ?? new Date();
    }
    const args = this.args();
    switch (fn) {
      case 'coalesce':
        return args.find((a) => a !== null && a !== undefined) ?? null;
      case 'jsonb_build_object': {
        const obj: Record<string, unknown> = {};
        for (let n = 0; n < args.length; n += 2) {
          obj[String(args[n])] = args[n + 1] ?? null;
        }
        return obj;
      }
      case 'greatest':
        return args.reduce((a, b) => (compare('>', a, b) === true ? a : b));
      case 'least':
        return args.reduce((a, b) => (compare('<', a, b) === true ? a : b));
      default:
        throw new Error(`sql-fake: unsupported function "${name}"`);
    }
  }

  private primary(): unknown {
    const t = this.peek();
    if (!t) throw new Error('sql-fake: unexpected end of expression');
    if (t.k === 'bind' || t.k === 'num' || t.k === 'str') {
      this.i += 1;
      return t.v;
    }
    if (isOp(t, '(')) {
      this.i += 1;
      const v = this.or();
      if (!isOp(this.peek(), ')')) throw new Error('sql-fake: expected )');
      this.i += 1;
      return v;
    }
    if (t.k === 'word') {
      const upper = t.v.toUpperCase();
      if (upper === 'NULL') {
        this.i += 1;
        return null;
      }
      if (upper === 'TRUE' || upper === 'FALSE') {
        this.i += 1;
        return upper === 'TRUE';
      }
      if (upper === 'CASE') {
        this.i += 1;
        return this.caseExpr();
      }
      if (upper === 'EXISTS') {
        this.i += 1;
        return this.exists();
      }
      if (upper === 'INTERVAL') {
        this.i += 1;
        const literal = this.peek();
        if (!literal || literal.k !== 'str') {
          throw new Error('sql-fake: INTERVAL without a literal');
        }
        this.i += 1;
        return intervalMs(literal.v);
      }
      this.i += 1;
      if (isOp(this.peek(), '(')) return this.call(t.v);
      const columns = this.env.columns ?? {};
      if (!(t.v in columns)) {
        throw new Error(`sql-fake: no value supplied for column "${t.v}"`);
      }
      return columns[t.v];
    }
    throw new Error(`sql-fake: unexpected token ${JSON.stringify(t)}`);
  }
}

const INTERVAL_UNITS: Record<string, number> = {
  millisecond: 1,
  milliseconds: 1,
  second: 1_000,
  seconds: 1_000,
  minute: 60_000,
  minutes: 60_000,
  hour: 3_600_000,
  hours: 3_600_000,
  day: 86_400_000,
  days: 86_400_000,
};

function intervalMs(literal: string): number {
  const m = /^(\d+(?:\.\d+)?)\s+([a-z]+)$/i.exec(literal.trim());
  if (!m || !(m[2].toLowerCase() in INTERVAL_UNITS)) {
    throw new Error(`sql-fake: unsupported interval "${literal}"`);
  }
  return Number(m[1]) * INTERVAL_UNITS[m[2].toLowerCase()];
}

/** Evaluate a token slice as a value. */
export function evalTokens(toks: Tok[], env: SqlEnv = {}): unknown {
  return Evaluator.value(toks, env);
}

/** Evaluate a token slice as a WHERE predicate (SQL null ⇒ no match). */
export function evalPredicate(toks: Tok[], env: SqlEnv = {}): boolean {
  return evalTokens(toks, env) === true;
}

/** Index of a top-level keyword, ignoring anything inside parentheses. */
function indexOfWord(toks: Tok[], word: string, from = 0, until = -1): number {
  let depth = 0;
  const end = until === -1 ? toks.length : until;
  for (let i = from; i < end; i += 1) {
    const t = toks[i];
    if (isOp(t, '(')) depth += 1;
    else if (isOp(t, ')')) depth -= 1;
    else if (depth === 0 && isWord(t, word)) return i;
  }
  return -1;
}

const CLAUSE_TERMINATORS = [
  'ON',
  'RETURNING',
  'ORDER',
  'GROUP',
  'LIMIT',
  'UNION',
  'FOR',
];

/** The token body of `WITH … <cte> AS ( … )`. */
export function cteBodyTokens(sql: Prisma.Sql, cte: string): Tok[] {
  const toks = tokenize(sql);
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i];
    if (t.k !== 'word' || t.v !== cte) continue;
    if (!isWord(toks[i + 1], 'AS')) continue;
    let open = i + 2;
    while (open < toks.length && !isOp(toks[open], '(')) {
      // MATERIALIZED / NOT MATERIALIZED sit between AS and the body.
      if (toks[open].k !== 'word') break;
      open += 1;
    }
    if (!isOp(toks[open], '(')) continue;
    let depth = 0;
    let close = -1;
    for (let j = open; j < toks.length; j += 1) {
      if (isOp(toks[j], '(')) depth += 1;
      else if (isOp(toks[j], ')')) {
        depth -= 1;
        if (depth === 0) {
          close = j;
          break;
        }
      }
    }
    if (close === -1) throw new Error(`sql-fake: unterminated CTE "${cte}"`);
    return toks.slice(open + 1, close);
  }
  throw new Error(`sql-fake: no CTE named "${cte}"`);
}

/** Split a token run on its top-level commas. */
function splitTopLevel(toks: Tok[]): Tok[][] {
  const parts: Tok[][] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= toks.length; i += 1) {
    const t = toks[i];
    if (i === toks.length || (depth === 0 && isOp(t, ','))) {
      if (i > start) parts.push(toks.slice(start, i));
      start = i + 1;
      continue;
    }
    if (isOp(t, '(')) depth += 1;
    else if (isOp(t, ')')) depth -= 1;
  }
  return parts;
}

/** Drop a trailing `AS alias`. */
function withoutAlias(toks: Tok[]): Tok[] {
  const at = indexOfWord(toks, 'AS');
  return at === -1 ? toks : toks.slice(0, at);
}

/**
 * The WHERE predicate of a named CTE, as tokens.
 *
 * Used where a decision lives inside `WITH … AS ( … WHERE <predicate> … )`:
 * the fake evaluates THIS, so a change to the predicate or to what it is bound
 * against changes the fake's verdict.
 */
export function cteWhereTokens(sql: Prisma.Sql, cte: string): Tok[] {
  const body = cteBodyTokens(sql, cte);
  const where = indexOfWord(body, 'WHERE');
  if (where === -1) throw new Error(`sql-fake: CTE "${cte}" has no WHERE`);
  let end = body.length;
  for (const stop of CLAUSE_TERMINATORS) {
    const at = indexOfWord(body, stop, where + 1);
    if (at !== -1 && at < end) end = at;
  }
  return body.slice(where + 1, end);
}

/** The evaluated SELECT list of a named CTE (aliases dropped). */
export function cteSelectValues(
  sql: Prisma.Sql,
  cte: string,
  env: SqlEnv = {},
): unknown[] {
  const body = cteBodyTokens(sql, cte);
  const select = indexOfWord(body, 'SELECT');
  if (select === -1) throw new Error(`sql-fake: CTE "${cte}" has no SELECT`);
  const from = indexOfWord(body, 'FROM', select + 1);
  const list = body.slice(select + 1, from === -1 ? body.length : from);
  return splitTopLevel(list).map((part) => evalTokens(withoutAlias(part), env));
}

/**
 * The evaluated `ON CONFLICT … DO UPDATE SET` assignments of a named CTE.
 * `env.columns` must supply both sides (`public.rate_limit.count`,
 * `EXCLUDED.count`, …) so the merge rule itself comes from the statement.
 */
export function cteConflictAssignments(
  sql: Prisma.Sql,
  cte: string,
  env: SqlEnv = {},
): Record<string, unknown> {
  const body = cteBodyTokens(sql, cte);
  const doAt = indexOfWord(body, 'DO');
  if (doAt === -1 || !isWord(body[doAt + 1], 'UPDATE')) {
    throw new Error(`sql-fake: CTE "${cte}" has no DO UPDATE`);
  }
  if (!isWord(body[doAt + 2], 'SET')) {
    throw new Error(`sql-fake: malformed DO UPDATE in "${cte}"`);
  }
  let end = body.length;
  const returning = indexOfWord(body, 'RETURNING', doAt + 3);
  if (returning !== -1) end = returning;
  const out: Record<string, unknown> = {};
  for (const part of splitTopLevel(body.slice(doAt + 3, end))) {
    const column = part[0];
    if (column.k !== 'word' || !isOp(part[1], '=')) {
      throw new Error(`sql-fake: malformed DO UPDATE assignment in "${cte}"`);
    }
    out[column.v] = evalTokens(part.slice(2), env);
  }
  return out;
}

/** Row of a generic `tenant_id` / `setting_category` / `settings` KV table. */
export interface KvRow {
  tenant_id: string;
  setting_category: string;
  settings: Record<string, unknown> | null;
  created_at?: Date | null;
  updated_at?: Date | null;
}

function rowColumns(row: KvRow): Record<string, unknown> {
  return {
    tenant_id: row.tenant_id,
    setting_category: row.setting_category,
    settings: row.settings,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

/**
 * Execute an UPDATE or an `INSERT … ON CONFLICT DO NOTHING` against an
 * in-memory KV table, returning the affected-row count `$executeRaw` returns.
 *
 * Every predicate and every stored value comes from the STATEMENT: the guard,
 * the CASE arms, the jsonb it builds. Nothing about the subject's rules is
 * re-stated here.
 */
export function runKvStatement(
  sql: Prisma.Sql,
  rows: KvRow[],
  now: Date = new Date(),
): number {
  const toks = tokenize(sql);
  if (isWord(toks[0], 'UPDATE')) return runUpdate(toks, rows, now);
  if (isWord(toks[0], 'INSERT')) return runInsert(toks, rows, now);
  throw new Error('sql-fake: only UPDATE / INSERT statements are supported');
}

function runUpdate(toks: Tok[], rows: KvRow[], now: Date): number {
  const set = indexOfWord(toks, 'SET');
  const where = indexOfWord(toks, 'WHERE', set + 1);
  if (set === -1 || where === -1) {
    throw new Error('sql-fake: UPDATE needs both SET and WHERE');
  }
  const assignments: { column: string; expr: Tok[] }[] = [];
  let cursor = set + 1;
  while (cursor < where) {
    const column = toks[cursor];
    if (column.k !== 'word' || !isOp(toks[cursor + 1], '=')) {
      throw new Error('sql-fake: malformed SET assignment');
    }
    let depth = 0;
    let end = cursor + 2;
    while (end < where) {
      const t = toks[end];
      if (isOp(t, '(')) depth += 1;
      else if (isOp(t, ')')) depth -= 1;
      else if (depth === 0 && isOp(t, ',')) break;
      else if (isWord(t, 'CASE')) depth += 1;
      else if (isWord(t, 'END')) depth -= 1;
      end += 1;
    }
    assignments.push({ column: column.v, expr: toks.slice(cursor + 2, end) });
    cursor = end + 1;
  }
  const predicate = toks.slice(where + 1);
  let affected = 0;
  for (const row of rows) {
    const env: SqlEnv = { columns: rowColumns(row), now };
    if (!evalPredicate(predicate, env)) continue;
    const next = assignments.map((a) => ({
      column: a.column,
      value: evalTokens(a.expr, env),
    }));
    for (const { column, value } of next) {
      if (column === 'settings') {
        row.settings = value as Record<string, unknown> | null;
      } else if (column === 'updated_at') {
        row.updated_at = value as Date;
      } else {
        throw new Error(`sql-fake: unsupported SET target "${column}"`);
      }
    }
    affected += 1;
  }
  return affected;
}

function runInsert(toks: Tok[], rows: KvRow[], now: Date): number {
  const open = toks.findIndex((t) => isOp(t, '('));
  let depth = 0;
  let close = -1;
  for (let i = open; i < toks.length; i += 1) {
    if (isOp(toks[i], '(')) depth += 1;
    else if (isOp(toks[i], ')')) {
      depth -= 1;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  const columns = toks
    .slice(open + 1, close)
    .filter((t) => t.k === 'word')
    .map((t) => (t as { v: string }).v);
  const valuesAt = indexOfWord(toks, 'VALUES', close + 1);
  if (valuesAt === -1) throw new Error('sql-fake: INSERT without VALUES');
  const valuesOpen = valuesAt + 1;
  depth = 0;
  let valuesClose = -1;
  for (let i = valuesOpen; i < toks.length; i += 1) {
    if (isOp(toks[i], '(')) depth += 1;
    else if (isOp(toks[i], ')')) {
      depth -= 1;
      if (depth === 0) {
        valuesClose = i;
        break;
      }
    }
  }
  const env: SqlEnv = { columns: {}, now };
  const body = toks.slice(valuesOpen + 1, valuesClose);
  const values: unknown[] = [];
  let start = 0;
  depth = 0;
  for (let i = 0; i <= body.length; i += 1) {
    const t = body[i];
    if (i === body.length || (depth === 0 && isOp(t, ','))) {
      values.push(evalTokens(body.slice(start, i), env));
      start = i + 1;
      continue;
    }
    if (isOp(t, '(')) depth += 1;
    else if (isOp(t, ')')) depth -= 1;
  }
  const conflictAt = indexOfWord(toks, 'CONFLICT', valuesClose + 1);
  if (conflictAt === -1)
    throw new Error('sql-fake: INSERT without ON CONFLICT');
  const conflictClose = toks.findIndex(
    (t, i) => i > conflictAt && isOp(t, ')'),
  );
  const conflictColumns = toks
    .slice(conflictAt + 2, conflictClose)
    .filter((t) => t.k === 'word')
    .map((t) => (t as { v: string }).v);
  if (indexOfWord(toks, 'NOTHING', conflictClose + 1) === -1) {
    throw new Error('sql-fake: only ON CONFLICT DO NOTHING is supported');
  }
  const candidate: Record<string, unknown> = {};
  columns.forEach((c, i) => {
    candidate[c] = values[i];
  });
  const clash = rows.some((row) =>
    conflictColumns.every((c) => rowColumns(row)[c] === candidate[c]),
  );
  if (clash) return 0;
  rows.push({
    tenant_id: String(candidate.tenant_id),
    setting_category: String(candidate.setting_category),
    settings: candidate.settings as Record<string, unknown> | null,
    created_at: (candidate.created_at as Date) ?? now,
    updated_at: (candidate.updated_at as Date) ?? now,
  });
  return 1;
}

/**
 * Rebuild a statement with `find` replaced by `replace` in its literal SQL,
 * keeping every bind in place.
 *
 * This is the mutation harness the clause asks for: a spec can take the
 * subject's OWN statement, mutate the operator that carries the rule, and
 * assert the verdict changes — proving the assertions are bound to the SQL and
 * not to a JavaScript restatement of it. It throws when the pattern is absent,
 * so a renamed/rewritten statement cannot make the proof vacuous.
 */
export function mutateSql(
  sql: Prisma.Sql,
  find: string | RegExp,
  replace: string,
): Prisma.Sql {
  const strings = [...sql.strings];
  let hits = 0;
  for (let i = 0; i < strings.length; i += 1) {
    strings[i] = strings[i].replace(find, () => {
      hits += 1;
      return replace;
    });
  }
  if (hits === 0) {
    throw new Error(`sql-fake: mutation target ${String(find)} not found`);
  }
  // Rebuild through Prisma's SQL factory so the mutant is a real Sql, binds
  // and all — never flatten values into the statement text.
  return Prisma.sql(strings, ...sql.values);
}
