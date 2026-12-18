/**
 * INV-AUTHZ-201 (meta-control census and write sets) and INV-AUTHZ-203
 * (tenant predicate at every meta-control tenant write site).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  META_CONTROL_OPERATIONS,
  META_CONTROL_WRITES,
  RAW_TABLE_TENANT_SCOPED,
  UNPREDICATED_TENANT_WRITES,
} from './testing/meta-control-census.fixtures';
import {
  carriesTenantPredicate,
  readSchemaModels,
  writeSites,
  writeSitesIn,
  type WriteSite,
} from './testing/meta-control-write-scan.spec-helper';

interface CatalogueRow {
  readonly id: string;
  readonly surface: string;
  readonly path: string;
  readonly auth_class: string;
  readonly source: string;
}
const META_CLASSES = new Set(['cron-secret', 'release-authority-control']);
const catalogue = (
  JSON.parse(
    readFileSync(
      join(__dirname, '..', '..', 'operation-catalogue.json'),
      'utf8',
    ),
  ) as { operations: CatalogueRow[] }
).operations;
const metaRows = catalogue.filter((row) => META_CLASSES.has(row.auth_class));
const models = readSchemaModels();
const sitesByEntry = new Map<string, WriteSite[]>(
  Object.keys(META_CONTROL_WRITES).map((entry) => [
    entry,
    writeSites(entry, models),
  ]),
);

function tenantScoped(table: string): boolean | undefined {
  return models.tenantScoped.has(table)
    ? models.tenantScoped.get(table)
    : RAW_TABLE_TENANT_SCOPED[table];
}

describe('INV-AUTHZ-201 meta-control operation census', () => {
  it('the catalogue holds exactly the 38 censused meta-control operations', () => {
    expect(metaRows.map((row) => row.id).sort()).toEqual(
      Object.keys(META_CONTROL_OPERATIONS).sort(),
    );
    const families = metaRows.map((row) => row.auth_class);
    expect(families.filter((c) => c === 'cron-secret')).toHaveLength(31);
    expect(
      families.filter((c) => c === 'release-authority-control'),
    ).toHaveLength(7);
    for (const row of metaRows)
      expect(META_CONTROL_OPERATIONS[row.id].family).toBe(row.auth_class);
    process.stdout.write(
      `meta_control_census operations=${metaRows.length} cron_secret=31 release_authority_control=7 handler_entries=${Object.keys(META_CONTROL_WRITES).length}\n`,
    );
  });

  it('each HTTP operation names its catalogue handler; each scheduled job names its HTTP twin', () => {
    for (const row of metaRows) {
      const entry = META_CONTROL_OPERATIONS[row.id].entry;
      if (row.surface === 'backend-http')
        expect(`backend/src/${entry}`).toBe(row.source);
      if (row.id.startsWith('job:')) {
        const twin = `backend:${row.id.slice('job:'.length)}`;
        expect(META_CONTROL_OPERATIONS[twin]?.entry).toBe(entry);
      }
    }
    expect(
      [
        ...new Set(
          Object.values(META_CONTROL_OPERATIONS).map((op) => op.entry),
        ),
      ].sort(),
    ).toEqual(Object.keys(META_CONTROL_WRITES).sort());
  });

  it.each(Object.keys(META_CONTROL_WRITES))(
    '%s writes exactly its reviewed tables (unlisted and stale both fail)',
    (entry) => {
      const reachable = [
        ...new Set(sitesByEntry.get(entry)!.map((site) => site.table)),
      ].sort();
      expect(reachable).toEqual(Object.keys(META_CONTROL_WRITES[entry]).sort());
      for (const reason of Object.values(META_CONTROL_WRITES[entry]))
        expect(reason.length).toBeGreaterThan(20);
    },
  );

  it('every written table has a known tenant column; raw-table declarations are not stale', () => {
    const written = new Set(
      [...sitesByEntry.values()].flat().map((site) => site.table),
    );
    for (const table of written)
      expect([table, tenantScoped(table)]).toEqual([
        table,
        expect.any(Boolean),
      ]);
    for (const table of Object.keys(RAW_TABLE_TENANT_SCOPED)) {
      expect(models.tenantScoped.has(table)).toBe(false);
      expect(written.has(table)).toBe(true);
    }
  });

  it('release-authority control can write no tenant-scoped table', () => {
    const entries = new Set(
      Object.values(META_CONTROL_OPERATIONS)
        .filter((op) => op.family === 'release-authority-control')
        .map((op) => op.entry),
    );
    expect(entries.size).toBe(3);
    for (const entry of entries) {
      const tables = Object.keys(META_CONTROL_WRITES[entry]);
      expect(tables.length).toBeGreaterThan(0);
      expect(tables.filter((table) => tenantScoped(table) !== false)).toEqual(
        [],
      );
    }
  });
});

describe('INV-AUTHZ-203 meta-control tenant writes carry a tenant predicate', () => {
  const unpredicated = new Set(
    [...sitesByEntry.values()]
      .flat()
      .filter((site) => tenantScoped(site.table) === true)
      .filter((site) => !carriesTenantPredicate(site))
      .map((site) => `${site.file}#${site.call}`),
  );

  it('every unpredicated tenant write site is a reviewed exception', () => {
    expect(
      [...unpredicated].filter((key) => !(key in UNPREDICATED_TENANT_WRITES)),
    ).toEqual([]);
  });

  it('no reviewed exception is stale', () => {
    expect(
      Object.keys(UNPREDICATED_TENANT_WRITES).filter(
        (key) => !unpredicated.has(key),
      ),
    ).toEqual([]);
    for (const reason of Object.values(UNPREDICATED_TENANT_WRITES))
      expect(reason.length).toBeGreaterThan(20);
  });

  it('the scanner sees planted writes and ignores prose (planted fixtures)', () => {
    const planted = [
      '// this.prisma.students.update({ where: { id } }) in a comment',
      '/* tx.invoices.delete({ where: { id } }) */',
      'await tx.students.update({ where: { id: row.id }, data });',
      'await tx.invoices.updateMany({ where: { id, tenant_id: t } });',
      'await this.core.update({ id });',
      'await tx.$executeRaw`UPDATE public.payments SET x = 1 WHERE id = ${id}`;',
      'await tx.$queryRaw`UPDATE public.webhook_logs SET t = ${`a:${k}`}',
      '  WHERE tenant_id = ${t}::uuid`;',
    ].join('\n');
    const sites = writeSitesIn('planted.ts', planted, models);
    expect(sites.map((site) => [site.call, site.line])).toEqual([
      ['students.update', 3],
      ['invoices.updateMany', 4],
      ['raw:payments', 6],
      ['raw:webhook_logs', 7],
    ]);
    // A nested template inside an interpolation does not end the statement.
    expect(sites.map(carriesTenantPredicate)).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });
});
