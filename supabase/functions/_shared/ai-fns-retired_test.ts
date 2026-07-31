import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);
const replacements = new Map([
  ["ai-generate-homework", "/ai/generate-homework"],
  ["ai-suggest-message", "/ai/suggest-message"],
  ["ai-translate", "/ai/translate"],
]);

for (const [fn, replacement] of replacements) {
  Deno.test(`${fn} is retired in favor of the quota- and role-gated backend`, async () => {
    const source = await Deno.readTextFile(
      new URL(`${fn}/index.ts`, functionsDir),
    );
    assert(
      source.includes(`retiredEdgeResponse(req, "${replacement}")`),
      `${fn} must not bypass the backend AI role, feature, and quota guards`,
    );
    assertEquals(
      source.includes("createClient") || source.includes("generateHomework("),
      false,
      "a retired endpoint must perform no model generation or usage mutation",
    );
  });
}
