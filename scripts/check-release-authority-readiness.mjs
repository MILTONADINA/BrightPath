#!/usr/bin/env node

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import process from "node:process";
import ts from "typescript";
import {
  DEFAULT_REGISTER_PATH,
  evaluateRegister,
  formatReasons,
  readRegister,
} from "./evaluate-release-security.mjs";

const EDGE_SERVE_SPECIFIER = "../_shared/release-contained-serve.ts";

const paths = {
  product: "docs/product/PRODUCT_SPEC.md",
  adr: "docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md",
  preflight: "docs/architecture/PREFLIGHT_CHECKLIST.md",
  guardrails: "docs/architecture/guardrails/SURFACE_GUARDRAILS.md",
  appModule: "backend/src/app.module.ts",
  releaseGuard: "backend/src/common/guards/release-admission.guard.ts",
  releaseHelper: "backend/src/common/guards/preprincipal-unavailable.helper.ts",
  health: "backend/src/common/health.controller.ts",
  appSetup: "backend/src/app-setup.ts",
  serverless: "backend/src/serverless.ts",
  edgeContainment: "supabase/functions/_shared/release-contained-serve.ts",
  deployment: "docs/deployment/DEPLOYMENT_GUIDE.md",
  loopFindings: "docs/LOOP_FINDINGS.md",
  findingsRegister: "docs/audit/FINDINGS_REGISTER.md",
  searchService: "backend/src/search/search.service.ts",
};

export function releaseAuthorityProblems(documents) {
  const problems = [];
  const product = documents.product ?? "";
  const adr = documents.adr ?? "";
  const preflight = documents.preflight ?? "";
  const guardrails = documents.guardrails ?? "";
  const appModule = documents.appModule ?? "";
  const releaseGuard = documents.releaseGuard ?? "";
  const releaseHelper = documents.releaseHelper ?? "";
  const health = documents.health ?? "";
  const appSetup = documents.appSetup ?? "";
  const serverless = documents.serverless ?? "";
  const edgeContainment = documents.edgeContainment ?? "";
  const edgeEntrypoints = documents.edgeEntrypoints ?? {};
  const deployment = documents.deployment ?? "";
  const loopFindings = documents.loopFindings ?? "";
  const findingsRegister = documents.findingsRegister ?? "";
  const searchService = documents.searchService ?? "";
  const probeUseFiles = documents.probeUseFiles ?? [];

  if (!product.includes("| Approved release profile | None |")) {
    problems.push("Product must declare that no release profile is approved.");
  }
  if (
    !product.includes("PENDING_OWNER_DECISION") ||
    !product.includes("confers no authority")
  ) {
    problems.push("Product owner authority must remain explicitly pending.");
  }
  if (!/^\s*- \*\*Status:\*\* Proposed\./m.test(adr)) {
    problems.push(
      "ADR-007 must remain Proposed until its evidence and owner gates exist.",
    );
  }
  if (
    !adr.includes("not evidence that\n  release authority exists") ||
    !adr.includes("not authorization for any production profile")
  ) {
    problems.push(
      "ADR-007 must explicitly deny implementation/production authority.",
    );
  }
  if (!adr.includes("RELEASE-AUTH-AC-012 — Owner gate")) {
    problems.push("ADR-007 must retain its owner-gated activation criterion.");
  }

  const gateStart = preflight.indexOf(
    "## Gate 2 — Architecture and release authority",
  );
  const gateEnd = preflight.indexOf("\n## Gate 3", gateStart);
  const gate = gateStart >= 0 && gateEnd > gateStart
    ? preflight.slice(gateStart, gateEnd)
    : "";
  const releaseRows = [...gate.matchAll(/^- \[([ xX])\] /gm)];
  if (releaseRows.length < 6) {
    problems.push(
      "Preflight Gate 2 must retain the complete release-authority checklist.",
    );
  } else if (releaseRows.some((match) => match[1].toLowerCase() === "x")) {
    problems.push(
      "A template checklist must not self-certify release-authority evidence.",
    );
  }

  if (
    !guardrails.includes(
      "They do not assert that a route,\nscreen, provider or offline journey is implemented or released.",
    )
  ) {
    problems.push(
      "Surface guardrails must not claim implementation or release.",
    );
  }
  if (
    !guardrails.includes(
      "Production build/startup rejects missing,\n  duplicate or orphan entries.",
    )
  ) {
    problems.push(
      "Surface guardrails must retain the total-catalogue release gate.",
    );
  }

  const releaseRegistration =
    "{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }";
  const releaseIndex = appModule.indexOf(releaseRegistration);
  const laterGuardIndex = appModule.indexOf(
    "{ provide: APP_GUARD, useClass: AppThrottlerGuard }",
  );
  if (
    !appModule.includes(
      "import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';",
    ) ||
    releaseIndex < 0 ||
    laterGuardIndex < 0 ||
    releaseIndex > laterGuardIndex
  ) {
    problems.push(
      "The unreleased production boundary must be the first global application guard.",
    );
  }
  const searchFence = searchService.indexOf(
    "if (isReleaseRestrictedRuntime(process.env))",
  );
  const searchMutation = searchService.indexOf(
    "await this.initializeIndexes()",
  );
  if (
    searchFence < 0 ||
    searchMutation < 0 ||
    searchFence > searchMutation ||
    !searchService.includes(
      "Meilisearch index bootstrap withheld: release authority is unavailable",
    )
  ) {
    problems.push(
      "Production startup can mutate the external search provider without release authority.",
    );
  }
  if (
    !deployment.includes("Never set on Vercel.") ||
    !loopFindings.includes(
      "current production/Vercel\n  containment boundary ignores that variable",
    ) ||
    !findingsRegister.includes(
      "Historical observation, superseded 2026-09-04 by `INV-AUTHZ-028`",
    )
  ) {
    problems.push(
      "Current and historical Swagger guidance does not reflect fail-closed production containment.",
    );
  }

  for (
    const required of [
      '!isExplicitDevelopmentOrTest(environment.NODE_ENV)',
      "environment.VERCEL === '1'",
      "environment.VERCEL_ENV !== undefined",
      "RELEASE_AUTHORITY_PROBE_KEY",
    ]
  ) {
    if (!releaseGuard.includes(required)) {
      problems.push(
        `ReleaseAdmissionGuard is missing fail-closed contract: ${required}`,
      );
    }
  }
  // The registered refusal lives in the decorator-free helper the guard
  // imports (a5c95591ae). Follow the import: the guard must refuse by calling
  // that helper when no release authority is installed, and the helper must
  // carry the registered code.
  if (
    !releaseGuard.includes(
      "import { releaseAuthorityUnavailable } from './preprincipal-unavailable.helper';",
    ) ||
    !releaseGuard.includes("throw releaseAuthorityUnavailable();")
  ) {
    problems.push(
      "ReleaseAdmissionGuard must refuse with releaseAuthorityUnavailable() (imported from preprincipal-unavailable.helper) when no release authority is installed.",
    );
  }
  if (
    !releaseHelper.includes("export function releaseAuthorityUnavailable()") ||
    !releaseHelper.includes("code: 'RELEASE_AUTHORITY_UNAVAILABLE'")
  ) {
    problems.push(
      "preprincipal-unavailable.helper must define releaseAuthorityUnavailable() with code 'RELEASE_AUTHORITY_UNAVAILABLE'.",
    );
  }
  if (
    /ALLOW_UNRELEASED|RELEASE_AUTHORITY_ENABLED|RELEASE_PROFILE_ENABLED/.test(
      releaseGuard,
    )
  ) {
    problems.push(
      "ReleaseAdmissionGuard contains an environment-style business-route bypass.",
    );
  }

  const probeCount = (health.match(/@ReleaseAuthorityProbe\(\)/g) ?? []).length;
  if (
    probeCount !== 2 ||
    !/@Get\(\)\s*\n\s*@ReleaseAuthorityProbe\(\)/m.test(health) ||
    !/@Get\('detailed'\)\s*\n\s*@ReleaseAuthorityProbe\(\)/m.test(health) ||
    !health.includes(
      "status: isReleaseRestrictedRuntime(process.env) ? 'down' : 'up'",
    )
  ) {
    problems.push(
      "Only the exact liveness and detailed-readiness methods may bypass containment, and readiness must report release authority down.",
    );
  }
  if (
    !Array.isArray(probeUseFiles) ||
    probeUseFiles.length !== 1 ||
    probeUseFiles[0] !== paths.health
  ) {
    problems.push(
      "ReleaseAuthorityProbe is used outside the exact health controller allowlist.",
    );
  }
  if (
    !appSetup.includes(
      "exportMode || !isReleaseRestrictedRuntime(process.env)",
    ) ||
    !appSetup.includes(
      "allowSwaggerExport && process.env.SWAGGER_EXPORT === 'true'",
    ) ||
    /process\.env\.SWAGGER_ENABLED\s*===\s*['\"]true['\"]/.test(appSetup) ||
    serverless.includes("allowSwaggerExport: true")
  ) {
    problems.push(
      "A deployed environment variable can expose the unreleased Swagger contract.",
    );
  }

  if (
    !edgeContainment.includes(
      "export const serve = createReleaseContainedServe(stdServe);",
    ) ||
    !edgeContainment.includes('Deno.env.get("SUPABASE_URL")') ||
    !edgeContainment.includes("isLoopbackSupabaseUrl") ||
    /RELEASE_AUTHORITY_ENABLED|ALLOW_UNRELEASED|EDGE_RELEASE_ENABLED/.test(
      edgeContainment,
    )
  ) {
    problems.push(
      "The shared Edge serve boundary must default-deny hosted requests and expose no release-enable environment switch.",
    );
  }
  problems.push(...edgeEntrypointContainmentProblems(edgeEntrypoints));

  return problems;
}

/**
 * Feature 81 FR-008 / US-81.4: the release security verdict is an extra
 * blocking check. When a release is being judged (an approved profile, or an
 * explicit --artifact-digest / --profile), only an ELIGIBLE verdict for that
 * exact digest and profile passes. While no profile is approved and none is
 * named, the verdict must stay BLOCKED (fail-closed); nothing here approves
 * or activates a profile.
 */
export function releaseSecurityProblems({
  product = "",
  register,
  artifactDigest = null,
  profileId = null,
  now = new Date(),
}) {
  const problems = [];
  if (register === null || register === undefined) {
    problems.push(
      `The threat-exception register ${DEFAULT_REGISTER_PATH} must exist and parse as a JSON object.`,
    );
  }
  const verdict = evaluateRegister(register ?? null, artifactDigest, profileId, now);
  const profileApproved = !product.includes("| Approved release profile | None |");
  if (profileApproved || artifactDigest || profileId) {
    if (verdict.verdict !== "ELIGIBLE") {
      problems.push(
        `Release security verdict BLOCKED for ${verdict.artifactDigest ?? "-"} / ${
          verdict.profileId ?? "-"
        }: ${formatReasons(verdict)}`,
      );
    }
  } else if (verdict.verdict !== "BLOCKED") {
    problems.push(
      "The release security verdict must stay BLOCKED while no release profile is approved.",
    );
  }
  return { problems, verdict };
}

export function edgeEntrypointContainmentProblems(entrypoints) {
  const problems = [];
  const entries = Object.entries(entrypoints ?? {});
  if (entries.length === 0) {
    return ["No Supabase Edge index.ts entrypoints were inventoried."];
  }

  for (const [path, sourceValue] of entries) {
    const source = typeof sourceValue === "string" ? sourceValue : "";
    const parsed = ts.createSourceFile(
      path,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );
    if (parsed.parseDiagnostics.length > 0) {
      problems.push(`${path} cannot be parsed for Edge containment.`);
      continue;
    }

    let canonicalImports = 0;
    let containedServeCalls = 0;
    let rawServerBinding = false;
    let shadowedServeBinding = false;

    for (const statement of parsed.statements) {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      ) continue;
      const specifier = statement.moduleSpecifier.text;
      if (/\/http\/server(?:\.ts)?$/.test(specifier)) rawServerBinding = true;
      if (specifier !== EDGE_SERVE_SPECIFIER) continue;

      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      for (const element of bindings.elements) {
        const imported = element.propertyName?.text ?? element.name.text;
        if (imported === "serve" && element.name.text === "serve") {
          canonicalImports += 1;
        }
      }
    }

    const bindingDeclaresServe = (name) => {
      if (ts.isIdentifier(name)) return name.text === "serve";
      return name.elements.some((element) =>
        ts.isOmittedExpression(element)
          ? false
          : bindingDeclaresServe(element.name)
      );
    };

    const visit = (node) => {
      if (
        (ts.isVariableDeclaration(node) ||
          ts.isParameter(node) ||
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isClassDeclaration(node) ||
          ts.isClassExpression(node) ||
          ts.isEnumDeclaration(node)) &&
        node.name &&
        bindingDeclaresServe(node.name)
      ) {
        shadowedServeBinding = true;
      }

      if (ts.isPropertyAccessExpression(node)) {
        const binding = node.getText(parsed);
        if (
          binding === "Deno.serve" ||
          binding === "Deno.listen" ||
          binding === "globalThis.Deno.serve" ||
          binding === "globalThis.Deno.listen"
        ) {
          rawServerBinding = true;
        }
      } else if (
        ts.isElementAccessExpression(node) &&
        ts.isStringLiteral(node.argumentExpression)
      ) {
        const receiver = node.expression.getText(parsed);
        if (
          (receiver === "Deno" || receiver === "globalThis.Deno") &&
          (node.argumentExpression.text === "serve" ||
            node.argumentExpression.text === "listen")
        ) {
          rawServerBinding = true;
        }
      }

      if (ts.isCallExpression(node)) {
        if (
          ts.isIdentifier(node.expression) && node.expression.text === "serve"
        ) {
          containedServeCalls += 1;
        } else if (
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments.length > 0 &&
          ts.isStringLiteral(node.arguments[0]) &&
          /\/http\/server(?:\.ts)?$/.test(node.arguments[0].text)
        ) {
          rawServerBinding = true;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(parsed);

    if (canonicalImports !== 1) {
      problems.push(
        `${path} must import exactly one unaliased serve from ${EDGE_SERVE_SPECIFIER}.`,
      );
    }
    if (containedServeCalls !== 1) {
      problems.push(
        `${path} must bind exactly one handler through the contained serve boundary.`,
      );
    }
    if (rawServerBinding) {
      problems.push(`${path} contains a raw Edge server binding.`);
    }
    if (shadowedServeBinding) {
      problems.push(`${path} shadows the contained serve import.`);
    }
  }

  return problems;
}

function filesContainingDecorator(root) {
  const matches = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);
      if (entry.isDirectory()) visit(fullPath);
      else if (
        entry.isFile() &&
        entry.name.endsWith(".ts") &&
        /@ReleaseAuthorityProbe\(\)/.test(readFileSync(fullPath, "utf8"))
      ) {
        matches.push(relative(".", fullPath));
      }
    }
  };
  visit(root);
  return matches.sort();
}

function readEdgeEntrypoints(root) {
  const entrypoints = {};
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "_shared") continue;
    const path = join(root, entry.name, "index.ts");
    try {
      entrypoints[relative(".", path)] = readFileSync(path, "utf8");
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  return entrypoints;
}

export function releaseAuthorityFixture() {
  return {
    product:
      "| Approved release profile | None |\nconfers no authority\nPENDING_OWNER_DECISION",
    adr:
      "- **Status:** Proposed.\nnot evidence that\n  release authority exists\nnot authorization for any production profile\nRELEASE-AUTH-AC-012 — Owner gate",
    preflight: `## Gate 2 — Architecture and release authority
- [ ] one
- [ ] two
- [ ] three
- [ ] four
- [ ] five
- [ ] six
## Gate 3`,
    guardrails:
      "They do not assert that a route,\nscreen, provider or offline journey is implemented or released.\nProduction build/startup rejects missing,\n  duplicate or orphan entries.",
    appModule:
      `import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';
{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }
{ provide: APP_GUARD, useClass: AppThrottlerGuard }`,
    releaseGuard: `RELEASE_AUTHORITY_PROBE_KEY
!isExplicitDevelopmentOrTest(environment.NODE_ENV)
environment.VERCEL === '1'
environment.VERCEL_ENV !== undefined
import { releaseAuthorityUnavailable } from './preprincipal-unavailable.helper';
throw releaseAuthorityUnavailable();`,
    releaseHelper: `import { ServiceUnavailableException } from '@nestjs/common';
export function releaseAuthorityUnavailable() {
  return new ServiceUnavailableException({
    statusCode: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
  });
}`,
    health: `@Get()
@ReleaseAuthorityProbe()
@Get('detailed')
@ReleaseAuthorityProbe()
status: isReleaseRestrictedRuntime(process.env) ? 'down' : 'up'`,
    probeUseFiles: [paths.health],
    appSetup: `allowSwaggerExport && process.env.SWAGGER_EXPORT === 'true'
exportMode || !isReleaseRestrictedRuntime(process.env)`,
    serverless: "configureApp(app, { skipCors: true });",
    edgeContainment: `Deno.env.get("SUPABASE_URL")
isLoopbackSupabaseUrl
export const serve = createReleaseContainedServe(stdServe);`,
    edgeEntrypoints: {
      "supabase/functions/example/index.ts":
        `import { serve } from "${EDGE_SERVE_SPECIFIER}";\nserve(() => new Response("ok"));`,
    },
    deployment: "Never set on Vercel.",
    loopFindings:
      "current production/Vercel\n  containment boundary ignores that variable",
    findingsRegister:
      "Historical observation, superseded 2026-09-04 by `INV-AUTHZ-028`",
    searchService: `if (isReleaseRestrictedRuntime(process.env)) return;
await this.initializeIndexes()
Meilisearch index bootstrap withheld: release authority is unavailable`,
  };
}

function selftest() {
  const valid = releaseAuthorityFixture();
  assert.deepEqual(releaseAuthorityProblems(valid), []);
  for (
    const mutation of [
      { product: valid.product.replace("None", "pilot") },
      { adr: valid.adr.replace("Proposed.", "Accepted.") },
      { preflight: valid.preflight.replace("- [ ] four", "- [x] four") },
      { guardrails: valid.guardrails.replace("do not assert", "assert") },
      {
        appModule: valid.appModule.replace(
          "{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }",
          "{ provide: APP_GUARD, useClass: AppThrottlerGuard }",
        ),
      },
      {
        releaseGuard: valid.releaseGuard.replace(
          "environment.VERCEL === '1'",
          "false",
        ),
      },
      {
        releaseGuard: valid.releaseGuard.replace(
          "!isExplicitDevelopmentOrTest(environment.NODE_ENV)",
          "environment.NODE_ENV === 'production'",
        ),
      },
      // Refusal removed from the guard: release-admission lets traffic through.
      {
        releaseGuard: valid.releaseGuard.replace(
          "throw releaseAuthorityUnavailable();",
          "return true;",
        ),
      },
      // Guard no longer imports the registered refusal from the helper.
      {
        releaseGuard: valid.releaseGuard.replace(
          "import { releaseAuthorityUnavailable } from './preprincipal-unavailable.helper';",
          "",
        ),
      },
      // Helper no longer carries the registered code.
      {
        releaseHelper: valid.releaseHelper.replace(
          "'RELEASE_AUTHORITY_UNAVAILABLE'",
          "'SERVICE_UNAVAILABLE'",
        ),
      },
      { health: valid.health.replace("? 'down'", "? 'up'") },
      {
        probeUseFiles: [
          ...valid.probeUseFiles,
          "backend/src/app.controller.ts",
        ],
      },
      { appSetup: `${valid.appSetup}\nprocess.env.SWAGGER_ENABLED === 'true'` },
      { serverless: "configureApp(app, { allowSwaggerExport: true });" },
      {
        edgeContainment: valid.edgeContainment.replace(
          "createReleaseContainedServe(stdServe)",
          "stdServe",
        ),
      },
      {
        edgeEntrypoints: {
          "supabase/functions/example/index.ts":
            'import { serve } from "https://deno.land/std@0.220.0/http/server.ts";\nserve(() => new Response("ok"));',
        },
      },
      {
        edgeEntrypoints: {
          "supabase/functions/example/index.ts":
            `import { serve } from "${EDGE_SERVE_SPECIFIER}";\nDeno.serve(() => new Response("ok"));`,
        },
      },
      {
        edgeEntrypoints: {
          "supabase/functions/example/index.ts":
            `import { serve } from "${EDGE_SERVE_SPECIFIER}";\nfunction bind(serve) { serve(() => new Response("unwrapped")); }\nbind(rawServe);`,
        },
      },
      {
        edgeEntrypoints: {
          "supabase/functions/example/index.ts":
            `import { serve } from "${EDGE_SERVE_SPECIFIER}";\nconst rawServe = Deno["serve"];\nrawServe(() => new Response("unwrapped"));\nserve(() => new Response("decoy"));`,
        },
      },
      {
        edgeEntrypoints: {
          "supabase/functions/example/index.ts":
            `import { serve } from "${EDGE_SERVE_SPECIFIER}";\nserve(() => new Response("one"));\nserve(() => new Response("two"));`,
        },
      },
      { edgeEntrypoints: {} },
      { deployment: "Set true on Vercel." },
      {
        searchService: valid.searchService.replace(
          "if (isReleaseRestrictedRuntime(process.env)) return;",
          "if (false) return;",
        ),
      },
    ]
  ) {
    const candidate = { ...valid, ...mutation };
    assert(releaseAuthorityProblems(candidate).length > 0);
  }
  releaseSecuritySelftest(valid.product);
  console.log("PASS: release-authority fail-closed selftest");
}

function releaseSecuritySelftest(product) {
  const digest = "sha256:selftest";
  const profile = "SELFTEST_PROFILE";
  const empty = { requiredByProfile: {}, decisions: [], exceptions: [] };
  // No profile approved or named: BLOCKED is the passing, fail-closed state.
  assert.deepEqual(releaseSecurityProblems({ product, register: empty }).problems, []);
  assert(releaseSecurityProblems({ product, register: null }).problems.length > 0);
  // Naming a digest and profile demands ELIGIBLE for exactly that pair.
  assert(
    releaseSecurityProblems({ product, register: empty, artifactDigest: digest, profileId: profile })
      .problems.length > 0,
  );
  const complete = {
    requiredByProfile: {
      [profile]: {
        controlIds: ["c1"],
        signalIds: ["s1"],
        recoveryPathIds: ["r1"],
        scanners: ["zap"],
      },
    },
    decisions: [{ decisionId: "d1", severity: "CRITICAL", kind: "THREAT", resolution: "EXCEPTED" }],
    exceptions: [
      {
        exceptionId: "e1",
        decisionId: "d1",
        artifactDigest: digest,
        profileId: profile,
        ownerRef: "owner",
        ownerActive: true,
        expiresAt: null,
        recoveryProofRef: "proof",
      },
    ],
    controls: [{ controlId: "c1", mutationProofRef: "mutation" }],
    signals: [{ signalId: "s1", available: true }],
    recoveryPaths: [{ pathId: "r1", ownerRef: "owner", available: true }],
    scans: [{ scanner: "zap", verdict: "PASSED", artifactDigest: digest }],
  };
  assert.deepEqual(
    releaseSecurityProblems({ product, register: complete, artifactDigest: digest, profileId: profile })
      .problems,
    [],
  );
  const unowned = structuredClone(complete);
  unowned.exceptions[0].ownerRef = null;
  assert(
    releaseSecurityProblems({ product, register: unowned, artifactDigest: digest, profileId: profile })
      .problems.length > 0,
  );
  assert(
    releaseSecurityProblems({ product, register: complete, artifactDigest: "sha256:other", profileId: profile })
      .problems.length > 0,
  );
}

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  const value = i >= 0 ? process.argv[i + 1] : undefined;
  return value && !value.startsWith("--") ? value : null;
}

function main() {
  if (process.argv.includes("--selftest")) {
    selftest();
    return;
  }
  const documents = Object.fromEntries(
    Object.entries(paths).map((
      [name, path],
    ) => [name, readFileSync(path, "utf8")]),
  );
  documents.probeUseFiles = filesContainingDecorator("backend/src");
  documents.edgeEntrypoints = readEdgeEntrypoints("supabase/functions");
  const problems = releaseAuthorityProblems(documents);
  const security = releaseSecurityProblems({
    product: documents.product,
    register: readRegister(DEFAULT_REGISTER_PATH),
    artifactDigest: argValue("--artifact-digest"),
    profileId: argValue("--profile"),
  });
  problems.push(...security.problems);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL: ${problem}`);
    process.exit(1);
  }
  console.log(
    `PASS: checked-in no-profile containment covers Nest source and ${
      Object.keys(documents.edgeEntrypoints).length
    } Edge entrypoints; deployment and runtime-envelope evidence remain OPEN.`,
  );
  console.log(
    security.verdict.verdict === "ELIGIBLE"
      ? `PASS: release security verdict ELIGIBLE for ${security.verdict.artifactDigest} / ${security.verdict.profileId}`
      : `PASS: release security verdict BLOCKED (fail-closed, no profile approved or named): ${formatReasons(
          security.verdict,
        )}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
