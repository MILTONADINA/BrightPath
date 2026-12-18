import { readFileSync } from 'fs';
import {
  repoRelative,
  stripComments,
  walkSourceFiles,
} from '../invariants/invariant-source-scan.spec-helper';

/**
 * SEC-132 class sweep, INV-SEC-272: a hand-rolled markup or scheme stripper
 * removes a token once and can join the text around it into a new one
 * (`javas<x>cript:`, `<scr<b>ipt>`). Every source file under backend/src and
 * supabase/functions whose code holds a tag, end-tag, script/style, event
 * handler or active-scheme pattern is listed here with the reviewed reason it
 * is safe. A new such file fails until it is routed through the hardened
 * helper (rich-content-allowlist.helper.ts) or reviewed; an entry whose file no
 * longer matches fails as stale, so the list cannot rot.
 */
const ROOTS = ['backend/src', 'supabase/functions'];

/** Code shapes of a tag/scheme/handler pattern (comments are removed first). */
const SIGNATURES: readonly { name: string; pattern: RegExp }[] = [
  { name: 'tag-class', pattern: /<\[\^>\]/ },
  { name: 'end-tag', pattern: /<\\\/\??/ },
  { name: 'element-group', pattern: /<\\?\((?:\?:)?(?:script|style)\b/i },
  // Script markers only: `<style>` is the opening of every HTML template an
  // edge function renders, and a template is not a stripper.
  { name: 'script-literal', pattern: /<script\b|<\\?\/script\b/i },
  {
    name: 'scheme-alternation',
    pattern: /\(\??:?javascript\||javascript\|vbscript|vbscript\|data/i,
  },
  { name: 'event-handler', pattern: /on\\w\+|on\[a-z\]\+?\\s\*=/ },
];

/** Reviewed files and why each is safe. Keys are repo-relative paths. */
const DETECTOR =
  'refuse-only detector: the pattern is used with .test() to reject input and never removes text, so nothing can be joined into a new token';
const REVIEWED: Readonly<Record<string, string>> = {
  'backend/src/common/rich-content-allowlist.helper.ts':
    'the hardened helper: bounded fixed-point removal, reference decoding and output encoding (G3.6.rich-text-property.spec.ts)',
  'backend/src/common/linear-tag-strip.helper.ts':
    'single-pass <[^>]*> removal, but no complete tag can survive it (every < before the last > starts a match) and its output is never rendered: emailPreviewText feeds only the sensitive-preview refusal gate, and EmailSenderService.stripHtml has no production caller',
  'backend/src/common/graph-alumni-profile-consent-policy-helper.ts': `${DETECTOR}; output goes through escapeFreeText`,
  'backend/src/lms/lms-discussion-unlocking.helper.ts': DETECTOR,
  'backend/src/lms/lms-submission-payload.helper.ts': DETECTOR,
  'backend/src/export/cohort-export-snapshot.helper.ts': `${DETECTOR} (refuses an HTML/script export body)`,
  'backend/src/common/security-content/detected-file-type.helper.ts':
    'file-type sniffer: classifies uploaded bytes as active content and refuses them; removes nothing',
  'backend/src/common/surface-credential-paths.helper.ts':
    'source scanner: <[^>]*> matches a TypeScript generic in createClient<...>( and never touches user content',
  'backend/src/integrations/integrations-provider-gate.helper.ts':
    'placeholder-secret detector: <[^>]*> recognises a "<your-key>" placeholder value and refuses it; removes nothing',
};

function signaturesIn(code: string): string[] {
  const text = stripComments(code);
  return SIGNATURES.filter((s) => s.pattern.test(text)).map((s) => s.name);
}

function census(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const root of ROOTS) {
    for (const file of walkSourceFiles(root)) {
      const hits = signaturesIn(readFileSync(file, 'utf8'));
      if (hits.length > 0) found.set(repoRelative(file), hits);
    }
  }
  return found;
}

describe('SEC-132 markup/scheme stripper census (INV-SEC-272)', () => {
  it('the scanner can fail: it flags each stripper shape and passes plain code', () => {
    for (const shape of [
      "x.replace(/<[^>]*>/g, '')",
      "x.replace(/<\\/?b>/g, '')",
      "x.replace(/<(script|style)[\\s\\S]*?<\\/\\1>/gi, '')",
      "x.replace(/(javascript|vbscript):/gi, '')",
      "x.replace(/\\bon\\w+\\s*=/gi, '')",
      "html.split('<script')",
    ]) {
      expect([shape, signaturesIn(shape)]).not.toEqual([shape, []]);
    }
    for (const plain of [
      "x.replace(/</g, '&lt;')",
      '// x.replace(/<[^>]*>/g, "")',
      "if (a < b && c > d) return 'javascript';",
    ]) {
      expect([plain, signaturesIn(plain)]).toEqual([plain, []]);
    }
  });

  it('every file holding a tag/scheme pattern is reviewed', () => {
    const unreviewed = [...census()]
      .filter(([file]) => REVIEWED[file] === undefined)
      .map(([file, hits]) => `${file}: ${hits.join(', ')}`);
    expect(unreviewed).toEqual([]);
  });

  it('no reviewed entry is stale', () => {
    const found = census();
    expect(Object.keys(REVIEWED).filter((file) => !found.has(file))).toEqual(
      [],
    );
  });
});
