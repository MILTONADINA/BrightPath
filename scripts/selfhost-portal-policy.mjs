// INV-SEC-002 / feature 79 FR-009/010/012. Inventory only, not release evidence.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSP_ROLLOUT_STEP, parseDirectives } from './check-portal-csp.mjs';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const HOST_CONFIGS = [
  'deploy/selfhost/Caddyfile',
  'deploy/selfhost/staging/Caddyfile.staging',
];
export const SELFHOST_TARGET =
  "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; worker-src 'self'; manifest-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// Deliberately parse the real portal snippet, not an unrelated header elsewhere.
const OUTSIDE_PORTAL_HEADER =
  /^\s*(?:header\s+(?:(?:@\S+|\/\S*)\s+)?)?[+?-]?(?:Content-Security-Policy(?:-Report-Only)?|Cross-Origin-Embedder-Policy)\b/im;

export function portalHeaders(source) {
  const snippets = [...source.matchAll(/^\(portal_headers\) \{\n([\s\S]*?)^\}/gm)];
  if (snippets.length !== 1) throw new Error('expected one portal_headers snippet');
  const outside = source.replace(snippets[0][0], '');
  if (OUTSIDE_PORTAL_HEADER.test(outside))
    throw new Error('security policy outside portal_headers');
  const headers = {};
  for (const match of snippets[0][1].matchAll(/^\s*header ([\w-]+) "([^"\n]+)"\s*$/gm)) {
    const key = match[1].toLowerCase();
    if (headers[key]) throw new Error(`duplicate portal header: ${key}`);
    headers[key] = match[2];
  }
  return headers;
}

const LEGACY = parseDirectives(
  "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests"
).directives;

export function policyErrors(headers, step = CSP_ROLLOUT_STEP) {
  const errors = [];
  if (headers['cross-origin-embedder-policy'] !== 'credentialless')
    errors.push('static portal COEP must match root credentialless policy');
  const enforced = headers['content-security-policy'];
  const target = headers['content-security-policy-report-only'];
  if (step === 5) {
    if (target !== SELFHOST_TARGET)
      errors.push('step 5 requires the exact reviewed report-only target');
    const { directives, duplicates } = parseDirectives(enforced ?? '');
    if (duplicates.length) errors.push('duplicate enforced directive');
    for (const [name, sources] of directives) {
      if (!LEGACY.has(name) || sources.some((source) => !LEGACY.get(name).includes(source))) {
        errors.push(`enforced policy exceeds frozen self-host ceiling: ${name}`);
      }
    }
    for (const [name, value] of [
      ['default-src', "'self'"],
      ['script-src', "'self'"],
      ['frame-src', "'none'"],
      ['frame-ancestors', "'none'"],
      ['object-src', "'none'"],
      ['base-uri', "'self'"],
      ['form-action', "'self'"],
    ]) {
      if (directives.get(name)?.join(' ') !== value)
        errors.push(`enforced boundary changed: ${name}`);
    }
  } else if (step === 6) {
    if (enforced !== SELFHOST_TARGET)
      errors.push(
        'step 6 requires the reviewed enforced target (no inline-style decision receipt)'
      );
    if (target !== undefined) errors.push('step 6 forbids report-only policy');
  } else {
    errors.push('unsupported rollout step');
  }
  return errors;
}

export function shellErrors(html) {
  const errors = [];
  if (/fonts\.(?:googleapis|gstatic)\.com|load-fonts\.js/i.test(html))
    errors.push('unapproved external font dependency');
  if (/<style\b|\sstyle\s*=/i.test(html)) errors.push('built shell contains inline CSS');
  // HTML raw-text end tags accept ASCII whitespace, slash and ignored attrs.
  // Inspect each body separately so adjacent empty external scripts stay clean.
  const scripts = [
    ...html.matchAll(/<script(?=[\t\n\f\r />])[^>]*>([\s\S]*?)<\/script(?=[\t\n\f\r />])[^>]*>/gi),
  ];
  if (scripts.some(([, body]) => body.trim())) errors.push('built shell contains inline script');
  const styles = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)];
  if (!styles.some(([tag]) => /href="\/(?:assets\/[^" ]+\.css|shell\.css)"/.test(tag)))
    errors.push('built shell lacks a same-origin stylesheet');
  return errors;
}

export function inventoryErrors({ builtHtml } = {}) {
  const errors = HOST_CONFIGS.flatMap((path) => {
    const source = readFileSync(resolve(ROOT, path), 'utf8');
    const uses = source.match(/^\s*import portal_headers\s*$/gm) ?? [];
    return [
      ...policyErrors(portalHeaders(source)),
      ...(uses.length === 2 ? [] : ['portal snippet must cover assets and SPA fallbacks']),
    ].map((error) => `${path}: ${error}`);
  });
  errors.push(...shellErrors(readFileSync(resolve(ROOT, 'apps/portal/index.html'), 'utf8')));
  if (builtHtml) errors.push(...shellErrors(readFileSync(resolve(ROOT, builtHtml), 'utf8')));
  return errors;
}
