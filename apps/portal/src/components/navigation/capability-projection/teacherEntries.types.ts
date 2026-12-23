/** What one teacher navigation entry opens and calls (P1-56). */
export interface EntryDeclaration {
  /** Screen module the entry's route mounts, relative to apps/portal/src. */
  screen: string;
  /** The operations without which the screen shows nothing: a release build admits the route on these. */
  opens: readonly string[];
  /** Operation name to release-catalogue requirement; null is uncatalogued. */
  operations: Readonly<Record<string, string | null>>;
}

export type EntryDeclarations = Readonly<Record<string, EntryDeclaration>>;
