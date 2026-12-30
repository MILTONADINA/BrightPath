// Fixtures for the price list proofs: a pricing document written into the typed
// columns of migration 20261229210000. Every write reads the document back and
// compares it, so a fixture cannot lose a key or change a value unnoticed.
import assert from 'node:assert/strict';

const REGIONS = ['KENYA', 'AFRICA', 'WORLD'];
const FIELDS = ['currency', 'period', 'unit_minor', 'minimum_minor'];
const countriesIn = (map, region) =>
  Object.keys(map)
    .filter((code) => map[code] === region)
    .sort();

export function typedColumns(kind, payload) {
  if (kind === 'price_list')
    return Object.fromEntries(
      REGIONS.flatMap((region) =>
        FIELDS.map((field) => [`${region.toLowerCase()}_${field}`, payload[region][field]])
      )
    );
  if (kind === 'region_map')
    return Object.fromEntries(
      REGIONS.map((region) => [`${region.toLowerCase()}_countries`, countriesIn(payload, region)])
    );
  return { length_days: payload.length_days, sms_allowance: payload.sms_allowance };
}

const listed = (names, offset) => ({
  names: names.join(','),
  marks: names.map((_, i) => `$${i + offset}`).join(','),
});

/** Inserts a published version row and returns its id and version number. */
export async function insertVersion(db, table, kind, payload, effective, publishedBy) {
  const columns = typedColumns(kind, payload);
  const { names, marks } = listed(Object.keys(columns), 3);
  const { rows } = await db.query(
    `INSERT INTO public.${table} AS t(version,effective_at,published_by,${names})
     SELECT coalesce(max(version),0)+1, $1::timestamptz, $2::text, ${marks} FROM public.${table}
     RETURNING id, version, public.platform_pricing_payload(t) AS payload`,
    [effective, publishedBy, ...Object.values(columns)]
  );
  assert.deepEqual(rows[0].payload, payload, `fixture round trip: ${table}`);
  return { id: rows[0].id, version: rows[0].version };
}

/** Inserts a draft row directly and returns its id. */
export async function insertDraft(db, kind, payload, effective, actor, intent) {
  const columns = typedColumns(kind, payload);
  const { names, marks } = listed(Object.keys(columns), 5);
  const { rows } = await db.query(
    `INSERT INTO public.platform_price_drafts AS d(kind,effective_at,drafted_by,intent_id,${names})
     VALUES ($1,$2,$3,$4,${marks}) RETURNING id, public.platform_pricing_payload(d) AS payload`,
    [kind, effective, actor, intent, ...Object.values(columns)]
  );
  assert.deepEqual(rows[0].payload, payload, `fixture round trip: ${kind} draft`);
  return rows[0].id;
}
