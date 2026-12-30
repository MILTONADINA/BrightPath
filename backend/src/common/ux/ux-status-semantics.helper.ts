/**
 * Feature 40 FR-001 / FR-018 (BP-UX-ACCESSIBILITY-001,
 * BP-UX-THEME-CONTRACT-001): the API carries semantic status values, never
 * colours or chart-only meaning.
 *
 * A status, severity, outcome, health or tone field must hold a semantic value
 * (`PAID`, `PRESENT`, `OVERDUE`); its colour is a client theme token that stays
 * changeable subject to contrast proof. This helper finds and strips two shapes
 * from a response payload:
 *
 * - a status-like field whose VALUE is a colour (`status: '#16a34a'`,
 *   `severity: 'red'`, `health: 'rgb(0 128 0)'`): a colour is not a status;
 * - a status-colour field (`status_color`, `statusColour`, `severity_hex`):
 *   colour-only presentation for a status the client themes itself.
 *
 * Generic `color` fields stay untouched: they are user data (for example a
 * calendar category colour chosen by a school), not status semantics.
 *
 * Pure and non-mutating: the input is never changed; a new object is built
 * only along the paths that carry a stripped field, so unchanged subtrees keep
 * their identity. Only plain objects and arrays are walked; Date, Decimal,
 * Buffer and other class instances pass through by reference. The walk is
 * bounded (depth and node budget) so a large response cannot be made slow.
 */

export const UX_STATUS_SEMANTIC_KEYS = [
  'status',
  'severity',
  'outcome',
  'health',
  'tone',
] as const;

/** Depth and node bounds for the response walk. */
export const UX_STATUS_WALK_MAX_DEPTH = 12;
export const UX_STATUS_WALK_MAX_NODES = 50_000;

/** CSS Color Module Level 4 named colours (plus the two keywords). */
const CSS_NAMED_COLOURS: ReadonlySet<string> = new Set([
  'aliceblue',
  'antiquewhite',
  'aqua',
  'aquamarine',
  'azure',
  'beige',
  'bisque',
  'black',
  'blanchedalmond',
  'blue',
  'blueviolet',
  'brown',
  'burlywood',
  'cadetblue',
  'chartreuse',
  'chocolate',
  'coral',
  'cornflowerblue',
  'cornsilk',
  'crimson',
  'cyan',
  'darkblue',
  'darkcyan',
  'darkgoldenrod',
  'darkgray',
  'darkgreen',
  'darkgrey',
  'darkkhaki',
  'darkmagenta',
  'darkolivegreen',
  'darkorange',
  'darkorchid',
  'darkred',
  'darksalmon',
  'darkseagreen',
  'darkslateblue',
  'darkslategray',
  'darkslategrey',
  'darkturquoise',
  'darkviolet',
  'deeppink',
  'deepskyblue',
  'dimgray',
  'dimgrey',
  'dodgerblue',
  'firebrick',
  'floralwhite',
  'forestgreen',
  'fuchsia',
  'gainsboro',
  'ghostwhite',
  'gold',
  'goldenrod',
  'gray',
  'green',
  'greenyellow',
  'grey',
  'honeydew',
  'hotpink',
  'indianred',
  'indigo',
  'ivory',
  'khaki',
  'lavender',
  'lavenderblush',
  'lawngreen',
  'lemonchiffon',
  'lightblue',
  'lightcoral',
  'lightcyan',
  'lightgoldenrodyellow',
  'lightgray',
  'lightgreen',
  'lightgrey',
  'lightpink',
  'lightsalmon',
  'lightseagreen',
  'lightskyblue',
  'lightslategray',
  'lightslategrey',
  'lightsteelblue',
  'lightyellow',
  'lime',
  'limegreen',
  'linen',
  'magenta',
  'maroon',
  'mediumaquamarine',
  'mediumblue',
  'mediumorchid',
  'mediumpurple',
  'mediumseagreen',
  'mediumslateblue',
  'mediumspringgreen',
  'mediumturquoise',
  'mediumvioletred',
  'midnightblue',
  'mintcream',
  'mistyrose',
  'moccasin',
  'navajowhite',
  'navy',
  'oldlace',
  'olive',
  'olivedrab',
  'orange',
  'orangered',
  'orchid',
  'palegoldenrod',
  'palegreen',
  'paleturquoise',
  'palevioletred',
  'papayawhip',
  'peachpuff',
  'peru',
  'pink',
  'plum',
  'powderblue',
  'purple',
  'rebeccapurple',
  'red',
  'rosybrown',
  'royalblue',
  'saddlebrown',
  'salmon',
  'sandybrown',
  'seagreen',
  'seashell',
  'sienna',
  'silver',
  'skyblue',
  'slateblue',
  'slategray',
  'slategrey',
  'snow',
  'springgreen',
  'steelblue',
  'tan',
  'teal',
  'thistle',
  'tomato',
  'turquoise',
  'violet',
  'wheat',
  'white',
  'whitesmoke',
  'yellow',
  'yellowgreen',
  'transparent',
  'currentcolor',
]);

const HEX_COLOUR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTIONAL_COLOUR =
  /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/i;

/** True when `value` is a CSS colour: hex, a colour function or a name. */
export function isColourValue(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (v === '' || v.length > 64) return false;
  return (
    HEX_COLOUR.test(v) ||
    FUNCTIONAL_COLOUR.test(v) ||
    CSS_NAMED_COLOURS.has(v.toLowerCase())
  );
}

/** `paymentStatus` / `payment-status` / `PAYMENT_STATUS` -> `payment_status`. */
function snakeKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[-\s]+/g, '_')
    .toLowerCase();
}

const SEMANTIC = UX_STATUS_SEMANTIC_KEYS.join('|');
const STATUS_KEY = new RegExp(`(?:^|_)(?:${SEMANTIC})$`);
const STATUS_COLOUR_KEY = new RegExp(
  `(?:^|_)(?:${SEMANTIC})_?(?:colou?r|hex|rgb|hue|swatch|palette)$`,
);

/** A key that names a semantic status value (`status`, `payment_status`). */
export function isStatusKey(key: string): boolean {
  return STATUS_KEY.test(snakeKey(key));
}

/** A key that carries a colour for a status (`status_color`, `severityHex`). */
export function isStatusColourKey(key: string): boolean {
  return STATUS_COLOUR_KEY.test(snakeKey(key));
}

export type UxStatusStripReason =
  'status_colour_field' | 'colour_valued_status';

export interface UxStatusStrip {
  /** Dotted / indexed path of the stripped field; never its value. */
  path: string;
  reason: UxStatusStripReason;
}

export interface UxStatusSemanticsResult<T> {
  payload: T;
  stripped: UxStatusStrip[];
  /** True when the walk hit its depth or node bound before finishing. */
  truncated_scan: boolean;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v) as unknown;
  return proto === Object.prototype || proto === null;
}

/** Why a field must be stripped, or null when it may stay. */
export function stripReasonFor(
  key: string,
  value: unknown,
): UxStatusStripReason | null {
  if (isStatusColourKey(key)) return 'status_colour_field';
  if (isStatusKey(key) && isColourValue(value)) return 'colour_valued_status';
  return null;
}

/**
 * Remove colour-valued status fields and status-colour fields. Returns the
 * (possibly new) payload, the stripped paths and whether the bounded walk
 * finished.
 */
export function stripStatusColours<T>(payload: T): UxStatusSemanticsResult<T> {
  const stripped: UxStatusStrip[] = [];
  let budget = UX_STATUS_WALK_MAX_NODES;
  let truncated = false;

  const walk = (v: unknown, path: string, depth: number): unknown => {
    if (budget-- <= 0 || depth > UX_STATUS_WALK_MAX_DEPTH) {
      truncated = true;
      return v;
    }
    if (Array.isArray(v)) {
      let out: unknown[] | null = null;
      for (let i = 0; i < v.length; i += 1) {
        const next = walk(v[i], `${path}[${i}]`, depth + 1);
        if (next !== v[i]) {
          out ??= v.slice();
          out[i] = next;
        }
      }
      return out ?? v;
    }
    if (!isPlainObject(v)) return v;
    let out: Record<string, unknown> | null = null;
    for (const [k, child] of Object.entries(v)) {
      const p = path ? `${path}.${k}` : k;
      const reason = stripReasonFor(k, child);
      if (reason) {
        out ??= { ...v };
        delete out[k];
        stripped.push({ path: p, reason });
        continue;
      }
      const next = walk(child, p, depth + 1);
      if (next !== child) {
        out ??= { ...v };
        out[k] = next;
      }
    }
    return out ?? v;
  };

  const result = walk(payload, '', 0) as T;
  return { payload: result, stripped, truncated_scan: truncated };
}

/** Paths that would be stripped; empty when the payload is clean. */
export function statusColourViolations(payload: unknown): UxStatusStrip[] {
  return stripStatusColours(payload).stripped;
}
