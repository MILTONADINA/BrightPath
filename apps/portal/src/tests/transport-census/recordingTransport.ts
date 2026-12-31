/**
 * The requests a module's exports actually send, recorded by a stand-in for the
 * backend client. Each export is invoked; nothing is read from its source.
 */

export interface SentRequest {
  /** Lower case, as the published document writes it. */
  method: string;
  /** As handed to the client: relative to /api/v1. */
  url: string;
  /** `request` is the generated-operation form; `verb` is `client.get(url)` and its siblings. */
  via: 'verb' | 'request';
}

/** Stands for any value the caller supplies, so a filled path segment is recognisable. */
export const FILLED = '~v~';
const VERBS = ['get', 'post', 'put', 'patch', 'delete'];
const MAX_REQUESTS = 50;

const sent: SentRequest[] = [];
/** A send that went round the client, or a client member no published call uses. */
export const otherTransport: string[] = [];

/** A truthy value that answers every property, call and iteration with another one. */
export function anything(): unknown {
  return new Proxy(function stand() {}, {
    get: (_target, key) => {
      if (key === Symbol.toPrimitive || key === 'toString' || key === 'valueOf' || key === 'toJSON') return () => FILLED;
      if (key === 'then') return undefined;
      if (key === Symbol.iterator) return function* one() { yield anything(); };
      if (key === 'length') return 1;
      const arrayMethod: unknown = typeof key === 'string' ? Reflect.get(Array.prototype, key) : undefined;
      return typeof arrayMethod === 'function' ? arrayMethod.bind([anything()]) : anything();
    },
    apply: () => anything(),
  });
}

/** One empty last page, so every page walk stops; any other field is `anything()`. */
function answer() {
  const meta = { page: 1, limit: 100, total: 0, totalPages: 1, hasMore: false, nextCursor: null };
  const data = new Proxy({ data: [], meta }, {
    get: (target, key) => {
      if (key in target) return Reflect.get(target, key);
      return key === 'then' ? undefined : anything();
    },
  });
  return { data, status: 200, statusText: 'OK', headers: {}, config: {} };
}

function record(request: SentRequest) {
  sent.push(request);
  if (sent.length > MAX_REQUESTS) throw new Error('REQUEST_LIMIT');
  return Promise.resolve(answer());
}

const members: Record<string, unknown> = Object.fromEntries(
  VERBS.map((verb) => [verb, (url: unknown) => record({ method: verb, url: String(url), via: 'verb' })]),
);
members.request = (config: { method?: unknown; url?: unknown }) =>
  record({ method: String(config.method).toLowerCase(), url: String(config.url), via: 'request' });

export const recordingClient = new Proxy(members, {
  get: (target, key) => {
    if (typeof key === 'string' && key in target) return target[key];
    if (typeof key === 'string' && key !== 'then') otherTransport.push(`backendApi.${key}`);
    return undefined;
  },
});

/** A transport that is not the backend client; a send through it is a finding. */
export function refusedTransport(name: string) {
  return (input: unknown) => {
    otherTransport.push(`${name} ${String(input)}`);
    return Promise.reject(new Error(`${name} is not the backend client`));
  };
}

/** Every request one call sends. What it does with the empty answer is not judged here. */
export async function requestsOf(run: () => unknown): Promise<SentRequest[]> {
  sent.length = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.resolve(run()),
      new Promise((resolve) => { timer = setTimeout(resolve, 500); }),
    ]);
  } catch {
    // A stand-in answer may be unusable to the caller; the requests are already recorded.
  } finally {
    clearTimeout(timer);
  }
  return [...sent];
}

/** A function export, or the methods of an exported service object, each bound to it. */
function callables(exported: string, value: unknown): [string, (...args: unknown[]) => unknown][] {
  if (typeof value === 'function') return [[exported, (...args) => value(...args)]];
  if (typeof value !== 'object' || value === null) return [];
  const prototype: unknown = Object.getPrototypeOf(value);
  const owners = prototype === Object.prototype || prototype === null ? [value] : [value, prototype];
  return owners.flatMap((owner) => Object.getOwnPropertyNames(owner))
    .filter((member) => member !== 'constructor' && typeof Reflect.get(value, member) === 'function')
    .map((member) => [`${exported}.${member}`, (...args) => Reflect.apply(Reflect.get(value, member), value, args)]);
}

/**
 * The requests of every export of the modules, keyed `module.export` (a service object's
 * methods as `module.export.method`), each invoked with every argument given.
 */
export async function requestsByExport(
  modules: Record<string, object>,
): Promise<Map<string, SentRequest[]>> {
  const found = new Map<string, SentRequest[]>();
  for (const [name, exports] of Object.entries(modules)) {
    for (const [exported, value] of Object.entries(exports)) {
      for (const [member, call] of callables(exported, value)) {
        found.set(`${name}.${member}`,
          await requestsOf(() => call(anything(), anything(), anything(), anything())));
      }
    }
  }
  return found;
}

/** `METHOD /api/v1/...` with each filled segment as `{}`; a filled query builder is dropped. */
export function shapeOf({ method, url }: SentRequest): string {
  const path = url.split('?')[0]
    .split('/')
    .map((segment) => (segment === FILLED ? '{}' : segment.replace(new RegExp(`(.)${FILLED}$`), '$1')))
    .join('/');
  return `${method.toUpperCase()} /api/v1${path}`;
}
