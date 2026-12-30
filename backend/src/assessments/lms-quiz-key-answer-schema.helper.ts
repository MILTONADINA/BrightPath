/**
 * BPB-LMS-QUIZ-MODEL key and answer-entry schemas (FR-003, FR-004, FR-007).
 *
 * `validateKeyPayload` checks that a protected answer key (or rubric
 * reference) matches its question: every key reference must resolve to an
 * option, pair or blank of the question, and an essay carries a rubric, never
 * an auto-grade key. `validateAnswerResponse` checks a learner's versioned
 * answer entry against the question type with the provisional size bounds.
 * Pure: no I/O and no floating-point arithmetic.
 */
import {
  type LmsQuestionType,
  type SchemaVerdict,
  templateBlankIds,
} from './lms-quiz-question-schema.helper';
import { scalarText } from '../common/scalar-text.helper';

/** Provisional answer-entry bounds (O-71-1): essay text 64 KB, others 4 KB. */
export const LMS_ANSWER_ESSAY_MAX_BYTES = 64 * 1024;
export const LMS_ANSWER_OTHER_MAX_BYTES = 4 * 1024;

type Json = Record<string, unknown>;
const ok: SchemaVerdict = { ok: true };
function fail(path: string, reason: string): SchemaVerdict {
  return { ok: false, code: 'QUESTION_SCHEMA_INVALID', path, reason };
}
function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function ids(list: unknown): Set<string> {
  return new Set(
    Array.isArray(list) ? (list as Array<{ id: string }>).map((e) => e.id) : [],
  );
}
function onlyKeys(
  obj: Json,
  allowed: readonly string[],
  path: string,
): SchemaVerdict {
  const extra = Object.keys(obj).find((key) => !allowed.includes(key));
  return extra ? fail(`${path}.${extra}`, 'TYPE_CONFUSION') : ok;
}
function stringList(value: unknown, path: string, max: number): SchemaVerdict {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) {
    return fail(path, 'COUNT_OUT_OF_RANGE');
  }
  const bad = value.findIndex((v) => typeof v !== 'string' || v.trim() === '');
  if (bad >= 0) return fail(`${path}[${bad}]`, 'EMPTY');
  return new Set(value).size === value.length ? ok : fail(path, 'DUPLICATE');
}

/** A bijection from every left id to a distinct right id. */
function pairsCover(
  pairs: unknown,
  left: Set<string>,
  right: Set<string>,
  path: string,
): SchemaVerdict {
  if (!Array.isArray(pairs) || pairs.length !== left.size)
    return fail(path, 'PAIR_COUNT_MISMATCH');
  const seenLeft = new Set<string>();
  const seenRight = new Set<string>();
  for (let i = 0; i < pairs.length; i += 1) {
    const pair: unknown = pairs[i];
    const at = `${path}[${i}]`;
    if (!isObject(pair)) return fail(at, 'NOT_AN_OBJECT');
    const shape = onlyKeys(pair, ['left_id', 'right_id'], at);
    if (!shape.ok) return shape;
    const l = pair.left_id;
    const r = pair.right_id;
    if (typeof l !== 'string' || !left.has(l))
      return fail(`${at}.left_id`, 'UNKNOWN_REFERENCE');
    if (typeof r !== 'string' || !right.has(r))
      return fail(`${at}.right_id`, 'UNKNOWN_REFERENCE');
    if (seenLeft.has(l) || seenRight.has(r)) return fail(at, 'DUPLICATE');
    seenLeft.add(l);
    seenRight.add(r);
  }
  return ok;
}

/** Validate a protected key / rubric against its question. */
export function validateKeyPayload(
  type: LmsQuestionType,
  question: Json,
  key: unknown,
  rubricRef: string | null | undefined,
): SchemaVerdict {
  const hasRubric = typeof rubricRef === 'string' && rubricRef.trim() !== '';
  if (type === 'ESSAY') {
    if (key !== undefined && key !== null)
      return fail('key_payload', 'ESSAY_AUTO_KEY');
    return hasRubric ? ok : fail('rubric_ref', 'MISSING');
  }
  if (!isObject(key)) return fail('key_payload', 'MISSING');
  switch (type) {
    case 'MULTIPLE_CHOICE': {
      const shape = onlyKeys(key, ['correct_option_ids'], 'key_payload');
      if (!shape.ok) return shape;
      const list = stringList(
        key.correct_option_ids,
        'key_payload.correct_option_ids',
        20,
      );
      if (!list.ok) return list;
      const options = ids(question.options);
      const refs = key.correct_option_ids as string[];
      const unknown = refs.findIndex((id) => !options.has(id));
      if (unknown >= 0)
        return fail(
          `key_payload.correct_option_ids[${unknown}]`,
          'UNKNOWN_REFERENCE',
        );
      if (question.allow_multiple !== true && refs.length !== 1) {
        return fail('key_payload.correct_option_ids', 'CONFLICTING_KEY');
      }
      return ok;
    }
    case 'TRUE_FALSE': {
      const shape = onlyKeys(key, ['correct'], 'key_payload');
      if (!shape.ok) return shape;
      return typeof key.correct === 'boolean'
        ? ok
        : fail('key_payload.correct', 'MISSING');
    }
    case 'SHORT_ANSWER': {
      const shape = onlyKeys(key, ['accepted'], 'key_payload');
      return shape.ok
        ? stringList(key.accepted, 'key_payload.accepted', 50)
        : shape;
    }
    case 'MATCHING': {
      const shape = onlyKeys(key, ['pairs'], 'key_payload');
      if (!shape.ok) return shape;
      return pairsCover(
        key.pairs,
        ids(question.left),
        ids(question.right),
        'key_payload.pairs',
      );
    }
    case 'FILL_IN_THE_BLANK': {
      const shape = onlyKeys(key, ['blanks'], 'key_payload');
      if (!shape.ok) return shape;
      if (!isObject(key.blanks)) return fail('key_payload.blanks', 'MISSING');
      const declared = templateBlankIds(scalarText(question.template));
      const provided = Object.keys(key.blanks);
      const missing = declared.find((id) => !provided.includes(id));
      if (missing) return fail(`key_payload.blanks.${missing}`, 'MISSING');
      const extra = provided.find((id) => !declared.includes(id));
      if (extra)
        return fail(`key_payload.blanks.${extra}`, 'UNKNOWN_REFERENCE');
      for (const id of declared) {
        const list = stringList(key.blanks[id], `key_payload.blanks.${id}`, 20);
        if (!list.ok) return list;
      }
      return ok;
    }
  }
  return fail('question_type', 'UNKNOWN_TYPE');
}

/** Validate a learner's answer response for one question version. */
export function validateAnswerResponse(
  type: LmsQuestionType,
  question: Json,
  response: unknown,
): SchemaVerdict {
  if (!isObject(response)) return fail('response', 'NOT_AN_OBJECT');
  const limit =
    type === 'ESSAY' ? LMS_ANSWER_ESSAY_MAX_BYTES : LMS_ANSWER_OTHER_MAX_BYTES;
  if (Buffer.byteLength(JSON.stringify(response), 'utf8') > limit)
    return fail('response', 'TOO_LARGE');
  switch (type) {
    case 'MULTIPLE_CHOICE': {
      const shape = onlyKeys(response, ['option_ids'], 'response');
      if (!shape.ok) return shape;
      const list = stringList(response.option_ids, 'response.option_ids', 20);
      if (!list.ok) return list;
      const options = ids(question.options);
      const chosen = response.option_ids as string[];
      if (chosen.some((id) => !options.has(id)))
        return fail('response.option_ids', 'UNKNOWN_REFERENCE');
      return question.allow_multiple !== true && chosen.length > 1
        ? fail('response.option_ids', 'TOO_MANY')
        : ok;
    }
    case 'TRUE_FALSE': {
      const shape = onlyKeys(response, ['value'], 'response');
      if (!shape.ok) return shape;
      return typeof response.value === 'boolean'
        ? ok
        : fail('response.value', 'MISSING');
    }
    case 'SHORT_ANSWER':
    case 'ESSAY': {
      const shape = onlyKeys(response, ['text'], 'response');
      if (!shape.ok) return shape;
      if (typeof response.text !== 'string')
        return fail('response.text', 'MISSING');
      const max =
        typeof question.max_length === 'number' ? question.max_length : 0;
      return [...response.text].length <= max
        ? ok
        : fail('response.text', 'TOO_LONG');
    }
    case 'MATCHING': {
      const shape = onlyKeys(response, ['pairs'], 'response');
      if (!shape.ok) return shape;
      if (!Array.isArray(response.pairs))
        return fail('response.pairs', 'MISSING');
      const left = ids(question.left);
      const right = ids(question.right);
      const bad = (response.pairs as unknown[]).findIndex(
        (p) =>
          !isObject(p) ||
          !left.has(String(p.left_id)) ||
          !right.has(String(p.right_id)),
      );
      return bad >= 0
        ? fail(`response.pairs[${bad}]`, 'UNKNOWN_REFERENCE')
        : ok;
    }
    case 'FILL_IN_THE_BLANK': {
      const shape = onlyKeys(response, ['blanks'], 'response');
      if (!shape.ok) return shape;
      if (!isObject(response.blanks)) return fail('response.blanks', 'MISSING');
      const declared = new Set(templateBlankIds(scalarText(question.template)));
      const blanks = response.blanks;
      const bad = Object.keys(blanks).find(
        (id) => !declared.has(id) || typeof blanks[id] !== 'string',
      );
      return bad ? fail(`response.blanks.${bad}`, 'UNKNOWN_REFERENCE') : ok;
    }
  }
  return fail('response_type', 'UNKNOWN_TYPE');
}
