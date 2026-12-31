import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

/**
 * Feature 24 VR-1. PROVISIONAL, ledger BM-092: schema variants admitted for
 * development and staging only, whose admission the owner has not confirmed.
 * A closed list; it is empty before main.
 */
export const PROVISIONAL_SCHEMA_VARIANTS: ReadonlyArray<
  Readonly<{ kind: string; code: string; version: string }>
> = Object.freeze([
  Object.freeze({ kind: 'curriculum', code: 'SCHOOL-DEFINED', version: '1' }),
]);

/**
 * True when a listed variant must be neither offered nor adopted: every
 * runtime that is not marked not release-restricted. Only the literal `false`
 * releases it, so an unanswered or unknown marker withholds it.
 */
export function isWithheldVariant(variant: {
  kind: string;
  code: string;
  version: string;
}): boolean {
  return (
    isReleaseRestrictedRuntime(process.env) !== false &&
    PROVISIONAL_SCHEMA_VARIANTS.some(
      (listed) =>
        listed.kind === variant.kind &&
        listed.code === variant.code &&
        listed.version === variant.version,
    )
  );
}
