# Price list: gate [72] findings and what each needs (parked 2026-12-23 10:05 CST)

Branch `feature/q-price-list-20261223` at da599a4484. Command: `node scripts/check-domain-persistence-contract.mjs`:
exit 1, 15 NEW findings (9 FR-008, 6 FR-014). Nothing was registered and no baseline was changed. Ledger BM-C276.

The test applied to each Json column (json-boundary.helper.ts, feature 14 FR-008): if it holds money, a currency, a
`*_state`, an `*_id` or a key a query selects by, it needs typed columns or child rows. Listing only its harmless keys
would be a false registration.

## The nine Json columns (read from the SQL and the service on this head)

| column | keys | money / currency / state / id / queried | what it needs |
|---|---|---|---|
| `platform_price_list_versions.payload` | top: `KENYA`, `AFRICA`, `WORLD`; each: `unit_minor`, `minimum_minor`, `currency`, `period`, `prepaid`, `all_modules`, `setup_fee_minor`, `sms_pricing` | money, currency; the region key is read by quote and offer draft | child rows, one per version and region, with typed columns |
| `platform_region_map_versions.payload` | ISO country codes, each a region name | queried: `countries->>country` picks the price region | child rows (version, country, region) |
| `platform_trial_term_versions.payload` | `length_days`, `sms_allowance` | none | registration (validator `platform_pricing_valid_payload`) |
| `platform_price_drafts.payload` | by `kind`: the keys of one of the three payloads above | money, currency, queried (price list and region map drafts) | typed draft rows matching the published child rows |
| `platform_accepted_quotes.quote` | `country`, `active_students`, `region`, `currency`, `period`, `period_starts_at`, `unit_minor`, `minimum_minor`, `subtotal_minor`, `amount_minor`, `minimum_applied`, `tax`, `prepaid`, `all_modules`, `setup_fee_minor`, `sms_pricing`, `price_list_version_id`, `region_map_version_id`, `trial_terms_version_id` | money, currency, three `*_id` | typed columns; rewrite `platform_pricing_accept` / `platform_pricing_accepted` and `platform-pricing.service.ts`, which compare and read the document |
| `platform_school_offers.request` | `valid_from`, `valid_to`, `entitlement_ends_at`, `tax_code`, `tax_rate`, `entitlements`, `terms_ref` | no amount, currency, state or id; approval compares it with the typed `commercial_offers` columns | registration is honest (a replay record of the request); or drop it and compare the typed columns |
| `platform_price_list_versions.tax` | none (`CHECK (tax IS NULL)`) | none | drop the column until a tax rule exists, or register with no keys |
| `platform_region_map_versions.tax` | none (`CHECK (tax IS NULL)`) | none | same |
| `platform_trial_term_versions.tax` | none (`CHECK (tax IS NULL)`) | none | same |

So four columns need typed storage (price list payload, region map payload, draft payload, accepted quote) and five
can be registered or dropped. A registration also needs an index named with `map:` in the Prisma model and written
migration cases.

## The six tables without tenant_id

Each needs a `-- Scope classes` header block (a later migration may carry it) and an entry in
`REVIEWED_CLOSED_CATALOGUE_CONTRACTS` naming a reviewer who did not write it. Owner for all: `platform-pricing`.

| table | class | reason |
|---|---|---|
| `platform_price_list_versions` | PLATFORM_CATALOGUE | global published prices; append-only, service_role reads only |
| `platform_region_map_versions` | PLATFORM_CATALOGUE | global published country-to-region map; append-only |
| `platform_trial_term_versions` | PLATFORM_CATALOGUE | global published trial terms; append-only |
| `platform_pricing_publications` | PLATFORM_CATALOGUE | the publication fact of a global catalogue version; no tenant data |
| `platform_price_drafts` | CONTROL_PLANE | operator work before publication, written only by the draft function |
| `platform_price_approvals` | CONTROL_PLANE | second-operator approval facts that authorise a publication |

The migration headers on this head name all six `PLATFORM_CATALOGUE`; the reviewer should settle the last two.
