// Removes one guard at a time from the disposable database and runs
// platform-price-list-repair.test.mjs. A mutant is killed only when it loaded
// (MUTATION_APPLIED) and its named test failed for a reason other than a hook.
// No file is edited. Run from the repository root:
//   node docs/evidence/platform-price-list-repair-mutations.mjs
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const approve = 'platform_school_offer_approve(uuid,uuid,text)';
const draftOffer = 'platform_school_offer_draft(uuid,uuid,text,jsonb)';
const draftPrice = 'platform_price_draft(text,timestamptz,jsonb,uuid,text)';
const approvePrice = 'platform_price_approve(uuid,uuid,text,uuid[])';
const inForce = 'platform_price_in_force()';
const publicPrices = 'platform_pricing_public_prices(timestamptz)';

const edit = (test, fn, from, to) => ({ test, fn, from, to });
const sql = (test, statement) => ({ test, sql: statement });
const altered = (from) => edit('F8 a draft offer row', approve, from, 'false');

export const mutations = {
  // Repairs
  f1_legacy_active: edit('F1 an enrolment', draftOffer, "e.status IN ('enrolled','active')", "e.status = 'enrolled'"),
  f2_reader_by_date: edit('F2 once both', inForce, 'ORDER BY v.version DESC', 'ORDER BY v.effective_at DESC'),
  f2_public_by_date: edit('F2 once both', publicPrices, 'ORDER BY version DESC', 'ORDER BY effective_at DESC'),
  f2_stale_draft: edit('F2 a draft made before', approvePrice, ">= draft.drafted_at", '> \'infinity\''),
  f2_taken_instant: edit('F2 an effective time already held', approvePrice, "(v.document->>'effective_at')::timestamptz = draft.effective_at", 'false'),
  f2_superseded_mark: edit('F2 a far-future', 'platform_price_version_rows(text)', "THEN 'superseded'", "THEN 'approved'"),
  f3_guard: sql('F3 a price list offer', 'DROP TRIGGER platform_school_offer_approval_guard ON public.commercial_offers'),
  ac1_unapproved: edit('AC4 with no approved', publicPrices, "JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = platform_price_list_versions.id", ''),
  ac1_future: edit('AC1 the public read', publicPrices, 'AND effective_at <= now()', ''),
  ac2_replay: edit('AC2 a quote accepted', 'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)', 'IF FOUND THEN', 'IF false THEN'),
  ac3_grant: sql('AC3 the backend role', 'GRANT EXECUTE ON FUNCTION public.platform_pricing_publish(text,timestamptz,jsonb,text) TO service_role'),
  f8_offer_key: altered("offer.offer_key IS DISTINCT FROM 'price-list-' || replace(link.school_id::text, '-', '')"),
  f8_plan_code: altered("offer.plan_code IS DISTINCT FROM 'price-list-v' || (prices->'price_list'->>'version')"),
  f8_currency: altered('offer.currency IS DISTINCT FROM link.currency'),
  f8_price_amount: altered('offer.price_amount IS DISTINCT FROM (link.amount_minor / 100)::numeric(14,2)'),
  f8_billing_period: altered("offer.billing_period IS DISTINCT FROM prices->'price_list'->'prices'->region->>'period'"),
  f8_cohort: altered('offer.cohort IS NOT NULL'),
  f8_trial: edit('F8 a draft offer row', approve, 'offer.trial_days IS NOT NULL\n    OR offer.trial_conversion IS NOT NULL', 'false'),
  f8_tax_code: altered("offer.tax_code IS DISTINCT FROM link.request->>'tax_code'"),
  f8_tax_rate: altered("offer.tax_rate IS DISTINCT FROM (link.request->>'tax_rate')::numeric(6,4)"),
  f8_entitlements: altered("offer.entitlements IS DISTINCT FROM link.request->'entitlements'"),
  f8_terms_ref: altered("offer.terms_ref IS DISTINCT FROM link.request->>'terms_ref'"),
  f8_valid_from: altered("offer.valid_from IS DISTINCT FROM (link.request->>'valid_from')::timestamptz"),
  f8_valid_to: altered("offer.valid_to IS DISTINCT FROM (link.request->>'valid_to')::timestamptz"),
  f8_entitlement_end: altered("offer.entitlement_ends_at IS DISTINCT FROM (link.request->>'entitlement_ends_at')::timestamptz"),
  f9_school_live: edit('F9 approval re-checks', approve, 'AND s.archived_at IS NULL AND s.is_active IS DISTINCT FROM false FOR SHARE', 'FOR SHARE'),
  f9_second_school: edit('F9 approval refuses once', approve, 'AND o.archived_at IS NULL) THEN', 'AND false) THEN'),
  f9_currency: edit('F9 approval re-checks', approve, 'tenant.currency IS DISTINCT FROM link.currency', 'false'),
  f9_country: edit('F9 approval re-checks', approve, 'tenant.country_code IS DISTINCT FROM offer.country_code', 'false'),
  // Round 2 finding 5: an approval names what it cancels
  r2f5_unstated_allowed: edit('R2F5 an approval that would cancel', approvePrice, 'IF stated IS DISTINCT FROM cancelled THEN', 'IF false THEN'),
  r2f5_extra_names_allowed: edit('R2F5 an approval that would cancel', approvePrice, 'IF stated IS DISTINCT FROM cancelled THEN', 'IF NOT (cancelled <@ stated) THEN'),
  r2f5_unreplaced_name_allowed: edit('R2F5 naming a version', approvePrice, 'IF stated IS DISTINCT FROM cancelled THEN', 'IF NOT (cancelled <@ stated) THEN'),
  r2f5_replaced_counted: edit('R2F5 only the versions still scheduled', approvePrice, "v.document->>'state' = 'approved'", "v.document->>'approved_at' IS NOT NULL"),
  r2f5_earlier_counted: edit('R2F5 naming a version', approvePrice, "AND (v.document->>'effective_at')::timestamptz > draft.effective_at;", ';'),
  r2f5_backend_cannot_name: sql('R2F5 an approval that would cancel', 'REVOKE EXECUTE ON FUNCTION public.platform_price_approve(uuid,uuid,text,uuid[]) FROM service_role'),
  // F6: guards that had no failing test
  draft_effective_past: edit('F6 a past-dated', draftPrice, 'OR p_effective <= now()', ''),
  draft_invalid_payload: edit('F6 a past-dated', draftPrice, 'IF p_kind IS NULL OR NOT public.platform_pricing_valid_payload(p_kind, p_payload) THEN', 'IF false THEN'),
  draft_key_kind_payload_ignored: edit('F6 a reused draft key', draftPrice, 'OR prior.kind IS DISTINCT FROM p_kind', 'OR false'),
  draft_key_payload_ignored: edit('F6 a reused draft key', draftPrice, 'OR prior.payload IS DISTINCT FROM p_payload', ''),
  approve_not_found: edit('F6 approve refuses', approvePrice, "IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;", ''),
  approve_effective_past: edit('F6 approve refuses', approvePrice, 'IF draft.effective_at < statement_timestamp() THEN', 'IF false THEN'),
  inforce_region_future: edit('F6 a scheduled region map', inForce, "a.kind = 'region_map' AND a.version_id = v.id\n      WHERE v.effective_at <= now()", "a.kind = 'region_map' AND a.version_id = v.id\n      WHERE true"),
  inforce_trial_future: edit('F6 a scheduled region map', inForce, "a.kind = 'trial_terms' AND a.version_id = v.id\n      WHERE v.effective_at <= now()", "a.kind = 'trial_terms' AND a.version_id = v.id\n      WHERE true"),
  offer_school_live_filter: edit('F6 an archived or inactive school', draftOffer, 'AND s.archived_at IS NULL AND s.is_active IS DISTINCT FROM false', ''),
  offer_counts_deleted_enrolment: edit('F6 a deleted enrolment', draftOffer, 'AND e.deleted_at IS NULL', ''),
  offer_amount_range: edit('F6 an amount beyond', draftOffer, 'IF amount > 99999999999999 THEN', 'IF false THEN'),
  offer_tax_code: edit('F6 stated terms', draftOffer, "coalesce(length(p_request->>'tax_code'), 0) NOT BETWEEN 1 AND 50", 'false'),
  offer_terms_ref: edit('F6 stated terms', draftOffer, "coalesce(length(p_request->>'terms_ref'), 0) NOT BETWEEN 3 AND 200", 'false'),
  terms_entitlements: edit('F6 stated terms', draftOffer, "jsonb_typeof(p_request->'entitlements') IS DISTINCT FROM 'object'", 'false'),
  window_entitlement: edit('F6 stated terms', draftOffer, 'OR entitlement_end <= starts OR entitlement_end <= now()', ''),
  offer_approve_region_superseded: edit('F6 approval refuses a superseded', approve, "OR (prices->'region_map'->>'id')::uuid <> link.region_map_version_id", ''),
  offer_approve_trial_superseded: edit('F6 approval refuses a superseded', approve, "OR (prices->'trial_terms'->>'id')::uuid <> link.trial_terms_version_id", ''),
  offer_approve_window: edit('F6 approval refuses an offer whose window', approve, 'IF offer.valid_to <= now() OR offer.entitlement_ends_at <= now() THEN', 'IF false THEN'),
  offer_approve_intent_conflict: edit('F6 approval refuses a reused key', approve, 'IF prior.offer_id <> p_offer OR prior.approved_by <> p_actor THEN', 'IF false THEN'),
  offer_approve_not_draft: edit('F6 approval refuses a reused key', approve, "IF offer.state <> 'draft' THEN", 'IF false THEN'),
  browser_reads_drafts: sql('F6 browser roles', 'GRANT SELECT ON public.platform_price_drafts TO authenticated'),
  backend_deletes_offers: sql('F6 browser roles', 'GRANT DELETE ON public.platform_school_offers TO service_role'),
  view_search_path_reset: sql('F6 every pricing function', 'ALTER FUNCTION public.platform_school_offer_view(uuid) RESET search_path'),
};

function run(mutation) {
  const env = { ...process.env };
  delete env.REPAIR_MUTATION;
  if (mutation) env.REPAIR_MUTATION = mutation;
  const proof = 'docs/evidence/platform-price-list-repair.test.mjs';
  const args = ['--test', '--test-reporter=tap', '--test-concurrency=1', proof];
  const result = spawnSync(process.execPath, args, { env, encoding: 'utf8', maxBuffer: 1 << 26 });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

function main() {
  let survivors = 0;
  for (const [mutation, { test }] of Object.entries(mutations)) {
    const { status, out } = run(mutation);
    const failed = out.split('\n').find((line) => /^not ok \d+ - /.test(line) && line.includes(test));
    const block = failed ? out.slice(out.indexOf(failed)).split('\n  ...')[0] : '';
    const killed =
      status !== 0 &&
      Boolean(failed) &&
      out.includes(`MUTATION_APPLIED: ${mutation}`) &&
      !block.includes('hookFailed');
    if (!killed) survivors += 1;
    console.log(`${killed ? 'KILLED' : 'NOT-KILLED'} | ${mutation} | ${failed ?? 'no failing named test'}`);
  }
  const green = run();
  for (const line of green.out.split('\n'))
    if (/^# (tests|pass|fail|skipped)/.test(line)) console.log(line);
  console.log(`MUTANTS: ${Object.keys(mutations).length}; SURVIVORS: ${survivors}; UNMUTATED EXIT: ${green.status}`);
  process.exitCode = survivors === 0 && green.status === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
