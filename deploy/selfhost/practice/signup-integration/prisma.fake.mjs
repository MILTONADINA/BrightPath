// Test-only Prisma-shaped transport. Every statement executes in the replayed
// in-process PostgreSQL database; this is not a production Prisma replacement.
export function prismaFake(pg) {
  let current = pg;
  function parts(statement, values) {
    return Array.isArray(statement) ? {
      text: statement.map((part, i) => part + (i < values.length ? `$${i + 1}` : '')).join(''), values,
    } : statement;
  }
  const query = async (statement, ...values) => {
    const sql = parts(statement, values);
    const result = await current.query(sql.text, sql.values);
    // Prisma `$queryRaw` cannot read a void column (INV-CONC-037); neither may this.
    if (result.fields?.some((field) => field.dataTypeID === 2278))
      throw new Error('Failed to deserialize column of type void');
    return result.rows;
  };
  const execute = async (statement, ...values) => {
    const sql = parts(statement, values);
    return (await current.query(sql.text, sql.values)).affectedRows;
  };
  const create = (table) => async ({ data, select }) => {
    const fields = Object.keys(data);
    const result = await current.query(
      `INSERT INTO public.${table} (${fields.map((field) => `"${field}"`).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING ${select ? Object.keys(select).join(',') : '*'}`,
      Object.values(data),
    );
    return result.rows[0];
  };
  const tx = {
    $queryRaw: query, $executeRaw: execute,
    country_presets: { findUnique: async ({ where }) =>
      (await current.query('SELECT id,currency,timezone FROM country_presets WHERE id=$1', [where.id])).rows[0] ?? null },
    tenants: { create: create('tenants') }, organizations: { create: create('organizations') },
    schools: { create: create('schools') }, access_grants: { create: create('access_grants') },
    access_grant_events: { create: create('access_grant_events') }, audit_logs: { create: create('audit_logs') },
    profiles: {
      updateMany: async ({ where, data }) => ({ count: (await current.query(
        'UPDATE profiles SET tenant_id=$1,school_id=$2,organization_id=$3 WHERE id=$4 AND tenant_id IS NULL',
        [data.tenant_id, data.school_id, data.organization_id, where.id],
      )).affectedRows }),
      findFirst: async ({ where }) => (await current.query(
        'SELECT email,full_name,phone FROM profiles WHERE id=$1 AND tenant_id=$2', [where.id, where.tenant_id],
      )).rows[0] ?? null,
    },
    public_users: {
      findFirst: async ({ where }) => (await current.query(
        'SELECT id FROM public.users WHERE id=$1 AND tenant_id=$2', [where.id, where.tenant_id],
      )).rows[0] ?? null,
      createMany: async ({ data }) => ({ count: (await current.query(
        'INSERT INTO public.users (id,tenant_id,email,phone,first_name,last_name) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
        [data.id, data.tenant_id, data.email, data.phone, data.first_name, data.last_name],
      )).affectedRows }),
    },
  };
  return {
    tx,
    $transaction: (work) => pg.transaction(async (connection) => {
      current = connection;
      try { return await work(tx); } finally { current = pg; }
    }),
  };
}
