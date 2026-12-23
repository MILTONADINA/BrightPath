/** Product source texts keyed by their path under apps/portal/src. */
export type PortalSources = Record<string, string>;

export const BINDING_TABLE: string;

export function census(files: PortalSources): {
  ids: Array<{ id: string; at: string }>;
  passed: string[];
  unread: string[];
};

export function endpointReaders(files: PortalSources): string[];
