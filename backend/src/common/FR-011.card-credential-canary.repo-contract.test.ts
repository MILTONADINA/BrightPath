import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { containsCardNumber } from './provider-card-canary.helper';

describe('FR-011 portal payment-operations screens render no card or PAN input', () => {
  const portalDir = resolve(
    __dirname,
    '../../../apps/portal/src/pages/finance/payment-operations',
  );

  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return sources(full);
      if (!/\.(tsx?|jsx?)$/.test(name)) return [];
      if (/\.test\.|\.spec\.|test-helpers/.test(name)) return [];
      return [full];
    });

  const CARD_FIELD = [
    /<\s*(?:input|TextField|InputBase|OutlinedInput|FilledInput|Input)\b/,
    /\b(?:TextField|InputBase|OutlinedInput|FilledInput)\b/,
    /card[_\s-]?number|cardNumber|\bpan\b|\bcvv2?\b|\bcvc\b/i,
    /exp(?:iry|iration|_month|_year|Month|Year)\b/i,
    /autoComplete\s*=\s*["'{]?\s*["']?cc-/i,
  ];

  it('FR-011 no card field, PAN input or card-number literal exists', () => {
    const files = sources(portalDir);
    expect(files.length).toBeGreaterThan(0);
    const findings: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const pattern of CARD_FIELD) {
        if (pattern.test(text)) findings.push(`${file}: ${pattern}`);
      }
      if (containsCardNumber(text))
        findings.push(`${file}: card-number literal`);
    }
    expect(findings).toEqual([]);
  });
});
