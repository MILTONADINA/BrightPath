#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  console.error(
    'usage: node extract-mobile-openapi.mjs <backend-openapi.json> <output.json>',
  );
  process.exit(2);
}

const source = JSON.parse(readFileSync(inputPath, 'utf8'));
const route = '/api/v1/grades/bulk-upsert';
const expectedMaxItems = 100;
// ApiClient's pinned/authenticated Dio already owns the /api/v1 base path.
// Generate the operation relative to that base so reusing the same Dio cannot
// silently produce /api/v1/api/v1/... on the wire.
const clientRoute = route.replace(/^\/api\/v1/, '');
const operation = source.paths?.[route]?.post;

if (!operation) {
  throw new Error(`Canonical OpenAPI spec has no POST ${route}`);
}
if (operation.operationId !== 'GradesController_bulkUpsert') {
  throw new Error(
    `POST ${route} operationId changed: ${String(operation.operationId)}`,
  );
}

const requestSchema =
  operation.requestBody?.content?.['application/json']?.schema;
if (
  requestSchema?.type !== 'array' ||
  typeof requestSchema.items?.$ref !== 'string'
) {
  throw new Error(
    `POST ${route} must accept an application/json array of schema references`,
  );
}
if (requestSchema.maxItems !== expectedMaxItems) {
  throw new Error(
    `POST ${route} must publish maxItems=${expectedMaxItems}; got ${String(requestSchema.maxItems)}`,
  );
}

const securityNames = new Set(
  (operation.security ?? source.security ?? []).flatMap((entry) =>
    Object.keys(entry),
  ),
);
if (!securityNames.has('supabase-jwt')) {
  throw new Error(`POST ${route} is no longer protected by supabase-jwt`);
}

const schemaNames = new Set();
const pending = [requestSchema.items.$ref];

function schemaNameFromRef(ref) {
  const prefix = '#/components/schemas/';
  if (!ref.startsWith(prefix)) {
    throw new Error(`Mobile contract contains unsupported external ref: ${ref}`);
  }
  return decodeURIComponent(ref.slice(prefix.length));
}

function enqueueRefs(value) {
  if (Array.isArray(value)) {
    value.forEach(enqueueRefs);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (typeof value.$ref === 'string') pending.push(value.$ref);
  Object.values(value).forEach(enqueueRefs);
}

while (pending.length > 0) {
  const name = schemaNameFromRef(pending.shift());
  if (schemaNames.has(name)) continue;
  const schema = source.components?.schemas?.[name];
  if (!schema) throw new Error(`Canonical OpenAPI spec has no schema ${name}`);
  schemaNames.add(name);
  enqueueRefs(schema);
}

const schemas = Object.fromEntries(
  [...schemaNames]
    .sort()
    .map((name) => [name, source.components.schemas[name]]),
);
const securitySchemes = Object.fromEntries(
  [...securityNames].sort().map((name) => {
    const scheme = source.components?.securitySchemes?.[name];
    if (!scheme) {
      throw new Error(`Canonical OpenAPI spec has no security scheme ${name}`);
    }
    return [name, scheme];
  }),
);

const tagNames = new Set(operation.tags ?? []);
const tags = (source.tags ?? []).filter((tag) => tagNames.has(tag.name));

const filtered = {
  openapi: source.openapi,
  info: source.info,
  ...(source.servers ? { servers: source.servers } : {}),
  paths: {
    [clientRoute]: {
      post: operation,
    },
  },
  components: {
    schemas,
    securitySchemes,
  },
  ...(tags.length > 0 ? { tags } : {}),
};

writeFileSync(outputPath, `${JSON.stringify(filtered, null, 2)}\n`);
