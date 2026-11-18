import { describe, expect, it } from 'vitest';
import {
  REVIEWED_PROFILE_CLAIMS_ARTIFACT,
  extractSourceCopy,
  findUnsupportedInProductClaims,
  flattenCatalogue,
  parseProfileClaimsArtifact,
  type InProductCopyEntry,
} from './index';
import { COUNTRY_VOCABULARY } from './claim-countries';

/**
 * FR-007 (feature 08, INV-TRUTH-028, INV-TRUTH-042, LB-08-PUBLIC-TEXT):
 * in-product (portal) copy naming a country, locale or provider is checked
 * against the reviewed profile-claims artifact; a claim without an EVIDENCED
 * cell is unsupported, and with no artifact every claim is unsupported.
 */
const artifact = {
  schema_version: 1,
  profile_key: 'first-school-portal-v1',
  profile_version: 2,
  reviewed_by: 'product-owner',
  reviewed_at: '2026-11-12T00:00:00Z',
  cells: [
    { dimension: 'country', subject: 'KE', label: 'Kenya', status: 'EVIDENCED' },
    { dimension: 'country', subject: 'CI', label: "Côte d'Ivoire", status: 'EVIDENCED' },
    { dimension: 'country', subject: 'GH', label: 'Ghana', status: 'UNAVAILABLE' },
    { dimension: 'locale', subject: 'en', label: 'English', status: 'EVIDENCED' },
    { dimension: 'provider', subject: 'mpesa', label: 'M-Pesa', status: 'UNAVAILABLE' },
    { dimension: 'provider', subject: 'paystack', label: 'Paystack', status: 'EVIDENCED' },
  ],
};

const copy = (text: string, key = 'k'): InProductCopyEntry => ({
  source: 'apps/portal/src/i18n/languages/en/pages.json',
  key,
  text,
});

const subjects = (entries: InProductCopyEntry[], raw: unknown = artifact) =>
  findUnsupportedInProductClaims(entries, raw).map((u) => `${u.dimension}:${u.subject}`);

describe('FR-007 in-product copy claims check', () => {
  it('ships no reviewed artifact yet, so the committed default denies', () => {
    expect(REVIEWED_PROFILE_CLAIMS_ARTIFACT).toBeNull();
    expect(parseProfileClaimsArtifact(REVIEWED_PROFILE_CLAIMS_ARTIFACT)).toBeNull();
    // Explicit null: the wrapper's default argument would replace `undefined`
    // with the evidenced fixture and hide the deny-by-default path.
    expect(subjects([copy('Available in Kenya')], null)).toEqual(['country:KE']);
  });

  it('flags an unsupported country claim and passes an evidenced one', () => {
    const found = findUnsupportedInProductClaims(
      [copy('Schools in Kenya and Ghana use BrightPath', 'welcome')],
      artifact,
    );
    expect(found).toEqual([
      {
        source: 'apps/portal/src/i18n/languages/en/pages.json',
        key: 'welcome',
        term: 'Ghana',
        match: 'Ghana',
        dimension: 'country',
        subject: 'GH',
      },
    ]);
  });

  it('consumes the longest name first so a shorter name inside it is not counted', () => {
    expect(subjects([copy('Now in Equatorial Guinea')])).toEqual(['country:GQ']);
    expect(subjects([copy('South Sudan pilot')])).toEqual(['country:SS']);
    expect(subjects([copy('Guinea-Bissau and Guinea')]).sort()).toEqual(['country:GN', 'country:GW']);
    // Whole names only: "Niger" is not found inside "Nigeria".
    expect(subjects([copy('Nigeria')])).toEqual(['country:NG']);
  });

  it('resolves an alias to its country, so the evidenced cell supports it', () => {
    expect(subjects([copy('Live in Ivory Coast')])).toEqual([]);
    expect(subjects([copy("Live in Cote d’Ivoire")])).toEqual([]);
    expect(subjects([copy('Live in DRC and Swaziland')]).sort()).toEqual(['country:CD', 'country:SZ']);
  });

  it('flags a provider claim unless an EVIDENCED provider cell supports it', () => {
    expect(subjects([copy('Pay school fees with M‑Pesa or Paystack')])).toEqual(['provider:mpesa']);
    expect(subjects([copy('Pay with MPesa')])).toEqual(['provider:mpesa']);
    expect(subjects([copy('Pay with Flutterwave')])).toEqual(['provider:flutterwave']);
  });

  it('flags a locale claim without an EVIDENCED locale cell', () => {
    expect(subjects([copy('Available in English and Kiswahili')])).toEqual(['locale:sw']);
  });

  it('with an empty, missing or malformed artifact every claim is unsupported', () => {
    const entries = [copy('Kenya, Ghana, English, Paystack and M-Pesa')];
    const all = ['country:KE', 'country:GH', 'locale:en', 'provider:paystack', 'provider:mpesa'].sort();
    expect(subjects(entries, { ...artifact, cells: [] }).sort()).toEqual(all);
    expect(subjects(entries, null).sort()).toEqual(all);
    const forged = { ...artifact, cells: [{ ...artifact.cells[0], status: 'COMING_SOON' }] };
    expect(parseProfileClaimsArtifact(forged)).toBeNull();
    expect(subjects(entries, forged).sort()).toEqual(all);
    expect(subjects(entries, { ...artifact, schema_version: 2 }).sort()).toEqual(all);
  });

  it('flags an artifact-named locale or provider label outside the built-in vocabulary', () => {
    const extra = {
      ...artifact,
      cells: [...artifact.cells, { dimension: 'provider', subject: 'acme-pay', label: 'AcmePay', status: 'UNAVAILABLE' }],
    };
    expect(subjects([copy('Pay with AcmePay')], extra)).toEqual(['provider:acme-pay']);
  });

  it('scans catalogue string leaves and pricing source copy, not keys or comments', () => {
    const catalogue = { Kenya: 'Welcome', nested: { list: ['Ghana schools'] } };
    expect(flattenCatalogue('x.json', catalogue)).toEqual([
      { source: 'x.json', key: 'Kenya', text: 'Welcome' },
      { source: 'x.json', key: 'nested.list.0', text: 'Ghana schools' },
    ]);
    const code = [
      "import { Stripe } from 'stripe-lib';",
      '// Tanzania is a comment',
      'const label = "Pay with M-Pesa";',
      'export const Card = () => <p>Plans for Uganda</p>;',
    ].join('\n');
    const entries = extractSourceCopy('PlanCard.tsx', code);
    const found = findUnsupportedInProductClaims(entries, artifact);
    expect(found.map((u) => `${u.subject}@${u.key}`).sort()).toEqual(['UG@L4', 'mpesa@L3']);
  });

  it('keeps the country vocabulary at the 54 African states', () => {
    expect(COUNTRY_VOCABULARY).toHaveLength(54);
    expect(new Set(COUNTRY_VOCABULARY.map((c) => c.subject)).size).toBe(54);
  });
});
