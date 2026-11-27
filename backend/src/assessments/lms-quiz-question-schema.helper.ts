/**
 * BPB-LMS-QUIZ-MODEL typed question schemas, schema version 1 (FR-003, US-71.2).
 *
 * Each enabled question type accepts exactly the payload its versioned schema
 * permits: unknown keys are type confusion, and missing or conflicting
 * options, pairs or blanks are refused with the failing path. The answer key
 * and rubric are never part of a question payload; they are validated here
 * against the question but stored in the protected partition (FR-004).
 * Pure: no I/O, no clock, no floating-point arithmetic.
 */

export const LMS_QUESTION_TYPES = [
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'ESSAY',
  'MATCHING',
  'FILL_IN_THE_BLANK',
] as const;
export type LmsQuestionType = (typeof LMS_QUESTION_TYPES)[number];

export const LMS_QUESTION_SCHEMA_VERSION = 1;

/** Provisional body bounds (spec API Requirements, O-71-1 / OWNER-UX-001). */
export const LMS_QUESTION_PAYLOAD_MAX_BYTES = 32 * 1024;
export const LMS_QUIZ_MAX_QUESTIONS_PER_VERSION = 200;

export type SchemaVerdict =
  | { ok: true }
  | {
      ok: false;
      code: 'QUESTION_SCHEMA_INVALID';
      path: string;
      reason: string;
    };

type Json = Record<string, unknown>;
interface Labeled {
  id: string;
  text: string;
}

const ok: SchemaVerdict = { ok: true };
function fail(path: string, reason: string): SchemaVerdict {
  return { ok: false, code: 'QUESTION_SCHEMA_INVALID', path, reason };
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function onlyKeys(
  obj: Json,
  allowed: readonly string[],
  path: string,
): SchemaVerdict {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) return fail(`${path}.${key}`, 'TYPE_CONFUSION');
  }
  return ok;
}

/** A list of `{id, text}` entries with unique ids and unique non-empty text. */
function labeledList(
  value: unknown,
  path: string,
  min: number,
  max: number,
): SchemaVerdict {
  if (!Array.isArray(value)) return fail(path, 'MISSING');
  if (value.length < min || value.length > max)
    return fail(path, 'COUNT_OUT_OF_RANGE');
  const ids = new Set<string>();
  const texts = new Set<string>();
  for (let i = 0; i < value.length; i += 1) {
    const entry: unknown = value[i];
    const at = `${path}[${i}]`;
    if (!isObject(entry)) return fail(at, 'NOT_AN_OBJECT');
    const shape = onlyKeys(entry, ['id', 'text'], at);
    if (!shape.ok) return shape;
    if (!nonEmpty(entry.id)) return fail(`${at}.id`, 'EMPTY');
    if (!nonEmpty(entry.text)) return fail(`${at}.text`, 'EMPTY');
    if (ids.has(entry.id)) return fail(`${at}.id`, 'DUPLICATE');
    const normalized = entry.text.trim().toLowerCase();
    if (texts.has(normalized)) return fail(`${at}.text`, 'DUPLICATE');
    ids.add(entry.id);
    texts.add(normalized);
  }
  return ok;
}

function boundedInt(
  value: unknown,
  path: string,
  min: number,
  max: number,
): SchemaVerdict {
  if (typeof value !== 'number' || !Number.isInteger(value))
    return fail(path, 'NOT_AN_INTEGER');
  if (value < min || value > max) return fail(path, 'OUT_OF_RANGE');
  return ok;
}

/** `{{blank_id}}` tokens in a fill-in-the-blank template. */
export function templateBlankIds(template: string): string[] {
  return [...template.matchAll(/\{\{([A-Za-z0-9_-]{1,64})\}\}/g)].map(
    (m) => m[1],
  );
}

const VALIDATORS: Record<LmsQuestionType, (p: Json) => SchemaVerdict> = {
  MULTIPLE_CHOICE: (p) => {
    const shape = onlyKeys(p, ['options', 'allow_multiple'], 'payload');
    if (!shape.ok) return shape;
    if (
      p.allow_multiple !== undefined &&
      typeof p.allow_multiple !== 'boolean'
    ) {
      return fail('payload.allow_multiple', 'NOT_A_BOOLEAN');
    }
    return labeledList(p.options, 'payload.options', 2, 20);
  },
  // True/false carries no options at all: any option list is type confusion.
  TRUE_FALSE: (p) => onlyKeys(p, [], 'payload'),
  SHORT_ANSWER: (p) => {
    const shape = onlyKeys(p, ['max_length'], 'payload');
    if (!shape.ok) return shape;
    return boundedInt(p.max_length, 'payload.max_length', 1, 1000);
  },
  ESSAY: (p) => {
    const shape = onlyKeys(p, ['max_length'], 'payload');
    if (!shape.ok) return shape;
    return boundedInt(p.max_length, 'payload.max_length', 1, 65536);
  },
  MATCHING: (p) => {
    const shape = onlyKeys(p, ['left', 'right'], 'payload');
    if (!shape.ok) return shape;
    const left = labeledList(p.left, 'payload.left', 2, 50);
    if (!left.ok) return left;
    const right = labeledList(p.right, 'payload.right', 2, 50);
    if (!right.ok) return right;
    if ((p.left as unknown[]).length !== (p.right as unknown[]).length) {
      return fail('payload.right', 'UNEQUAL_SIDES');
    }
    const leftIds = new Set((p.left as Labeled[]).map((e) => e.id));
    const clash = (p.right as Labeled[]).findIndex((e) => leftIds.has(e.id));
    return clash >= 0 ? fail(`payload.right[${clash}].id`, 'DUPLICATE') : ok;
  },
  FILL_IN_THE_BLANK: (p) => {
    const shape = onlyKeys(p, ['template', 'blanks'], 'payload');
    if (!shape.ok) return shape;
    if (!nonEmpty(p.template)) return fail('payload.template', 'EMPTY');
    if (
      !Array.isArray(p.blanks) ||
      p.blanks.length < 1 ||
      p.blanks.length > 50
    ) {
      return fail('payload.blanks', 'COUNT_OUT_OF_RANGE');
    }
    const declared = new Set<string>();
    for (let i = 0; i < p.blanks.length; i += 1) {
      const blank: unknown = p.blanks[i];
      if (!isObject(blank))
        return fail(`payload.blanks[${i}]`, 'NOT_AN_OBJECT');
      const bShape = onlyKeys(blank, ['id'], `payload.blanks[${i}]`);
      if (!bShape.ok) return bShape;
      if (!nonEmpty(blank.id)) return fail(`payload.blanks[${i}].id`, 'EMPTY');
      if (declared.has(blank.id))
        return fail(`payload.blanks[${i}].id`, 'DUPLICATE');
      declared.add(blank.id);
    }
    const used = templateBlankIds(p.template);
    if (new Set(used).size !== used.length)
      return fail('payload.template', 'DUPLICATE_BLANK');
    if (used.length !== declared.size || used.some((id) => !declared.has(id))) {
      return fail('payload.template', 'BLANK_MISMATCH');
    }
    return ok;
  },
};

/** Validate one question's prompt, typed payload and serialized size. */
export function validateQuestionPayload(
  type: string,
  prompt: unknown,
  payload: unknown,
): SchemaVerdict {
  if (!(LMS_QUESTION_TYPES as readonly string[]).includes(type)) {
    return fail('question_type', 'UNKNOWN_TYPE');
  }
  if (!nonEmpty(prompt)) return fail('prompt', 'EMPTY');
  if (!isObject(payload)) return fail('payload', 'NOT_AN_OBJECT');
  if (
    Buffer.byteLength(JSON.stringify(payload), 'utf8') >
    LMS_QUESTION_PAYLOAD_MAX_BYTES
  ) {
    return fail('payload', 'TOO_LARGE');
  }
  return VALIDATORS[type as LmsQuestionType](payload);
}

/** Identifier sets that a localized variant must preserve exactly. */
export function questionIdentitySets(
  type: LmsQuestionType,
  payload: Json,
): Record<string, string[]> {
  const ids = (list: unknown) =>
    Array.isArray(list) ? (list as Labeled[]).map((e) => e.id).sort() : [];
  if (type === 'MULTIPLE_CHOICE') return { options: ids(payload.options) };
  if (type === 'MATCHING')
    return { left: ids(payload.left), right: ids(payload.right) };
  if (type === 'FILL_IN_THE_BLANK') return { blanks: ids(payload.blanks) };
  return {};
}

/**
 * Accessibility block: a required text alternative plus optional localized
 * variants. Every variant must keep the base question's exact semantics: the
 * same type-specific payload shape and the same option, pair or blank ids.
 */
export function validateAccessibility(
  type: LmsQuestionType,
  payload: Json,
  accessibility: unknown,
): SchemaVerdict {
  if (!isObject(accessibility)) return fail('accessibility', 'MISSING');
  const shape = onlyKeys(
    accessibility,
    ['text_alternative', 'locales'],
    'accessibility',
  );
  if (!shape.ok) return shape;
  if (!nonEmpty(accessibility.text_alternative)) {
    return fail('accessibility.text_alternative', 'EMPTY');
  }
  if (accessibility.locales === undefined) return ok;
  if (!isObject(accessibility.locales))
    return fail('accessibility.locales', 'NOT_AN_OBJECT');
  const base = JSON.stringify(questionIdentitySets(type, payload));
  for (const [locale, variant] of Object.entries(accessibility.locales)) {
    const at = `accessibility.locales.${locale}`;
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(locale))
      return fail(at, 'INVALID_LOCALE');
    if (!isObject(variant)) return fail(at, 'NOT_AN_OBJECT');
    const vShape = onlyKeys(
      variant,
      ['prompt', 'payload', 'text_alternative'],
      at,
    );
    if (!vShape.ok) return vShape;
    const inner = validateQuestionPayload(
      type,
      variant.prompt,
      variant.payload ?? {},
    );
    if (!inner.ok) return fail(`${at}.${inner.path}`, inner.reason);
    if (
      JSON.stringify(questionIdentitySets(type, variant.payload as Json)) !==
      base
    ) {
      return fail(`${at}.payload`, 'SEMANTICS_DIFFER');
    }
  }
  return ok;
}
