import {
  isInertText,
  MATERIAL_TYPE_SOURCES,
  type MaterialSourceKind,
  type Verdict,
} from './lms-content.helper';

/**
 * FR-006 / FR-008 policy inputs a school signs (LB-07: there is no default; a
 * school with no signed policy refuses material operations).
 *
 * Pure: no I/O. lms-content-policy.service.ts applies it inside the signing write.
 */

export interface LmsContentPolicyInput {
  categories: readonly string[];
  locales: readonly string[];
  description_min_chars: number;
  description_max_chars: number;
  review_separation_required: boolean;
}

export interface LmsContentPolicyValue {
  categories: string[];
  locales: string[];
  description_min_chars: number;
  description_max_chars: number;
  review_separation_required: boolean;
}

/** Bounds that mirror the lms_content_policies CHECK constraints and the DTO. */
export const LMS_CONTENT_POLICY_LIMITS = {
  max_categories: 50,
  category_max_chars: 64,
  max_locales: 20,
  description_ceiling: 10000,
} as const;

/** BCP 47 subset: language, optional script, optional region (e.g. `sw`, `fr-CM`, `ar-Arab-EG`). */
const LOCALE_TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-(?:[A-Z]{2}|\d{3}))?$/;

const refuse = (
  refusal: 'POLICY_INVALID' | 'POLICY_TEXT_UNSAFE',
): Verdict<never> => ({ ok: false, refusal });

const codePoints = (text: string): number => Array.from(text).length;

const hasDuplicates = (values: readonly string[]): boolean =>
  new Set(values.map((value) => value.toLocaleLowerCase())).size !==
  values.length;

function validCategories(raw: readonly string[]): Verdict<string[]> {
  const categories = raw.map((value) => value.normalize('NFC').trim());
  if (
    categories.length === 0 ||
    categories.length > LMS_CONTENT_POLICY_LIMITS.max_categories
  ) {
    return refuse('POLICY_INVALID');
  }
  for (const category of categories) {
    // Category names render in every authoring and reading surface: inert text only.
    if (!isInertText(category)) return refuse('POLICY_TEXT_UNSAFE');
    const length = codePoints(category);
    if (length === 0 || length > LMS_CONTENT_POLICY_LIMITS.category_max_chars) {
      return refuse('POLICY_INVALID');
    }
  }
  if (hasDuplicates(categories)) return refuse('POLICY_INVALID');
  return { ok: true, value: categories };
}

/**
 * Validate a school's content policy before it is signed: a closed, unique,
 * inert category list; approved language tags; integer description bounds with
 * min <= max <= ceiling. Returns the normalized value that is stored.
 */
export function validateContentPolicyInput(
  input: LmsContentPolicyInput,
): Verdict<LmsContentPolicyValue> {
  const categories = validCategories(input.categories);
  if (!categories.ok) return categories;
  const locales = input.locales.map((value) => value.trim());
  if (
    locales.length === 0 ||
    locales.length > LMS_CONTENT_POLICY_LIMITS.max_locales ||
    !locales.every((locale) => LOCALE_TAG.test(locale)) ||
    hasDuplicates(locales)
  ) {
    return refuse('POLICY_INVALID');
  }
  const min = input.description_min_chars;
  const max = input.description_max_chars;
  if (
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < 0 ||
    max < 1 ||
    min > max ||
    max > LMS_CONTENT_POLICY_LIMITS.description_ceiling
  ) {
    return refuse('POLICY_INVALID');
  }
  if (typeof input.review_separation_required !== 'boolean') {
    return refuse('POLICY_INVALID');
  }
  return {
    ok: true,
    value: {
      categories: categories.value,
      locales,
      description_min_chars: min,
      description_max_chars: max,
      review_separation_required: input.review_separation_required,
    },
  };
}

/** True when a stored policy row carries exactly this normalized value (intent replay). */
export function sameContentPolicy(
  stored: LmsContentPolicyInput,
  value: LmsContentPolicyValue,
): boolean {
  const sameList = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((item, index) => item === b[index]);
  return (
    sameList(stored.categories, value.categories) &&
    sameList(stored.locales, value.locales) &&
    stored.description_min_chars === value.description_min_chars &&
    stored.description_max_chars === value.description_max_chars &&
    stored.review_separation_required === value.review_separation_required
  );
}

export interface LmsMaterialSourceRule {
  material_type: string;
  allowed_sources: MaterialSourceKind[];
}

/**
 * FR-008: the source kind(s) each material type may carry - the same table the
 * create and draft-edit paths enforce - so an authoring client shows only the
 * source field the type allows. Sorted for a stable response.
 */
export function materialSourceRules(): LmsMaterialSourceRule[] {
  return Object.entries(MATERIAL_TYPE_SOURCES)
    .map(([material_type, sources]) => ({
      material_type,
      allowed_sources: [...sources],
    }))
    .sort((a, b) => a.material_type.localeCompare(b.material_type));
}
