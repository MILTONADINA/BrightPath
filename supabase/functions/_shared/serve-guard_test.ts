// Every edge-function entrypoint that a TEST imports as a module must wrap its
// top-level serve(...) in `if (import.meta.main)`.
//
// Without the guard, merely importing the module executes serve() and binds a real
// 0.0.0.0:8000 listener during `deno test`: the run fails outright in a sandbox,
// and two test files importing two such entrypoints collide on the port. This is
// the same class of defect as a unit test shelling out to the OS — a test with a
// real side effect on the machine running it.
//
// This is a SOURCE assertion rather than a behavioural one on purpose: the failure
// mode is "a port got bound at import time", which a normal assertion cannot
// observe without already having suffered it.
//
// Scope note: an entrypoint that tests only read as TEXT (Deno.readTextFile on
// `new URL("../x/index.ts", import.meta.url)`) never executes, so it does NOT need
// the guard and is deliberately not required to have one.
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const FUNCTIONS_DIR = new URL("../", import.meta.url);

/** Directory names whose index.ts is imported as a MODULE by some test file. */
async function entrypointsImportedByTests(): Promise<Set<string>> {
  const imported = new Set<string>();

  for await (const dir of Deno.readDir(FUNCTIONS_DIR)) {
    if (!dir.isDirectory) continue;
    const dirUrl = new URL(`${dir.name}/`, FUNCTIONS_DIR);

    let entries: Deno.DirEntry[] = [];
    try {
      for await (const e of Deno.readDir(dirUrl)) entries.push(e);
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isFile || !entry.name.endsWith("_test.ts")) continue;
      // Skip THIS file: its own comments contain the very import patterns it
      // searches for, so scanning itself made it match the _shared directory
      // (which has no index.ts) and the test crashed instead of asserting.
      if (entry.name === "serve-guard_test.ts") continue;
      const src = await Deno.readTextFile(new URL(entry.name, dirUrl));

      // Same-directory module import: from "./index.ts"
      if (/from\s+["']\.\/index\.ts["']/.test(src)) imported.add(dir.name);

      // Cross-directory module import: from "../<other>/index.ts"
      for (const m of src.matchAll(/from\s+["']\.\.\/([a-z0-9-]+)\/index\.ts["']/g)) {
        imported.add(m[1]);
      }
    }
  }
  return imported;
}

Deno.test("every test-imported entrypoint guards its top-level serve()", async () => {
  const dirs = [...(await entrypointsImportedByTests())].sort();
  assert(
    dirs.length > 0,
    "found no test-imported entrypoints — the detection above is broken, " +
      "which would make this test vacuously green",
  );

  const unguarded: string[] = [];
  for (const dir of dirs) {
    let src: string;
    try {
      src = await Deno.readTextFile(new URL(`${dir}/index.ts`, FUNCTIONS_DIR));
    } catch {
      // No entrypoint in that directory => nothing can bind a port there.
      continue;
    }
    if (!/import\.meta\.main/.test(src)) unguarded.push(dir);
  }

  assert(
    unguarded.length === 0,
    `these entrypoints are imported by a test but call serve() unguarded, so the ` +
      `test run binds a real port: ${unguarded.join(", ")}. ` +
      `Wrap the serve(...) call in \`if (import.meta.main) { ... }\`.`,
  );
});
