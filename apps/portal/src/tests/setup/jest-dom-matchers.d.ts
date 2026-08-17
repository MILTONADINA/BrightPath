/**
 * Type augmentation for the jest-dom (and jest-axe) matchers.
 *
 * setup-tests.ts registers them at RUNTIME via `expect.extend(matchers)`, which
 * adds no types — so every `expect(el).toBeInTheDocument()` was a TS2339. That
 * accounted for ~1,660 of the portal's type errors (1,481 toBeInTheDocument, 110
 * toBeDisabled, 39 toHaveTextContent, 30 toHaveAttribute, 32 toHaveNoViolations)
 * and, worse, meant a MISSPELLED matcher name was invisible to tsc: the
 * assertion silently did nothing while the test still passed.
 *
 * Vitest 4 exposes the matcher interfaces on 'vitest', so augmenting there gives
 * every spec real matcher typing.
 */
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';

declare module 'vitest' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Assertion<T = unknown> extends TestingLibraryMatchers<T, void> {
    /** jest-axe: accessibility violations for a rendered container. */
    toHaveNoViolations(): void;
  }
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AsymmetricMatchersContaining
    extends TestingLibraryMatchers<unknown, void> {}
}
