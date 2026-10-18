interface InteractivePageMetaOptions {
  requireGeneration?: boolean;
}

export interface InteractivePageMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  generation?: string;
}

export interface GenerationBoundInteractivePageMeta extends InteractivePageMeta {
  generation: string;
}

const MD5_HEX = /^[a-f0-9]{32}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Fail closed before an infinite-query hook can reinterpret malformed metadata as EOF. */
export function hasValidInteractivePageMeta(
  value: unknown,
  options: { requireGeneration: true },
): value is GenerationBoundInteractivePageMeta;
export function hasValidInteractivePageMeta(
  value: unknown,
  options?: InteractivePageMetaOptions,
): value is InteractivePageMeta;
export function hasValidInteractivePageMeta(
  value: unknown,
  options: InteractivePageMetaOptions = {},
): value is InteractivePageMeta {
  if (!isRecord(value)) return false;
  const cursorIsValid =
    value.nextCursor === null ||
    (typeof value.nextCursor === 'string' &&
      value.nextCursor.length > 0 &&
      value.nextCursor.length <= 2048);
  const hasCursor = typeof value.nextCursor === 'string';
  return (
    isNonNegativeSafeInteger(value.total) &&
    isNonNegativeSafeInteger(value.limit) &&
    value.limit >= 1 &&
    value.limit <= 100 &&
    typeof value.hasMore === 'boolean' &&
    cursorIsValid &&
    value.hasMore === hasCursor &&
    (!options.requireGeneration ||
      (typeof value.generation === 'string' &&
        MD5_HEX.test(value.generation)))
  );
}

/** A continuation must contribute at least one row before advertising another page. */
export function interactivePageProgresses(
  data: readonly unknown[],
  meta: { hasMore: boolean },
): boolean {
  return !meta.hasMore || data.length > 0;
}
