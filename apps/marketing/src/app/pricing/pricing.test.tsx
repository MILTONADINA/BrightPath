import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import priceList from '../../data/price-list-v1.json';
import renderPricingOffer from '../../components/pricing/PricingOffer';
import { pricingContent, publicPricingContent } from '../../components/pricing/pricing-content';
import { findUnsupportedClaims } from '../../lib/public-claims';
import { withoutEvidencedClaims } from '../../lib/profile-claims-artifact';
import PricingPage, { metadata } from './page';

function text(markup: string) {
  return markup.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// A fake for the future reviewed-rule binding, NOT a real launch authority.
const acceptReviewedCopy = () => [];

describe('data-backed pricing, INV-TRUTH-028', () => {
  it('mirrors every commercial value in the task price list version 1', () => {
    // Independent expectation from the 2026-12-22 job orders, not a UI snapshot.
    assert.deepEqual(priceList, {
      id: 'brightpath-price-list', version: 1, status: 'practice-candidate',
      quantityBasis: 'active-student', paymentTiming: 'prepaid', moduleCoverage: 'all',
      setupFee: 'none', sms: { charging: 'at-cost', trialAllowance: null },
      trial: { days: 30, paymentDetailsRequired: false }, tax: { rate: null },
      regions: [
        { id: 'kenya', label: 'Kenya', currency: 'KES', perStudent: '100', minimum: '7500', period: 'term' },
        { id: 'rest-of-africa', label: 'Rest of Africa', currency: 'USD', perStudent: '0.80', minimum: '60', period: 'term' },
        { id: 'rest-of-world', label: 'Everywhere else', currency: 'USD', perStudent: '2', minimum: '100', period: 'month' },
      ],
    });
  });

  it('renders the entire data-backed offer on the server when the check accepts it', () => {
    let checkedCopy = '';
    const offer = renderPricingOffer((copy) => { checkedCopy = copy; return acceptReviewedCopy(); });
    assert.ok(offer);
    const markup = renderToStaticMarkup(offer);
    const visible = text(markup);
    for (const phrase of [
      'Price list version 1', 'Billed per active student; prepaid.',
      'Kenya', 'KES 100 per active student per term', 'Minimum KES 7,500 per term',
      'Rest of Africa', 'USD 0.80 per active student per term', 'Minimum USD 60.00 per term',
      'Everywhere else', 'USD 2.00 per active student per month', 'Minimum USD 100.00 per month',
      '30-day free trial.', 'No payment details required.', 'All modules included.',
      'No setup fee.', 'SMS at cost.', 'Tax rate not specified.',
    ]) {
      assert.ok(visible.includes(phrase), `missing rendered offer: ${phrase}`);
      assert.ok(checkedCopy.includes(phrase), `unchecked offer: ${phrase}`);
    }
    assert.equal((markup.match(/<section /g) ?? []).length, priceList.regions.length);
    for (const region of priceList.regions) {
      assert.ok(markup.includes(`aria-labelledby="pricing-${region.id}"`));
      assert.ok(markup.includes(`id="pricing-${region.id}"`));
    }
    assert.equal((markup.match(/<h1\b/g) ?? []).length, 1);
    assert.ok(!markup.includes('<script'));
  });

  it('withholds the entire offer if any one claim is refused or the rule fails', () => {
    for (const claimClass of ['country', 'price', 'free-or-trial'] as const) {
      assert.equal(publicPricingContent(() => [{ claimClass, match: 'unsupported' }]), null);
      assert.equal(renderPricingOffer(() => [{ claimClass, match: 'unsupported' }]), null);
    }
    assert.equal(publicPricingContent(() => { throw new Error('claims unavailable'); }), null);
  });

  it('keeps the real page and its metadata claim-safe with no price data leaked', () => {
    assert.equal(publicPricingContent(), null);
    assert.equal(renderPricingOffer(), null);
    const markup = renderToStaticMarkup(PricingPage());
    const visible = text(markup);
    assert.ok(visible.includes('Pricing is agreed directly with each participating school'));
    assert.ok(markup.includes('href="/contact"'));
    assert.deepEqual(findUnsupportedClaims(visible), []);
    assert.deepEqual(findUnsupportedClaims(`${metadata.title} ${metadata.description}`), []);
    assert.ok(!/KES|USD|30-day|SMS at cost|Price list version|pricing-kenya/.test(markup));
  });

  it('does not mistake a reviewed profile or a practice direction for price launch permission', () => {
    const artifact = {
      schema_version: 1, profile_key: 'practice', profile_version: 1,
      reviewed_by: 'test-reviewer', reviewed_at: '2026-12-22T00:00:00Z',
      cells: [
        { dimension: 'country', subject: 'KE', label: 'Kenya', status: 'EVIDENCED' },
        { dimension: 'price', subject: 'pricing', label: 'KES 100', status: 'EVIDENCED' },
        { dimension: 'trial', subject: 'trial', label: 'trial', status: 'EVIDENCED' },
      ],
    };
    const remaining = withoutEvidencedClaims(findUnsupportedClaims(
      [...pricingContent().regions.map((r) => r.price), ...pricingContent().terms].join('\n'),
    ), artifact);
    assert.ok(remaining.some((claim) => claim.claimClass === 'price'));
    assert.ok(remaining.some((claim) => claim.claimClass === 'free-or-trial'));
    assert.equal(publicPricingContent((copy) => withoutEvidencedClaims(findUnsupportedClaims(copy), artifact)), null);
  });

  it('keeps the route and offer server-only without browser business transports', () => {
    for (const path of ['./page.tsx', '../../components/pricing/PricingOffer.tsx', '../../components/pricing/pricing-content.ts']) {
      const source = readFileSync(new URL(path, import.meta.url), 'utf8');
      assert.ok(!/['"]use client['"]|fetch\(|axios|supabase|process\.env|localStorage|window\./.test(source), path);
    }
  });
});
