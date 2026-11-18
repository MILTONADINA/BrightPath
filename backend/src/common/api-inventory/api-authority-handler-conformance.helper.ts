import { apiAuthorityOperationKey } from './api-authority-inventory.builder';

/**
 * Feature 51 FR-002: a handler that violates its declared contract leaves
 * behavior and release evidence non-current. This is a structural check of an
 * observed response body against the OpenAPI response schema (required
 * properties, primitive types, enums, arrays, $ref); it proves nothing about
 * business behavior and never marks anything current.
 */

export interface ApiAuthorityObservedResponse {
  method: string;
  path: string;
  status: number;
  body: unknown;
}

interface SchemaNode {
  $ref?: string;
  type?: string;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  allOf?: SchemaNode[];
  oneOf?: SchemaNode[];
  anyOf?: SchemaNode[];
  nullable?: boolean;
}

interface ConformanceDocument {
  paths?: Record<string, Record<string, unknown> | undefined>;
  components?: { schemas?: Record<string, SchemaNode> };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function resolve(document: ConformanceDocument, node: SchemaNode): SchemaNode {
  const match = node.$ref
    ? /^#\/components\/schemas\/(.+)$/.exec(node.$ref)
    : null;
  return match ? (document.components?.schemas?.[match[1]] ?? {}) : node;
}

function problems(
  document: ConformanceDocument,
  raw: SchemaNode,
  value: unknown,
  at: string,
  depth: number,
): string[] {
  if (depth > 8) return [];
  const schema = resolve(document, raw);
  if (value === null) return schema.nullable ? [] : [`${at}: null`];
  const branches = schema.oneOf ?? schema.anyOf;
  if (branches) {
    const ok = branches.some(
      (branch) => problems(document, branch, value, at, depth + 1).length === 0,
    );
    return ok ? [] : [`${at}: matches no declared alternative`];
  }
  const found: string[] = [];
  for (const part of schema.allOf ?? []) {
    found.push(...problems(document, part, value, at, depth + 1));
  }
  if (schema.enum && !schema.enum.includes(value))
    found.push(`${at}: not in enum`);
  switch (schema.type) {
    case 'string':
    case 'boolean':
      if (typeof value !== schema.type)
        found.push(`${at}: expected ${schema.type}`);
      break;
    case 'number':
    case 'integer':
      if (
        typeof value !== 'number' ||
        (schema.type === 'integer' && !Number.isInteger(value))
      ) {
        found.push(`${at}: expected ${schema.type}`);
      }
      break;
    case 'array':
      if (!Array.isArray(value)) found.push(`${at}: expected array`);
      else if (schema.items) {
        value.forEach((item, index) =>
          found.push(
            ...problems(
              document,
              schema.items as SchemaNode,
              item,
              `${at}[${index}]`,
              depth + 1,
            ),
          ),
        );
      }
      break;
    case 'object':
      if (!isRecord(value)) {
        found.push(`${at}: expected object`);
        break;
      }
      for (const name of schema.required ?? []) {
        if (!(name in value))
          found.push(`${at}.${name}: required property missing`);
      }
      for (const [name, child] of Object.entries(schema.properties ?? {})) {
        if (name in value) {
          found.push(
            ...problems(
              document,
              child,
              value[name],
              `${at}.${name}`,
              depth + 1,
            ),
          );
        }
      }
      break;
    default:
      break;
  }
  return found;
}

/** Operation keys whose observed response contradicts the declared schema. */
export function detectApiAuthorityHandlerContractViolations(
  document: ConformanceDocument,
  observed: readonly ApiAuthorityObservedResponse[],
): string[] {
  const violating = new Set<string>();
  for (const response of observed) {
    const key = apiAuthorityOperationKey(response.method, response.path);
    const operation =
      document.paths?.[response.path]?.[response.method.toLowerCase()];
    const declared =
      isRecord(operation) && isRecord(operation.responses)
        ? operation.responses[String(response.status)]
        : undefined;
    // An undeclared status is itself a contract violation.
    if (!isRecord(declared)) {
      violating.add(key);
      continue;
    }
    const content = isRecord(declared.content)
      ? declared.content['application/json']
      : undefined;
    const schema = isRecord(content)
      ? (content.schema as SchemaNode | undefined)
      : undefined;
    if (
      schema &&
      problems(document, schema, response.body, '$', 0).length > 0
    ) {
      violating.add(key);
    }
  }
  return [...violating].sort();
}
