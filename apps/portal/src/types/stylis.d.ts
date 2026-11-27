/**
 * Minimal typing for the `stylis` runtime (v4 ships no declaration files and
 * @types/stylis is not a portal dependency). Only the surface the portal uses
 * is declared: the `prefixer` middleware passed to Emotion's `stylisPlugins`.
 * Parameters are `unknown` so the function stays assignable to Emotion's
 * StylisPlugin signature without importing its element types.
 */
declare module 'stylis' {
  export function prefixer(
    element: unknown,
    index: number,
    children: unknown[],
    callback: unknown,
  ): string | void;
}
