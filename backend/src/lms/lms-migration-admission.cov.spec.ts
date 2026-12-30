import {
  LMS_PARTITION_TABLES,
  admitLmsMigrations,
} from './lms-migration-admission.helper';

const partitionsSql = (override: Partial<Record<string, string>> = {}) =>
  Object.values(LMS_PARTITION_TABLES)
    .map(
      (table) =>
        override[table] ??
        `CREATE TABLE public.${table} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
         ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
         CREATE POLICY ${table}_deny ON public.${table} FOR ALL TO anon, authenticated USING (false);`,
    )
    .join('\n');

const findingFor = (sql: string, table: string) =>
  admitLmsMigrations([
    { name: '20261110171436_lms_partitions.sql', sql },
  ]).findings.find((f) => f.table === table);

describe('admitLmsMigrations partition prerequisites', () => {
  it('refuses a chain that never creates the four protected partitions', () => {
    const result = admitLmsMigrations([
      { name: '20261110171436_other.sql', sql: 'select 1;' },
    ]);
    expect(result.admitted).toBe(false);
    expect(result.findings).toEqual(
      Object.values(LMS_PARTITION_TABLES).map((table) => ({
        table,
        missing: ['partition-table-missing'],
      })),
    );
  });

  it('refuses a partition table without RLS, policy or tenant and school scope columns', () => {
    const bare = LMS_PARTITION_TABLES.answer_key;
    const sql = partitionsSql({
      [bare]: `CREATE TABLE public.${bare} (id uuid PRIMARY KEY);`,
    });
    expect(findingFor(sql, bare)?.missing).toEqual([
      'rls',
      'policy',
      'scope:tenant_id',
      'scope:organization_id',
    ]);
    const rlsOnly = LMS_PARTITION_TABLES.research;
    const sql2 = partitionsSql({
      [rlsOnly]: `CREATE TABLE public.${rlsOnly} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
        ALTER TABLE public.${rlsOnly} ENABLE ROW LEVEL SECURITY;`,
    });
    expect(findingFor(sql2, rlsOnly)?.missing).toEqual([
      'policy',
      'scope:organization_id',
    ]);
  });

  it('admits a chain whose four partitions are scoped, RLS-protected and policed, ignoring empty column parts', () => {
    const t = LMS_PARTITION_TABLES.moderation;
    const sql = partitionsSql({
      [t]: `CREATE TABLE public.${t} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL, );
        ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY ${t}_deny ON public.${t} FOR ALL TO anon, authenticated USING (false);`,
    });
    expect(
      admitLmsMigrations([{ name: '20261110171436_lms_partitions.sql', sql }]),
    ).toEqual({ admitted: true, findings: [] });
  });
});
