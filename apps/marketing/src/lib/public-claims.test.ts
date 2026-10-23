import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  AFRICAN_COUNTRY_NAMES,
  findUnsupportedClaims,
  type ClaimClass,
} from './public-claims';
import sitemap from '../app/sitemap';

// INV-TRUTH-028: each falsifier class must be detected (positive controls),
// and today's approved copy must not be (negative controls). These are the
// standing mutation proofs for the vocabulary the Playwright case applies to
// every public page.

function classesIn(text: string): ClaimClass[] {
  return findUnsupportedClaims(text).map((claim) => claim.claimClass);
}

function assertDetects(claimClass: ClaimClass, samples: readonly string[]) {
  for (const sample of samples) {
    assert.ok(
      classesIn(sample).includes(claimClass),
      `expected a ${claimClass} claim in: ${sample}`,
    );
  }
}

describe('INV-TRUTH-028 public-claim vocabulary', () => {
  it('detects named payment and communication providers', () => {
    assertDetects('provider', [
      'Parents pay fees with M-Pesa.',
      'Pay with MTN MoMo or Airtel Money.',
      'Card payments through Flutterwave, Paystack or Stripe.',
      'SMS alerts are sent through Africa’s Talking.',
      'Message every parent on WhatsApp.',
    ]);
  });

  it('detects prices in any currency, per-unit pricing and price lead-ins', () => {
    assertDetects('price', [
      'Plans start at KES 250 per learner per year.',
      'Only $3 per student.',
      'R 99 per month for small schools.',
      '₦5,000 per term.',
      'GH₵ 20/month.',
      'From 250 shillings per learner.',
      'XOF 1 500 par mois.',
      '10,000 UGX for each school.',
      'US$2 a month.',
      '€4 or £3 per pupil.',
      'Choose the Premium plan.',
    ]);
  });

  it('detects free tiers and trials', () => {
    assertDetects('free-or-trial', [
      'Start your 30-day trial today.',
      'Get Started Free',
      'A free plan for small schools.',
      'No credit card required.',
      'Try it at no cost.',
    ]);
  });

  it('detects every mirrored country, common aliases and demonyms', () => {
    assertDetects('country', [
      'Now live for schools in Zambia and Ethiopia.',
      'BrightPath — School Management for Kenya',
      'Built for Kenyan schools.',
      'Disponible en Cote d’Ivoire.',
      'Trusted across South Africa.',
      'Schools in the DRC and Ivory Coast.',
      ...AFRICAN_COUNTRY_NAMES,
    ]);
  });

  it('detects curricula and examination bodies', () => {
    assertDetects('curriculum-or-exam-body', [
      'KCSE-ready grade reports.',
      'WAEC and NECO results.',
      'Cambridge IGCSE support.',
      'Aligned with the CBC and 8-4-4.',
      'A-Level predictions.',
      'Follows the national curriculum.',
    ]);
  });

  it('detects response-time, availability and uptime promises', () => {
    assertDetects('time-promise', [
      'We reply within 24 hours.',
      'Support 24/7.',
      '99.9% uptime.',
      'Same-day onboarding.',
      'Backed by an SLA.',
    ]);
  });

  it('detects dated or teased availability', () => {
    assertDetects('dated-availability', [
      'Mobile apps coming soon.',
      'Launching in Q1 2027.',
      'Available from January.',
      'Payments arrive in early 2027.',
    ]);
  });

  it('detects coverage counts, certifications, AI, outcomes, offline and adoption claims', () => {
    assertDetects('coverage-count', ['Available across 54 countries.', 'Serving 12 countries today.', 'A pan-African platform.']);
    assertDetects('certification-or-compliance', ['ISO 27001 certified.', 'GDPR compliant hosting.', 'SOC 2 audited.', 'The release must pass an independent security assessment.', 'Penetration tested.']);
    assertDetects('ai', ['AI-powered insights.', 'Machine learning for every class.', 'Ask our chatbot.']);
    assertDetects('outcome', ['Improves results by 40%.', '30% faster report cards.', 'Better outcomes for learners.', 'Guaranteed results.']);
    assertDetects('offline', ['Works fully offline.', 'An offline-first app.', 'No internet needed.', 'Runs without an internet connection.']);
    assertDetects('adoption', ['Trusted by hundreds of schools.', 'Used by 2,000 teachers.', '500+ schools.', 'Read our testimonials.']);
  });

  it('sees through look-alike hyphens and invisible characters', () => {
    assertDetects('provider', ['Pay with M\u2011Pesa.', 'Pay with M\u2013Pesa.', 'Pay with M\u00ADPesa.', 'Pay with M\u200BPesa.']);
    assertDetects('ai', ['\uFF21\uFF29-powered insights.']);
    assertDetects('time-promise', ['Replies within\u00A024 hours.', '99.9\uFF05 uptime.']);
  });

  it('accepts the approved early-access copy without a finding', () => {
    for (const approved of [
      'Lighting the path for school management',
      'Attendance, grades and school fees in one web portal. BrightPath aims to grow across Africa; the first release is for a single school and BrightPath is preparing for early access.',
      'Per-learner statements of invoices and recorded payments.',
      'Pricing is agreed directly with each participating school; public plans will be published once they are approved.',
      'Online payments, including mobile money',
      'Card and mobile-money payments are planned. Fees are recorded manually in the first release.',
      'The first release needs an internet connection and has no offline mode. Anything not yet saved to BrightPath, such as a form you are still filling in, can be lost if the connection or device is lost.',
      'Not yet. The first release is for a single school. Support for other institution types, including TVET and universities, is planned.',
      'Native Android and iOS apps are planned and not yet available. Store download links will be published here when they are.',
      'Google Play (Planned)',
      '© 2026 BrightPath. All rights reserved.',
      'We read every message and reply by email',
      'Feel free to email us about error-free, hands-free records.',
      'BrightPath aims to grow across Africa, its institution types and languages. This is a reach goal, not a current availability claim: each release states exactly what it supports.',
      'Set fee items in the school’s currency and issue invoices to learners.',
      'Up to 100 rows per page; reports are available from the dashboard.',
    ]) {
      assert.deepEqual(findUnsupportedClaims(approved), [], approved);
    }
  });

  it('mirrors the portal country list exactly', () => {
    // pnpm runs package scripts from apps/marketing.
    const portalConstants = resolve(process.cwd(), '../portal/src/lib/constants');
    const portalNames = ['countries-first-half.ts', 'countries-second-half.ts']
      .flatMap((file) => [
        ...readFileSync(resolve(portalConstants, file), 'utf8').matchAll(
          /\bname:\s*"([^"]+)"/g,
        ),
      ])
      .map((match) => match[1]);
    assert.ok(portalNames.length >= 54, `parsed only ${portalNames.length} portal names`);
    assert.deepEqual([...AFRICAN_COUNTRY_NAMES].sort(), [...portalNames].sort());
  });
});

describe('INV-TRUTH-028 legal pages (LB-08)', () => {
  // Counsel has not rewritten the privacy and terms text, so the pages must be a
  // neutral placeholder: no legal assertion and nothing the draft profile lacks.
  it('keeps both placeholders out of the sitemap', () => {
    const urls = sitemap().map((entry) => entry.url);
    assert.ok(urls.length > 0);
    for (const url of urls) assert.doesNotMatch(url, /\/(?:privacy|terms)$/, url);
  });

  // State-dependent copy that page.goto never renders: the contact form's
  // success and error text and the route error boundary.
  for (const file of ['src/app/contact/page.tsx', 'src/app/error.tsx']) {
    it(`${file} states no unsupported claim`, () => {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
        .replace(/^'use client';\s*/, '');
      assert.deepEqual(findUnsupportedClaims(source), [], file);
    });
  }

  // LB-08 interim Option A / BP-LEAD-CAPTURE-001: the contact form is removed
  // from the release build, so the marketing app has no outbound request.
  it('contact page is static: no form, fetch or API base', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/app/contact/page.tsx'), 'utf8');
    assert.doesNotMatch(source, /'use client'/);
    assert.doesNotMatch(source, /\bfetch\s*\(/);
    assert.doesNotMatch(source, /API_BASE_URL/);
    assert.doesNotMatch(source, /component=["']form["']|<form[\s>]|<TextField\b/);
  });

  for (const page of ['privacy', 'terms']) {
    it(`${page} page is a placeholder that makes no unsupported claim`, () => {
      const source = readFileSync(resolve(process.cwd(), `src/app/${page}/page.tsx`), 'utf8');
      assert.deepEqual(findUnsupportedClaims(source), [], `${page} page source`);
      assert.match(source, /This page is being updated; contact us at the address listed on the contact page\./);
      assert.doesNotMatch(source, /awaiting review|not yet published/i);
      assert.match(source, /robots:\s*\{\s*index:\s*false/, `${page} placeholder must be noindex`);
      assert.ok(source.split('\n').length < 80, `${page} page must not carry the old legal body`);
    });
  }
});
