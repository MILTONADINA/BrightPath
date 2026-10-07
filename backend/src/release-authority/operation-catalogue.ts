import { createHash } from 'node:crypto';
import { OPERATION_CATALOGUE_SOURCE } from './operation-catalogue.generated';

/**
 * INV-AUTHZ-031 — the runtime view of the generated operation catalogue
 * (ADR-007 §1/§3). Parsing is strict: an unknown field, kind, class or
 * identifier shape, a dangling child, a duplicate, or disagreeing counts is a
 * corrupt catalogue, and a corrupt catalogue admits nothing.
 */
export const OPERATION_KINDS = [
  'HTTP_ROUTE',
  'EDGE_FUNCTION',
  'SCHEDULE',
  'QUEUE_JOB',
  'STARTUP_EFFECT',
] as const;
export type OperationKind = (typeof OPERATION_KINDS)[number];

export const AUTHENTICATION_CLASSES = [
  'RELEASE_PROBE',
  'PUBLIC',
  'USER_SESSION',
  'CRON_SECRET',
  'SERVICE_ROLE_BEARER',
  'AUTH_HOOK_SECRET',
  'UNRESOLVED',
  'EDGE_CONTAINED',
  'SCHEDULER',
  'WORKER',
  'STARTUP',
] as const;
export type AuthenticationClass = (typeof AUTHENTICATION_CLASSES)[number];

export interface CatalogueEntry {
  readonly id: string;
  readonly kind: OperationKind;
  readonly auth: AuthenticationClass;
  readonly bindings: ReadonlyArray<readonly [string, string]>;
  readonly source: string;
  readonly handler: string | null;
  readonly published: boolean;
  readonly guards: readonly string[];
  readonly throttle: 'GLOBAL' | 'SKIPPED' | 'CUSTOM' | null;
  readonly children: readonly string[];
}

export interface OperationCatalogue {
  readonly digest: string;
  readonly defaultAvailability: 'DISABLED';
  readonly counts: Readonly<Record<string, number>>;
  readonly entries: ReadonlyMap<string, CatalogueEntry>;
  readonly retired: ReadonlySet<string>;
}

export class OperationCatalogueError extends Error {
  constructor(reason: string) {
    super(`Operation catalogue rejected: ${reason}`);
    this.name = 'OperationCatalogueError';
  }
}

const SCHEMA = 'brightpath.operation-catalogue/v1';
const ROOT_KEYS = [
  'counts',
  'default_availability',
  'entries',
  'global_prefix',
  'retired',
  'schema',
];
const ENTRY_KEYS = [
  'auth',
  'bindings',
  'children',
  'guards',
  'handler',
  'id',
  'kind',
  'published',
  'source',
  'throttle',
];
const ID_SHAPES: Record<OperationKind, RegExp> = {
  HTTP_ROUTE: /^http\.[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*$/,
  EDGE_FUNCTION: /^edge\.[a-z0-9][a-z0-9-]*$/,
  SCHEDULE: /^cron\.[a-z0-9-]+(?:\.[a-z0-9-]+)*$/,
  QUEUE_JOB: /^queue\.[a-z0-9-]+\.[a-z0-9-]+$/,
  STARTUP_EFFECT: /^startup\.[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*$/,
};
const COUNT_KEYS: Record<OperationKind, string> = {
  HTTP_ROUTE: 'http',
  EDGE_FUNCTION: 'edge',
  SCHEDULE: 'schedule',
  QUEUE_JOB: 'queue',
  STARTUP_EFFECT: 'startup',
};
const THROTTLES = new Set(['GLOBAL', 'SKIPPED', 'CUSTOM', null]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return JSON.stringify(Object.keys(value).sort()) === JSON.stringify(keys);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function parseEntry(value: unknown): CatalogueEntry {
  if (!isRecord(value) || !exactKeys(value, ENTRY_KEYS)) {
    throw new OperationCatalogueError('an entry has missing or unknown fields');
  }
  const kind = value.kind as OperationKind;
  if (!OPERATION_KINDS.includes(kind)) {
    throw new OperationCatalogueError(`unknown kind ${String(value.kind)}`);
  }
  if (!AUTHENTICATION_CLASSES.includes(value.auth as AuthenticationClass)) {
    throw new OperationCatalogueError(`unknown class ${String(value.auth)}`);
  }
  if (typeof value.id !== 'string' || !ID_SHAPES[kind].test(value.id)) {
    throw new OperationCatalogueError(`identifier does not match ${kind}`);
  }
  const bindings = value.bindings;
  if (
    !Array.isArray(bindings) ||
    bindings.length === 0 ||
    !bindings.every((binding) => isStringArray(binding) && binding.length === 2)
  ) {
    throw new OperationCatalogueError(`${value.id} has malformed bindings`);
  }
  if (
    typeof value.source !== 'string' ||
    (value.handler !== null && typeof value.handler !== 'string') ||
    typeof value.published !== 'boolean' ||
    !isStringArray(value.guards) ||
    !isStringArray(value.children) ||
    !THROTTLES.has(value.throttle as string | null)
  ) {
    throw new OperationCatalogueError(`${value.id} has a malformed field`);
  }
  return value as unknown as CatalogueEntry;
}

/** Parse and validate catalogue JSON; throws OperationCatalogueError. */
export function parseOperationCatalogue(source: string): OperationCatalogue {
  let root: unknown;
  try {
    root = JSON.parse(source);
  } catch {
    throw new OperationCatalogueError('invalid JSON');
  }
  if (!isRecord(root) || !exactKeys(root, ROOT_KEYS)) {
    throw new OperationCatalogueError('missing or unknown top-level fields');
  }
  if (root.schema !== SCHEMA || root.default_availability !== 'DISABLED') {
    throw new OperationCatalogueError('unsupported schema or availability');
  }
  if (!Array.isArray(root.entries) || !isStringArray(root.retired)) {
    throw new OperationCatalogueError('entries and retired must be arrays');
  }
  const entries = new Map<string, CatalogueEntry>();
  const counts: Record<string, number> = { total: 0 };
  for (const key of Object.values(COUNT_KEYS)) counts[key] = 0;
  for (const raw of root.entries as unknown[]) {
    const entry = parseEntry(raw);
    if (entries.has(entry.id)) {
      throw new OperationCatalogueError(`duplicate identifier ${entry.id}`);
    }
    entries.set(entry.id, entry);
    counts[COUNT_KEYS[entry.kind]] += 1;
    counts.total += 1;
  }
  for (const entry of entries.values()) {
    if (entry.children.some((child) => !entries.has(child))) {
      throw new OperationCatalogueError(
        `${entry.id} has an uncatalogued child`,
      );
    }
  }
  const declared = root.counts;
  if (
    !isRecord(declared) ||
    !exactKeys(declared, Object.keys(counts).sort()) ||
    Object.keys(counts).some((key) => declared[key] !== counts[key])
  ) {
    throw new OperationCatalogueError('counts disagree with the entries');
  }
  const retired = new Set(root.retired);
  if ([...retired].some((id) => entries.has(id))) {
    throw new OperationCatalogueError('a retired identifier is catalogued');
  }
  return {
    digest: `sha256:${createHash('sha256').update(source).digest('hex')}`,
    defaultAvailability: 'DISABLED',
    counts,
    entries,
    retired,
  };
}

/** ADR-007 §7: the identifier is derived from the invoked handler, never input. */
export function httpCatalogueOperationId(
  className: string,
  handlerName: string,
): string {
  return `http.${className}.${handlerName}`;
}

export function lookupHttpOperation(
  catalogue: OperationCatalogue,
  className: string,
  handlerName: string,
): CatalogueEntry | undefined {
  const entry = catalogue.entries.get(
    httpCatalogueOperationId(className, handlerName),
  );
  return entry?.kind === 'HTTP_ROUTE' ? entry : undefined;
}

let parsed: OperationCatalogue | undefined;

/** The deployed catalogue, parsed once per process; throws if corrupt. */
export function operationCatalogue(): OperationCatalogue {
  parsed ??= parseOperationCatalogue(OPERATION_CATALOGUE_SOURCE);
  return parsed;
}
