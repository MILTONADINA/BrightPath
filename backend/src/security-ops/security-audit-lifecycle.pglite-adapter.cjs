// Test-only Prisma-shaped SQL transport. Queries execute on the replayed
// database; no target records or database outcomes are synthesised here.
const assert = require('node:assert/strict');
const tables = ['profiles', 'security_round_assignments', 'security_round_assignment_revocations', 'security_round_observations', 'operation_evidence_links', 'operation_evidence_publications', 'operation_evidence_operator_records', 'audit_logs', 'audit_facts'];
const ident = (name) => { assert.match(name, /^[a-z_]+$/); return name; };
const scalar = (value) => value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value) ? JSON.stringify(value) : value;
function shim(connection, state) {
  const run = (text, values = []) => {
    state.queries.push({ text, values });
    if (state.failAudit && /INSERT INTO public\.(audit_logs|audit_facts)/.test(text)) throw new Error('audit unavailable');
    return connection.query(text, values);
  };
  function predicate(table, where, values, alias = 'r') {
    const param = (v) => { values.push(scalar(v)); return `$${values.length}`; };
    return Object.entries(where).map(([name, value]) => {
      if (name === 'AND' || name === 'OR') return `(${value.map((w) => predicate(table, w, values, alias)).join(` ${name} `)})`;
      const successorTable = table === 'operation_evidence_operator_records' ? table : 'operation_evidence_publications';
      const relation = name === 'operator_record' ? ['operation_evidence_operator_records', 'id', 'id'] : name === 'publication' ? ['operation_evidence_publications', 'id', 'id'] : name === 'successor' ? [successorTable, 'supersedes_id', 'id'] : name === 'revocation' ? ['security_round_assignment_revocations', 'assignment_id', 'id'] : null;
      if (relation) {
        const [target, foreign, own] = relation;
        const next = `${alias}x`;
        const condition = value.is === null ? '' : ` AND ${predicate(target, value.is, values, next)}`;
        return `${value.is === null ? 'NOT ' : ''}EXISTS (SELECT 1 FROM public.${target} ${next} WHERE ${next}.${foreign} = ${alias}.${own}${condition})`;
      }
      const field = `${alias}.${ident(name)}`;
      if (value === null) return `${field} IS NULL`;
      if (value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value)) {
        if ('in' in value) return value.in.length ? `${field} IN (${value.in.map(param).join(', ')})` : 'FALSE';
        const operators = { lt: '<', lte: '<=', gt: '>', gte: '>=' };
        return Object.entries(value).map(([op, arg]) => { assert.ok(operators[op]); return `${field} ${operators[op]} ${param(arg)}`; }).join(' AND ');
      }
      return `${field} = ${param(value)}`;
    }).join(' AND ') || 'TRUE';
  }
  const tx = {
    $executeRaw: (query, ...args) => query.text ? run(query.text, query.values) : run(query.map((part, i) => `${part}${i < args.length ? `$${i + 1}` : ''}`).join(''), args),
  };
  for (const table of tables) {
    const read = async ({ where = {}, orderBy, take, distinct, select } = {}, first = false) => {
      const values = [];
      const filter = predicate(table, where, values);
      const order = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []).flatMap((o) => Object.entries(o).map(([field, dir]) => {
        assert.ok(['asc', 'desc'].includes(dir)); return `r.${ident(field)} ${dir}`;
      }));
      const unique = distinct ? `DISTINCT ON (${distinct.map((f) => `r.${ident(f)}`).join(', ')}) ` : '';
      const result = await run(`SELECT ${unique}r.* FROM public.${table} r WHERE ${filter}${order.length ? ` ORDER BY ${order.join(', ')}` : ''}${first ? ' LIMIT 1' : take ? ` LIMIT ${Number(take)}` : ''}`, values);
      // Match Prisma's bigint contract; PGlite decodes a small int8 as Number.
      if (table === 'audit_facts') for (const row of result.rows) row.sequence = BigInt(row.sequence);
      if (select?.publication) for (const row of result.rows) row.publication = (await run('SELECT * FROM public.operation_evidence_publications WHERE id = $1', [row.id])).rows[0] ?? null;
      if (select?.operator_record) for (const row of result.rows) row.operator_record = (await run('SELECT * FROM public.operation_evidence_operator_records WHERE id = $1', [row.id])).rows[0] ?? null;
      return first ? result.rows[0] ?? null : result.rows;
    };
    tx[table] = {
      findFirst: (args) => read(args, true), findMany: (args) => read(args),
      create: async ({ data }) => {
        const names = Object.keys(data).map(ident);
        return (await run(`INSERT INTO public.${table} (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, names.map((name) => scalar(data[name])))).rows[0];
      },
    };
  }
  return tx;
}
module.exports = { shim };
