import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import {
  signupResumeLinkContent,
  signupResumeLinkUrl,
} from '../communication/email/system-email/resolvers/signup-resume-link.template';
import {
  EMAILED_LINK_INVENTORY,
  type EmailedLinkEntry,
} from './emailed-link-inventory';

/**
 * INV-SEC-185: every place the backend builds a URL that goes into an email,
 * SMS, push or in-app message is listed in EMAILED_LINK_INVENTORY with an
 * honest class. The scan reads only files under backend/src.
 */
const SRC = join(__dirname, '..');

/** A file that hands content to a message channel. */
const SENDER =
  /\.(sendEmail|sendSMS|sendSms|sendLink|deliverLink|sendPush|sendTemplateEmail)\(|notifications\.create(Many)?\(/;
/** Rendering modules whose output a sender mails. */
const RENDERER =
  /(\.template\.ts$|\/resolvers\/|\/email-templates\.service\.ts$)/;

/** `${origin|base|url|frontend|portal}` then a path, query or fragment. */
const BUILT_URL = /`([^`]*?\$\{([^}]+)\}(?:\$\{[^}]+\})?[/?#][^`]*)`/g;
const LINK_BASE = /(origin|base|url|frontend|portal)/i;
/** An anchor whose target is interpolated by code or by a template slot. */
const HREF = /href="(\$\{[^}]+\}|\{\{\s*\w+\s*\}\})"/g;
/** An in-app notification deep link written as a literal. */
const LINK_URL = /link_url:\s*(['"`][^'"`]*['"`])/g;

/** A query/fragment parameter or path segment that carries a credential. */
const SECRET_PARAM =
  /[?&#](token|t|code|otp|key|sig|signature|secret|access_token|jwt)=/i;
const SECRET_SEGMENT =
  /\/(\$\{[^}]*(token|code|otp|key|sig|secret)[^}]*\}|(token|code|key|signature)\/)/i;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (
      entry.name.endsWith('.ts') &&
      !/\.(spec|test)\.ts$|spec-helper|fixture|\.d\.ts$/.test(entry.name)
    )
      out.push(full);
  }
  return out;
}

function sitesIn(text: string): string[] {
  const sites: string[] = [];
  for (const m of text.matchAll(BUILT_URL))
    if (LINK_BASE.test(m[2])) sites.push(m[1]);
  for (const m of text.matchAll(HREF)) sites.push(`href=${m[1]}`);
  for (const m of text.matchAll(LINK_URL)) sites.push(`link_url=${m[1]}`);
  return sites;
}

/** `file::site` for every message link site found in backend/src. */
function scanMessageLinkSites(root: string = SRC): string[] {
  const found: string[] = [];
  for (const full of sourceFiles(root)) {
    const file = relative(root, full).split('\\').join('/');
    const text = readFileSync(full, 'utf8');
    if (!SENDER.test(text) && !RENDERER.test(`/${file}`)) continue;
    for (const site of sitesIn(text)) found.push(`${file}::${site}`);
  }
  return found.sort();
}

function carriesSecret(site: string): boolean {
  return SECRET_PARAM.test(site) || SECRET_SEGMENT.test(site);
}

const key = (e: EmailedLinkEntry) => `${e.file}::${e.site}`;

/**
 * The FINDING set is frozen: a link carrying a long-lived or reusable secret
 * may leave this list once fixed, never join it.
 */
const ACKNOWLEDGED_FINDINGS: readonly string[] = [
  'communication/email/email-templates.service.ts::href={{resetUrl}}',
  'communication/email/system-email/resolvers/signup-resume-link.template.ts::${admittedBase}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}',
  'communication/email/system-email/resolvers/signup-resume-link.template.ts::href=${safeResumeUrl}',
];

describe('INV-SEC-185 emailed/messaged link inventory', () => {
  const found = scanMessageLinkSites();
  const listed = EMAILED_LINK_INVENTORY.map(key);

  it('finds the known ceremony and invitation link sites (scanner is live)', () => {
    expect(sourceFiles(SRC).length).toBeGreaterThanOrEqual(3000);
    expect(found).toEqual(
      expect.arrayContaining([
        'auth/web-ceremonies/recovery-ceremony.helper.ts::${this.deps.origin}${LINK_PATHS[purpose]}#token=${issued.token}',
        'identity/invitation-setup-link-delivery.adapter.ts::${origin}${INVITATION_SETUP_PATH}#t=${token}&purpose=setup',
      ]),
    );
  });

  it('every message link site is listed in the inventory', () => {
    expect(found.filter((s) => !listed.includes(s))).toEqual([]);
  });

  it('the inventory is shrink-only: no entry outlives its site, none repeats', () => {
    expect(listed.filter((s) => !found.includes(s))).toEqual([]);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('every entry carries a reason', () => {
    expect(EMAILED_LINK_INVENTORY.length).toBeGreaterThan(0);
    for (const e of EMAILED_LINK_INVENTORY)
      expect([key(e), e.reason.trim().length >= 20]).toEqual([key(e), true]);
  });

  it('a NO_SECRET entry carries no token, code, key or signature', () => {
    const leaking = EMAILED_LINK_INVENTORY.filter(
      (e) => e.class === 'NO_SECRET' && carriesSecret(e.site),
    ).map(key);
    expect(leaking).toEqual([]);
  });

  it('a CEREMONY_LINK or INVITATION token rides in the fragment, from its issuer', () => {
    let checked = 0;
    for (const e of EMAILED_LINK_INVENTORY) {
      if (e.class !== 'CEREMONY_LINK' && e.class !== 'INVITATION') continue;
      // An href entry renders a URL whose builder is listed and checked here.
      if (e.site.startsWith('href=')) continue;
      const text = readFileSync(join(SRC, e.file), 'utf8');
      const issuer =
        e.class === 'CEREMONY_LINK'
          ? /ceremony-link\.store/
          : /invitation-token\.helper/;
      checked += 1;
      expect([key(e), issuer.test(text), /#[^?]*=/.test(e.site)]).toEqual([
        key(e),
        true,
        true,
      ]);
      expect([key(e), /\?[^#]*(token|t)=/.test(e.site)]).toEqual([
        key(e),
        false,
      ]);
    }
    // At least one emailed link of these classes exists and was checked.
    expect(checked).toBeGreaterThan(0);
  });

  it('FINDING entries never grow beyond the acknowledged set', () => {
    const findings = EMAILED_LINK_INVENTORY.filter(
      (e) => e.class === 'FINDING',
    ).map(key);
    expect(findings.filter((f) => !ACKNOWLEDGED_FINDINGS.includes(f))).toEqual(
      [],
    );
  });

  it('carriesSecret recognises token-bearing queries, fragments and segments', () => {
    expect(carriesSecret('${base}/reset?token=${t}')).toBe(true);
    expect(carriesSecret('${base}/accept#t=${t}')).toBe(true);
    expect(carriesSecret('${base}/files/${signedKey}/x')).toBe(true);
    expect(carriesSecret('${base}/login')).toBe(false);
    expect(carriesSecret("link_url='/hod'")).toBe(false);
  });

  it('executes the signup message builder and preserves its unsafe-link finding after HTML escaping', () => {
    const url = signupResumeLinkUrl(
      'https://portal.example.test/resume-signup',
      'synthetic-token&other=value',
      'recipient+fixture@example.test',
    );
    const parsed = new URL(url);
    expect(parsed.searchParams.get('token')).toBe(
      'synthetic-token&other=value',
    );
    expect(parsed.searchParams.get('email')).toBe(
      'recipient+fixture@example.test',
    );
    expect(parsed.searchParams.has('other')).toBe(false);
    const message = signupResumeLinkContent('<recipient>', url);
    expect(message.html).toContain('Hello &lt;recipient&gt;');
    expect(message.html).toContain(url.replaceAll('&', '&amp;'));
    expect(message.text).toContain(url);
    expect(
      EMAILED_LINK_INVENTORY.filter((entry) =>
        entry.file.endsWith('/signup-resume-link.template.ts'),
      ).map((entry) => entry.class),
    ).toEqual(['FINDING', 'FINDING']);
  });
});
