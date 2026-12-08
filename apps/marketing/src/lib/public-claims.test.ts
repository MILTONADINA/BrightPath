import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  AFRICAN_COUNTRY_NAMES,
  findUnsupportedClaims,
  findUnsupportedOutcomeClaims,
  type ClaimClass,
} from './public-claims';
import sitemap from '../app/sitemap';
import ContactPage from '../app/contact/page';
import ErrorPage from '../app/error';
import PrivacyPage, { metadata as privacyMetadata } from '../app/privacy/page';
import TermsPage, { metadata as termsMetadata } from '../app/terms/page';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AFRICAN_COUNTRIES_FIRST_HALF } from '../../../portal/src/lib/constants/countries-first-half';
import { AFRICAN_COUNTRIES_SECOND_HALF } from '../../../portal/src/lib/constants/countries-second-half';

// INV-TRUTH-028: each falsifier class must be detected (positive controls),
// and today's approved copy must not be (negative controls). These are the
// standing mutation proofs for the vocabulary the Playwright case applies to
// every public page.

// Visible copy only: style blocks and tags are markup, not what a visitor reads.
function renderedText(element: ReactElement): string {
  return renderToStaticMarkup(element)
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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
  it('FR-011 shares benefit/adoption rules without mistaking operational text for adoption', () => {
    for (const claim of [
      'Improves results by 40%.',
      '30% faster report cards.',
      'Better outcomes for learners.',
      'Guaranteed results.',
      'Trusted by hundreds of schools.',
      'Used by 2,000 teachers.',
      '500+ schools.',
      'Read our testimonials.',
      'Save five hours every week.',
      'Not proven. BrightPath saves five hours weekly.',
    ]) {
      assert.ok(findUnsupportedOutcomeClaims(claim).length > 0, claim);
      assert.ok(findUnsupportedClaims(claim).length > 0, claim);
    }
    for (const honest of [
      'Save attendance records.',
      'Save time zone',
      'Maximum 50 schools',
      'This roster has more than 100 learners, so it cannot be entered here.',
      'OPEN - full-platform completion is not proven',
      'The SMTP values will be used by the connection probe.',
      'Save 20%',
      'The service does not guarantee uninterrupted access.',
      'No outcome has been measured or claimed.',
    ]) {
      assert.deepEqual(findUnsupportedOutcomeClaims(honest), [], honest);
    }
    // The outcome-only corpus scan does not relax marketing's stricter rules.
    assert.ok(findUnsupportedClaims('Save 20%').length > 0);
    assert.ok(findUnsupportedClaims('500 schools can fit in a group').length > 0);
    assert.ok(findUnsupportedClaims('Not proven').length > 0);
  });

  it('FR-011 rejects outcome, efficacy, value and time-saving claims without a percentage', () => {
    assertDetects('outcome', [
      'BrightPath improves outcomes.',
      'Improve attendance rates with BrightPath.',
      'Our portal boosts learner performance.',
      'Save five hours every week.',
      'BrightPath saved us countless hours.',
      'Reduce administrative workload.',
      'A time-saving platform with proven efficacy.',
      'The best investment for your school.',
      'BrightPath delivers measurable value.',
      'Save\u00a05\u00a0hours every week.',
      'A time\u2011saving platform.',
      'Im\u200bproves outcomes.',
    ]);
    assertDetects('adoption', [
      'Adopted by 12 schools.',
      'Schools trust BrightPath.',
      'Join thousands of educators.',
    ]);
  });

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
    const portalNames = [...AFRICAN_COUNTRIES_FIRST_HALF, ...AFRICAN_COUNTRIES_SECOND_HALF].map((country) => country.name);
    assert.ok(portalNames.length >= 54, `parsed only ${portalNames.length} portal names`);
    assert.deepEqual([...AFRICAN_COUNTRY_NAMES].sort(), [...portalNames].sort());
  });
});

describe('FR-026 unsupported transport claims (BP-OFFLINE-UNSUPPORTED-TRANSPORT-001)', () => {
  it('FR-026 refuses peer-to-peer sync claims', () => {
    assertDetects('unsupported-transport', [
      'Devices sync peer-to-peer without a server.',
      'Phones share records peer to peer.',
      'Device-to-device sync keeps classrooms current.',
      'Works over P2P.',
    ]);
  });

  it('FR-026 refuses predictive private caching claims', () => {
    assertDetects('unsupported-transport', [
      'Predictive caching loads the pages you will need.',
      'We cache ahead of what users request.',
      'Predictively cached private data is ready offline.',
    ]);
  });

  it('FR-026 refuses guaranteed background delivery claims', () => {
    assertDetects('unsupported-transport', [
      'Guaranteed background delivery of every attendance mark.',
      'Background sync guarantees that nothing is lost.',
      'Changes sync in the background even when the app is closed.',
      'Records upload in the background no matter what.',
    ]);
  });

  it('FR-026 refuses lost-device byte recovery claims', () => {
    assertDetects('unsupported-transport', [
      'Recover your data from a lost phone.',
      'Restore records on a stolen device.',
      'Lost tablet files can be retrieved.',
    ]);
  });

  it('FR-026 states no unsupported transport in the approved copy', () => {
    for (const approved of [
      'Anything not yet saved to BrightPath, such as a form you are still filling in, can be lost if the connection or device is lost.',
      'The first release needs an internet connection and has no offline mode.',
      'Native Android and iOS apps are planned and not yet available.',
    ]) {
      assert.ok(!classesIn(approved).includes('unsupported-transport'), approved);
    }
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

  // Rendered output is what a visitor reads: the contact page, and the route
  // error boundary (rendered with an error, as Next would render it).
  const cases: Array<[string, () => string]> = [
    ['contact page', () => renderedText(createElement(ContactPage))],
    [
      'route error boundary',
      () =>
        renderedText(
          createElement(ErrorPage, { error: new Error('boom'), reset: () => undefined }),
        ),
    ],
  ];
  for (const [name, render] of cases) {
    it(`${name} states no unsupported claim`, () => {
      assert.deepEqual(findUnsupportedClaims(render()), [], name);
    });
  }

  // LB-08 interim Option A / BP-LEAD-CAPTURE-001: the contact form is removed
  // from the release build, so rendering the page makes no request and shows no form.
  it('contact page is static: renders with no request, form or input', () => {
    const realFetch = globalThis.fetch;
    let requests = 0;
    globalThis.fetch = (async () => {
      requests += 1;
      throw new Error('contact page must not fetch');
    }) as typeof fetch;
    try {
      const html = renderToStaticMarkup(ContactPage());
      assert.equal(requests, 0);
      assert.doesNotMatch(html, /<form[\s>]|<input[\s>]|<textarea[\s>]|<select[\s>]/i);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  // Build directive and configuration facts have no runtime effect that
  // rendering can observe, so they remain source assertions.
  it('contact page source has no client directive and no API base', () => {
    const source = readFileSync(resolve(__dirname, '../app/contact/page.tsx'), 'utf8');
    assert.doesNotMatch(source, /'use client'/);
    assert.doesNotMatch(source, /API_BASE_URL/);
  });

  const placeholders: Array<[string, string, () => ReactElement, { robots: { index: boolean } }]> = [
    ['privacy', 'Privacy Policy', () => createElement(PrivacyPage), privacyMetadata],
    ['terms', 'Terms of Service', () => createElement(TermsPage), termsMetadata],
  ];
  for (const [page, heading, element, meta] of placeholders) {
    it(`${page} page is a placeholder that makes no unsupported claim`, () => {
      const text = renderedText(element());
      assert.deepEqual(findUnsupportedClaims(text), [], `${page} page text`);
      // The rendered copy is exactly the heading and the placeholder: no legal body.
      assert.equal(
        text,
        `${heading} This page is being updated; contact us at the address listed on the contact page.`,
      );
      assert.doesNotMatch(text, /awaiting review|not yet published/i);
      assert.equal(meta.robots.index, false, `${page} placeholder must be noindex`);
    });
  }
});
