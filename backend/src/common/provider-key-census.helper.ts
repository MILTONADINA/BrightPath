/**
 * Feature 80 FR-023: the rules that bind the key custody record to the names
 * the backend consumes. Pure: the caller supplies source and template text.
 * Names only; nothing here reads an environment or holds a value.
 */
import {
  inventoryEntryProblems,
  type SecretInventoryEntry,
} from './security-secret-hygiene.helper';

export const OWNER_DECISION_REQUIRED = 'OWNER_DECISION_REQUIRED';

export interface ProviderKeyEntry extends SecretInventoryEntry {
  /** Who issues the key; `BrightPath` for one the owner generates. */
  issuer: string;
  /** Shipped files that read it, relative to backend/src. */
  read_by: string[];
  /** Text a reader contains when it builds the name instead of spelling it. */
  read_marker?: string;
  short_lived_tokens: 'NOT_APPLICABLE' | 'NOT_ASSESSED';
  /** The owner record that decides `custody_class`, when one does. */
  custody_record?: 'OPS-KEYS-001-CUSTODY';
  /** Open custody questions; required while anything above is undecided. */
  owner_decisions: string[];
}

export interface CustodySources {
  /** Shipped source text by path relative to backend/src. */
  source: ReadonlyMap<string, string>;
  /** Backend env template texts. */
  templates: readonly string[];
}

export interface CustodyGaps {
  unlisted: string[];
  stale: string[];
  wrongReaders: string[];
  missingReaders: string[];
  duplicated: string[];
}

const SECRET_WORDS = new Set(
  (
    'KEY KEYS APIKEY SECRET TOKEN PASS PASSWORD PASSWD PASSKEY PASSPHRASE ' +
    'CREDENTIAL CREDENTIALS PRIVATE ENCRYPTION SIGNING SALT PEPPER DSN KEYSTORE'
  ).split(' '),
);
/** Connection strings and webhook URLs carry their credential inside. */
const SECRET_PATTERN =
  /SERVICE_ROLE|(DATABASE|DIRECT|REDIS)_URL$|(^|_)WEBHOOK(_URL)?$/;

export function isSecretShaped(name: string): boolean {
  return (
    name.split('_').some((word) => SECRET_WORDS.has(word)) ||
    SECRET_PATTERN.test(name)
  );
}

/** Key versions share one custody row: `X_KEY_V2` is `X_KEY`. */
export const custodyName = (name: string): string => name.replace(/_V\d+$/, '');

export function declaredNames(templates: readonly string[]): Set<string> {
  const line = /^[ \t]*(?:#[ \t]*)?([A-Z][A-Z0-9_]*)[ \t]*=/gm;
  return new Set(
    templates.flatMap((text) => [...text.matchAll(line)].map((m) => m[1])),
  );
}

const withoutComments = (code: string): string =>
  code.replace(/^\s*(\*|\/\/|\/\*).*$/gm, '');

const NAME = '([A-Z][A-Z0-9_]*)';
const ENV = '\\b(?:process\\.env|env|environment)';
const QUOTE = '[\'"`]';
/** The access shapes the backend uses; each captures the name it reads. */
const READ_SHAPES: readonly RegExp[] = [
  new RegExp(`${ENV}\\??\\.${NAME}`, 'g'),
  new RegExp(`${ENV}\\??\\[\\s*${QUOTE}${NAME}${QUOTE}`, 'g'),
  new RegExp(
    `\\.(?:get|getOrThrow)(?:<[^>()]*>)?\\(\\s*${QUOTE}${NAME}${QUOTE}`,
    'g',
  ),
  new RegExp(`validatedSecret\\(\\s*${QUOTE}${NAME}${QUOTE}`, 'g'),
  new RegExp(`_(?:ENV|KEY|SECRET)\\s*=\\s*${QUOTE}${NAME}${QUOTE}`, 'g'),
  new RegExp(`\\b\\w*[Kk]ey\\s*:\\s*${QUOTE}${NAME}${QUOTE}`, 'g'),
];
const DESTRUCTURED = /\{([^{}]*)\}\s*=\s*(?:process\.env|env)\b/g;

export function readNames(code: string): string[] {
  const text = withoutComments(code);
  const names = READ_SHAPES.flatMap((shape) =>
    [...text.matchAll(shape)].map((m) => m[1]),
  );
  for (const match of text.matchAll(DESTRUCTURED))
    for (const part of match[1].split(',')) {
      const name = part.split(':')[0].trim();
      if (/^[A-Z][A-Z0-9_]*$/.test(name)) names.push(name);
    }
  return names;
}

function mentions(code: string, marker: string): boolean {
  const literal = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const end = marker.endsWith('_') ? '' : '(?:_V\\d+)?(?![A-Z0-9_])';
  return new RegExp(`(?<![A-Z0-9_])${literal}${end}`).test(
    withoutComments(code),
  );
}

export function censusEntryProblems(entry: ProviderKeyEntry): string[] {
  const problems = inventoryEntryProblems(entry);
  if (!entry.issuer.trim()) problems.push('issuer');
  const noCadence = entry.rotation_procedure.includes(OWNER_DECISION_REQUIRED);
  const open =
    noCadence ||
    entry.short_lived_tokens === 'NOT_ASSESSED' ||
    entry.read_by.length === 0;
  if (open && entry.owner_decisions.length === 0)
    problems.push('owner_decisions');
  if (noCadence && entry.rotation_limit_days !== null)
    problems.push('rotation_limit_days');
  const classOpen = entry.owner_decisions.some((question) =>
    question.startsWith('Custody class'),
  );
  if (!entry.custody_record && !classOpen) problems.push('custody_class');
  return problems;
}

export function custodyGaps(
  input: CustodySources,
  inventory: ReadonlyArray<{ name: string }>,
  census: readonly ProviderKeyEntry[],
  notSecret: Readonly<Record<string, string>>,
): CustodyGaps {
  const listed = [
    ...inventory.map((e) => e.name),
    ...census.map((e) => e.name),
    ...Object.keys(notSecret),
  ];
  const known = new Set(listed);
  const declared = new Set(
    [...declaredNames(input.templates)].map(custodyName),
  );
  const read = [...input.source.values()].flatMap(readNames);
  const consumed = new Set([...declared, ...read.map(custodyName)]);
  const files = [...input.source.values()];
  const marker = new Map(census.map((e) => [e.name, e.read_marker ?? e.name]));
  const mentioned = (name: string): boolean =>
    files.some((code) => mentions(code, marker.get(name) ?? name));

  return {
    unlisted: [...consumed]
      .filter((name) => isSecretShaped(name) && !known.has(name))
      .sort(),
    stale: [...known]
      .filter((name) => !declared.has(name) && !mentioned(name))
      .sort(),
    wrongReaders: census
      .flatMap((e) =>
        e.read_by
          .filter((file) => {
            const code = input.source.get(file);
            return !code || !mentions(code, e.read_marker ?? e.name);
          })
          .map((file) => `${e.name}: ${file}`),
      )
      .sort(),
    missingReaders: census
      .filter((e) => e.read_by.length === 0 && mentioned(e.name))
      .map((e) => e.name)
      .sort(),
    duplicated: [...known]
      .filter((name) => listed.indexOf(name) !== listed.lastIndexOf(name))
      .sort(),
  };
}
