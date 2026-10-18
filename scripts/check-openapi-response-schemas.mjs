#!/usr/bin/env node
// INV-VERIFY-038-SHRINK-ONLY: CLI mutations are proved by
// scripts/check-openapi-response-schemas.test.mjs.
/**
 * INV-CONTRACT-023 — ratchet successful operations that publish no concrete
 * response schema. Generated clients cannot consume a description-only 2xx as
 * the structured object/page the server actually emits.
 */
import { existsSync, readFileSync } from "node:fs";
import {
  compareIdentityDebt,
  updateShrinkOnlyRatchet,
} from "./shrink-only-ratchet.mjs";

const SPEC_PATH = "backend/openapi.json";
const BASELINE_PATH = "scripts/.openapi-response-schema-baseline.json";
const HTTP_METHODS = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
]);
const FLOORS = { operations: 1_600, successResponses: 1_600 };

function fail(message) {
  throw new Error(message);
}

function resolveRef(document, value) {
  const ref = value?.$ref;
  if (typeof ref !== "string" || !ref.startsWith("#/")) return value;
  return ref
    .slice(2)
    .split("/")
    .map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((current, token) => current?.[token], document);
}

export function isConcreteSchema(document, rawSchema, seen = new Set()) {
  if (!rawSchema || typeof rawSchema !== "object") return false;
  if (typeof rawSchema.$ref === "string") {
    // A repeated reference proves only that the graph is recursive; it does not
    // prove that the graph ever reaches a wire shape. Keep the traversal state
    // path-local so two legitimate sibling branches may resolve the same schema
    // independently, while a pure A -> B -> A cycle remains non-concrete.
    if (seen.has(rawSchema.$ref)) return false;
    const nextSeen = new Set(seen);
    nextSeen.add(rawSchema.$ref);
    return isConcreteSchema(
      document,
      resolveRef(document, rawSchema),
      nextSeen,
    );
  }

  let hasComposition = false;
  for (const key of ["oneOf", "anyOf"]) {
    if (rawSchema[key] !== undefined) {
      hasComposition = true;
      // Every selectable alternative reaches the client. One concrete branch
      // cannot make a sibling `{}`/pure-cycle branch safe for code generation.
      if (
        !Array.isArray(rawSchema[key]) ||
        rawSchema[key].length === 0 ||
        !rawSchema[key].every((schema) =>
          isConcreteSchema(document, schema, seen),
        )
      ) {
        return false;
      }
    }
  }
  if (rawSchema.allOf !== undefined) {
    hasComposition = true;
    // allOf intersects its members, so one independently concrete constituent
    // still constrains the composed wire shape even when another adds no shape.
    if (
      !Array.isArray(rawSchema.allOf) ||
      rawSchema.allOf.length === 0 ||
      !rawSchema.allOf.some((schema) =>
        isConcreteSchema(document, schema, seen),
      )
    ) {
      return false;
    }
  }
  if (hasComposition) return true;
  if (rawSchema.type === "array") {
    return isConcreteSchema(document, rawSchema.items, seen);
  }
  if (rawSchema.type === "object" || rawSchema.properties) {
    if (
      rawSchema.properties &&
      typeof rawSchema.properties === "object" &&
      Object.keys(rawSchema.properties).length > 0
    ) {
      return true;
    }
    return (
      rawSchema.additionalProperties !== true &&
      isConcreteSchema(document, rawSchema.additionalProperties, seen)
    );
  }
  return (
    ["string", "number", "integer", "boolean"].includes(rawSchema.type) ||
    (Array.isArray(rawSchema.enum) && rawSchema.enum.length > 0)
  );
}

function responseHasConcreteSchema(document, rawResponse) {
  const response = resolveRef(document, rawResponse);
  if (!response || typeof response !== "object") return false;
  return Object.values(response.content ?? {}).some(
    (media) =>
      media &&
      typeof media === "object" &&
      isConcreteSchema(document, media.schema),
  );
}

export function scanDocument(document) {
  const missing = [];
  let operations = 0;
  let successResponses = 0;
  for (const [path, pathItem] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(pathItem ?? {})) {
      if (
        !HTTP_METHODS.has(method) ||
        !operation ||
        typeof operation !== "object"
      ) {
        continue;
      }
      operations += 1;
      for (const [status, response] of Object.entries(
        operation.responses ?? {},
      )) {
        if (!/^2\d\d$/.test(status) || status === "204") continue;
        successResponses += 1;
        if (!responseHasConcreteSchema(document, response)) {
          missing.push(
            `${method.toUpperCase()} ${path} ${status} ${operation.operationId ?? "-"}`,
          );
        }
      }
    }
  }
  return { operations, successResponses, missing: missing.sort() };
}

function validateBaseline(value) {
  if (
    !value ||
    value.version !== 1 ||
    !Array.isArray(value.missing) ||
    value.missing.some((entry) => typeof entry !== "string")
  ) {
    fail(`${BASELINE_PATH} is not a version-1 response-schema baseline`);
  }
  const sorted = [...value.missing].sort();
  if (
    new Set(value.missing).size !== value.missing.length ||
    sorted.some((entry, index) => entry !== value.missing[index])
  ) {
    fail(`${BASELINE_PATH} must contain sorted, unique fingerprints`);
  }
  return value;
}

function assertRatchet(current, admitted, requireCurrentBaseline = false) {
  const allowed = new Set(admitted);
  const added = current.filter((entry) => !allowed.has(entry));
  if (added.length) {
    fail(
      `OpenAPI response-schema debt grew by ${added.length}:\n${added
        .slice(0, 50)
        .map((entry) => `  + ${entry}`)
        .join("\n")}`,
    );
  }
  if (requireCurrentBaseline) {
    const present = new Set(current);
    const closed = admitted.filter((entry) => !present.has(entry));
    if (closed.length) {
      fail(
        `${closed.length} response-schema baseline entries are now closed; ` +
          `seal that improvement with: node ${process.argv[1]} --update\n` +
          closed
            .slice(0, 50)
            .map((entry) => `  - ${entry}`)
            .join("\n"),
      );
    }
  }
}

function selfTest() {
  const document = {
    components: {
      schemas: {
        Row: { type: "object", properties: { id: { type: "string" } } },
        RecursiveRow: {
          type: "object",
          properties: { child: { $ref: "#/components/schemas/RecursiveRow" } },
        },
        PureCycleA: { $ref: "#/components/schemas/PureCycleB" },
        PureCycleB: { $ref: "#/components/schemas/PureCycleA" },
      },
      responses: {
        RowResponse: {
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Row" },
            },
          },
        },
      },
    },
    paths: {
      "/good-ref": {
        get: {
          operationId: "goodRef",
          responses: { 200: { $ref: "#/components/responses/RowResponse" } },
        },
      },
      "/good-array": {
        get: {
          operationId: "goodArray",
          responses: {
            200: {
              content: {
                "application/json": {
                  schema: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Row" },
                  },
                },
              },
            },
          },
        },
      },
      "/free-form": {
        get: {
          operationId: "freeForm",
          responses: {
            200: {
              content: { "application/json": { schema: { type: "object" } } },
            },
          },
        },
      },
      "/missing": {
        post: {
          operationId: "missing",
          responses: { 201: { description: "ok" } },
        },
      },
      "/no-content": {
        delete: {
          operationId: "gone",
          responses: { 204: { description: "gone" } },
        },
      },
    },
  };
  const result = scanDocument(document);
  const expected = ["GET /free-form 200 freeForm", "POST /missing 201 missing"];
  if (
    result.operations !== 5 ||
    result.successResponses !== 4 ||
    JSON.stringify(result.missing) !== JSON.stringify(expected)
  ) {
    fail(`response-schema self-test scan mismatch: ${JSON.stringify(result)}`);
  }
  assertRatchet(expected, expected);
  let rejected = false;
  try {
    assertRatchet([...expected, "GET /new 200 new"], expected);
  } catch {
    rejected = true;
  }
  if (!rejected) fail("response-schema self-test did not reject new debt");
  rejected = false;
  try {
    assertRatchet(expected.slice(1), expected, true);
  } catch {
    rejected = true;
  }
  if (!rejected) fail("response-schema self-test admitted a stale baseline");

  const schemaCases = [
    {
      name: "a recursive object with an independently declared wire shape",
      schema: { $ref: "#/components/schemas/RecursiveRow" },
      expected: true,
    },
    {
      name: "two sibling alternatives that resolve the same concrete ref",
      schema: {
        oneOf: [
          { $ref: "#/components/schemas/Row" },
          { $ref: "#/components/schemas/Row" },
        ],
      },
      expected: true,
    },
    {
      name: "allOf with one concrete shape and one empty constraint",
      schema: {
        allOf: [{ type: "object" }, { $ref: "#/components/schemas/Row" }],
      },
      expected: true,
    },
    {
      name: "a pure reference cycle",
      schema: { $ref: "#/components/schemas/PureCycleA" },
      expected: false,
    },
    {
      name: "oneOf with a vacuous selectable branch",
      schema: {
        oneOf: [{ type: "object" }, { $ref: "#/components/schemas/Row" }],
      },
      expected: false,
    },
    {
      name: "anyOf with a pure-cycle selectable branch",
      schema: {
        anyOf: [
          { $ref: "#/components/schemas/PureCycleA" },
          { type: "string" },
        ],
      },
      expected: false,
    },
    {
      name: "allOf with no concrete constituent",
      schema: { allOf: [{}, { type: "object" }] },
      expected: false,
    },
  ];
  for (const schemaCase of schemaCases) {
    const actual = isConcreteSchema(document, schemaCase.schema);
    if (actual !== schemaCase.expected) {
      fail(
        `response-schema self-test misclassified ${schemaCase.name}: ` +
          `expected ${schemaCase.expected}, received ${actual}`,
      );
    }
  }
  console.log("PASS: OpenAPI response-schema ratchet self-test");
}

function main() {
  if (process.argv.includes("--selftest")) return selfTest();
  if (!existsSync(SPEC_PATH)) fail(`${SPEC_PATH} is missing`);
  const document = JSON.parse(readFileSync(SPEC_PATH, "utf8"));
  const result = scanDocument(document);
  if (
    result.operations < FLOORS.operations ||
    result.successResponses < FLOORS.successResponses
  ) {
    fail(
      `OpenAPI response-schema scan was vacuous: ${result.operations} operations, ` +
        `${result.successResponses} non-204 success responses`,
    );
  }
  if (process.argv.includes("--update")) {
    // Preserve the detector-specific growth report before delegating the
    // publication itself to the common lock/CAS transition.
    if (existsSync(BASELINE_PATH)) {
      const reviewed = validateBaseline(
        JSON.parse(readFileSync(BASELINE_PATH, "utf8")),
      );
      assertRatchet(result.missing, reviewed.missing);
    }
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_PATH,
      current: result.missing,
      parseBaseline: (text) => validateBaseline(JSON.parse(text)).missing,
      compare: compareIdentityDebt,
      serialize: (missing) =>
        `${JSON.stringify({ version: 1, missing }, null, 2)}\n`,
      label: "OpenAPI response-schema baseline",
    });
    console.log(
      `${transition.changed ? "UPDATED" : "UNCHANGED"}: ${BASELINE_PATH} ` +
        `(${result.missing.length} missing schemas)`,
    );
    return;
  }
  if (!existsSync(BASELINE_PATH)) fail(`${BASELINE_PATH} is missing`);
  const baseline = validateBaseline(
    JSON.parse(readFileSync(BASELINE_PATH, "utf8")),
  );
  assertRatchet(result.missing, baseline.missing, true);
  console.log(
    `PASS: ${result.operations} operations / ${result.successResponses} success responses; ` +
      `${result.missing.length} schema omissions (exact baseline sealed)`,
  );
}

main();
