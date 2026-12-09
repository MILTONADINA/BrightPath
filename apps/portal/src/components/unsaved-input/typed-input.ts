/**
 * True when any text field holds a non-blank value. Screens pass their form state
 * to `useUnsavedInputGuard` through this, so "typed" means the same thing everywhere.
 */
export function hasTypedInput(values: object): boolean {
  return Object.values(values).some((value) => typeof value === 'string' && value.trim() !== '');
}
