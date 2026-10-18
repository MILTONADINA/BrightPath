/**
 * INV-SEC-033: the ONE runtime guard for SQL identifiers (table, column,
 * alias, lock mode) that are spliced into a statement through `Prisma.raw`.
 * Values travel as bound parameters; identifiers cannot, so they must pass
 * this guard first. It is a shape check (plain identifier, never quoted or
 * escaped) and, when `allowed` is given, an exact allow-list: a closed set such
 * as the row lock modes admits only its members. Anything else is refused.
 */

/** PostgreSQL truncates identifiers at NAMEDATALEN - 1 bytes. */
const MAX_IDENTIFIER_PART_LENGTH = 63;

const LOWER_PART = `[a-z][a-z0-9_]{0,${MAX_IDENTIFIER_PART_LENGTH - 1}}`;
const ANY_CASE_PART = `[A-Za-z][A-Za-z0-9_]{0,${MAX_IDENTIFIER_PART_LENGTH - 1}}`;

const PLAIN = new RegExp(`^${LOWER_PART}$`);
const QUALIFIED = new RegExp(`^${LOWER_PART}(\\.${LOWER_PART})?$`);
const PLAIN_ANY_CASE = new RegExp(`^${ANY_CASE_PART}$`);
const QUALIFIED_ANY_CASE = new RegExp(
  `^${ANY_CASE_PART}(\\.${ANY_CASE_PART})?$`,
);

/**
 * Reserved words an unquoted identifier can never be (PostgreSQL would parse
 * them as syntax, e.g. an alias named `user` or `select`). The shape path
 * refuses them; a closed `allowed` set is exact membership and unaffected.
 */
const RESERVED_WORDS: ReadonlySet<string> = new Set([
  'all',
  'analyse',
  'analyze',
  'and',
  'any',
  'array',
  'as',
  'asc',
  'both',
  'case',
  'cast',
  'check',
  'collate',
  'column',
  'constraint',
  'create',
  'current_date',
  'current_role',
  'current_time',
  'current_timestamp',
  'current_user',
  'default',
  'desc',
  'distinct',
  'do',
  'else',
  'end',
  'except',
  'false',
  'fetch',
  'for',
  'foreign',
  'from',
  'grant',
  'group',
  'having',
  'in',
  'initially',
  'intersect',
  'into',
  'leading',
  'limit',
  'localtime',
  'localtimestamp',
  'not',
  'null',
  'offset',
  'on',
  'only',
  'or',
  'order',
  'placing',
  'primary',
  'references',
  'returning',
  'select',
  'session_user',
  'some',
  'symmetric',
  'table',
  'then',
  'to',
  'trailing',
  'true',
  'union',
  'unique',
  'user',
  'using',
  'variadic',
  'when',
  'where',
  'window',
  'with',
]);

export interface SafeIdentifierOptions {
  /** Accept one optional `schema.name` / `alias.column` qualifier. */
  qualified?: boolean;
  /** Accept upper-case letters (aliases, SQL keywords such as lock modes). */
  allowUppercase?: boolean;
  /**
   * Closed set of accepted values (exact, case-sensitive match). When given,
   * membership is the only test: use it for SQL keywords such as lock modes.
   */
  allowed?: readonly string[];
  /** Prefix for the error message, e.g. the calling guard's name. */
  errorPrefix?: string;
}

function patternFor(options: SafeIdentifierOptions): RegExp {
  if (options.qualified) {
    return options.allowUppercase ? QUALIFIED_ANY_CASE : QUALIFIED;
  }
  return options.allowUppercase ? PLAIN_ANY_CASE : PLAIN;
}

function hasReservedPart(name: string): boolean {
  return name.split('.').some((part) => RESERVED_WORDS.has(part.toLowerCase()));
}

/**
 * Returns `name` unchanged when it is a safe identifier, otherwise throws.
 * Default shape is lower-snake `[a-z][a-z0-9_]*` (a letter first), at most 63
 * characters per part. No quotes, whitespace, semicolons, comments or other punctuation are
 * ever accepted.
 */
export function assertSafeIdentifier(
  name: unknown,
  what: string,
  options: SafeIdentifierOptions = {},
): string {
  if (
    typeof name !== 'string' ||
    !(options.allowed
      ? options.allowed.includes(name)
      : patternFor(options).test(name) && !hasReservedPart(name))
  ) {
    throw new Error(
      `${options.errorPrefix ? `${options.errorPrefix}: ` : ''}` +
        `refusing to build SQL with an unsafe ${what} identifier ` +
        `${JSON.stringify(name)}`,
    );
  }
  return name;
}
