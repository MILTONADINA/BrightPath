import type { Prisma } from '@prisma/client';

type StoredState = {
  completed_steps?: string[] | null;
  metadata?: Prisma.JsonValue | null;
};

/** Server-only replay bookkeeping kept inside `metadata`; never sent to clients. */
const INTERNAL_METADATA_KEYS = ['applied_correlation_ids'];

function publicMetadata(metadata: Prisma.JsonValue | null): object {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(metadata).filter(
      ([k]) => !INTERNAL_METADATA_KEYS.includes(k),
    ),
  );
}

/**
 * Client view of a stored onboarding row: the text[] step column is returned as
 * the integer indices the client sent, and replay bookkeeping is removed.
 */
export function toOnboardingStateView<T extends StoredState>(row: T) {
  const { completed_steps, metadata, ...rest } = row;
  return {
    ...rest,
    ...(completed_steps
      ? { completed_steps: completed_steps.map(Number) }
      : {}),
    ...(metadata !== undefined ? { metadata: publicMetadata(metadata) } : {}),
  };
}
