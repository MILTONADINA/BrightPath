#!/usr/bin/env node

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import process from "node:process";
import ts from "typescript";

const EDGE_SERVE_SPECIFIER = "../_shared/release-contained-serve.ts";

const paths = {
  product: "docs/product/PRODUCT_SPEC.md",
  adr: "docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md",
  preflight: "docs/architecture/PREFLIGHT_CHECKLIST.md",
  guardrails: "docs/architecture/guardrails/SURFACE_GUARDRAILS.md",
  appModule: "backend/src/app.module.ts",
  releaseGuard: "backend/src/common/guards/release-admission.guard.ts",
  health: "backend/src/common/health.controller.ts",
  appSetup: "backend/src/app-setup.ts",
  serverless: "backend/src/serverless.ts",
  edgeContainment: "supabase/functions/_shared/release-contained-serve.ts",
  deployment: "docs/deployment/DEPLOYMENT_GUIDE.md",
  loopFindings: "docs/LOOP_FINDINGS.md",
  findingsRegister: "docs/audit/FINDINGS_REGISTER.md",
  searchService: "backend/src/search/search.service.ts",
  activationLock: "backend/src/release-authority/release-activation-lock.ts",
  envelope: "backend/src/release-authority/release-envelope.service.ts",
  envelopeSources: "backend/src/release-authority/release-authority-sources.ts",
  envelopeModule: "backend/src/release-authority/release-authority.module.ts",
};

const RELEASE_AUTHORITY_ROOT = "backend/src/release-authority";

/**
 * INV-AUTHZ-032: the post-authentication stage two that an open lock needs.
 * The names are the contract a future implementation must meet (or edit this
 * rule together with its clause); none of them exists yet.
 */
export const STAGE_TWO = Object.freeze({
  path: `${RELEASE_AUTHORITY_ROOT}/release-stage-two.interceptor.ts`,
  classDeclaration: "export class ReleaseStageTwoInterceptor",
  fenceRecheck: "recheckFenceBeforeFirstByte(",
  registration: "{ provide: APP_INTERCEPTOR, useClass: ReleaseStageTwoInterceptor }",
});

export function releaseAuthorityProblems(documents) {
  const problems = [];
  const product = documents.product ?? "";
  const adr = documents.adr ?? "";
  const preflight = documents.preflight ?? "";
  const guardrails = documents.guardrails ?? "";
  const appModule = documents.appModule ?? "";
  const releaseGuard = documents.releaseGuard ?? "";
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
      "environment.NODE_ENV === 'production'",
      "environment.VERCEL === '1'",
      "environment.VERCEL_ENV !== undefined",
      "RELEASE_AUTHORITY_PROBE_KEY",
      "code: 'RELEASE_AUTHORITY_UNAVAILABLE'",
    ]
  ) {
    if (!releaseGuard.includes(required)) {
      problems.push(
        `ReleaseAdmissionGuard is missing fail-closed contract: ${required}`,
      );
    }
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
  problems.push(...releaseEnvelopeProblems(documents));

  return problems;
}

/**
 * INV-AUTHZ-032: the stage-one release envelope may exist only behind its
 * reviewed source lock while ADR-007 is Proposed (checked above). No
 * environment variable may open it, the production trust root and control
 * plane stay absent, and the guard refuses synchronously before any
 * envelope I/O.
 */
export function releaseEnvelopeProblems(documents) {
  const problems = [];
  const lock = documents.activationLock ?? "";
  const envelope = documents.envelope ?? "";
  const sources = documents.envelopeSources ?? "";
  const moduleSource = documents.envelopeModule ?? "";
  const guard = documents.releaseGuard ?? "";
  const files = documents.releaseAuthorityFiles ?? {};

  if (
    !/export const RELEASE_ENVELOPE_ACTIVATION:\s*ReleaseActivationLock\s*=\s*'LOCKED_PENDING_ADR_007_ACCEPTANCE';/
      .test(lock) ||
    /=\s*'OPEN_ADR_007_ACCEPTED'/.test(lock)
  ) {
    problems.push(
      "The release envelope activation lock must stay LOCKED_PENDING_ADR_007_ACCEPTANCE while ADR-007 is Proposed.",
    );
  }
  // Even after ADR-007 acceptance relaxes the rule above, an open lock needs
  // stage two: without it a TENANT/SCHOOL operation would have no
  // post-authentication selection and no fence recheck before the first byte.
  const stageTwo = files[STAGE_TWO.path] ?? "";
  if (
    /=\s*'OPEN_ADR_007_ACCEPTED'/.test(lock) &&
    !(
      stageTwo.includes(STAGE_TWO.classDeclaration) &&
      stageTwo.includes(STAGE_TWO.fenceRecheck) &&
      (documents.appModule ?? "").includes(STAGE_TWO.registration)
    )
  ) {
    problems.push(
      `An open release lock needs the stage-two boundary: ${STAGE_TWO.path} exporting ReleaseStageTwoInterceptor with recheckFenceBeforeFirstByte, registered as APP_INTERCEPTOR in app.module.ts.`,
    );
  }
  const lockCheck = envelope.indexOf(
    "RELEASE_ENVELOPE_ACTIVATION !== 'OPEN_ADR_007_ACCEPTED'",
  );
  const firstSourceRead = envelope.indexOf("this.sources.");
  if (
    lockCheck < 0 ||
    !envelope.includes("return deny('ACTIVATION_LOCKED');") ||
    firstSourceRead < 0 ||
    lockCheck > firstSourceRead
  ) {
    problems.push(
      "The release envelope must refuse on the closed lock before reading any trust-root or control-plane source.",
    );
  }
  if (
    !sources.includes("bootPolicy: () => NO_TRUST_ROOT,") ||
    !sources.includes("controlPlaneSnapshot: () => Promise.resolve(null),") ||
    !moduleSource.includes("useValue: PRODUCTION_RELEASE_AUTHORITY_SOURCES")
  ) {
    problems.push(
      "Production release-authority sources must keep NO_TRUST_ROOT and an unavailable control plane.",
    );
  }
  const probe = guard.indexOf("RELEASE_AUTHORITY_PROBE_KEY,");
  const precheck = guard.indexOf("this.envelope.precheck(className, handlerName)");
  const admit = guard.indexOf(".admitAtIngress(className, handlerName)");
  if (probe < 0 || precheck < 0 || admit < 0 || !(probe < precheck && precheck < admit)) {
    problems.push(
      "ReleaseAdmissionGuard must check the probe, then the synchronous envelope precheck, before any asynchronous admission.",
    );
  }
  const fileEntries = Object.entries(files);
  if (fileEntries.length === 0) {
    problems.push(`No ${RELEASE_AUTHORITY_ROOT} sources were inventoried.`);
  }
  for (const [path, text] of fileEntries) {
    if (
      /ALLOW_UNRELEASED|RELEASE_AUTHORITY_ENABLED|RELEASE_PROFILE_ENABLED|RELEASE_ENVELOPE_ENABLED/
        .test(text)
    ) {
      problems.push(`${path} contains an environment-style release bypass name.`);
    }
    // Two reads are narrowing-only and therefore allowed: the restricted-
    // runtime predicate (it can only add a refusal) anywhere, and platform
    // identity (it must match a signed manifest) in the sources file. Any
    // other process.env read could become an environment-driven allow path.
    let residue = text.replaceAll("isReleaseRestrictedRuntime(process.env)", "");
    if (path === paths.envelopeSources) {
      residue = residue.replaceAll("deploymentIdentityFromPlatform(process.env)", "");
    }
    if (/process\.env/.test(residue)) {
      problems.push(`${path} reads process.env beyond the narrowing-only restricted-runtime predicate and platform identity.`);
    }
  }
  const identityKeys = [...sources.matchAll(/environment\.([A-Z_]+)/g)].map((m) => m[1]);
  if (
    identityKeys.some(
      (key) => !["VERCEL_ENV", "VERCEL_PROJECT_ID", "VERCEL_GIT_COMMIT_SHA"].includes(key),
    )
  ) {
    problems.push(
      "Release platform identity may read only VERCEL_ENV, VERCEL_PROJECT_ID and VERCEL_GIT_COMMIT_SHA.",
    );
  }
  return problems;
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

function readReleaseAuthorityFiles(root) {
  const files = {};
  const pending = [root];
  while (pending.length > 0) {
    const directory = pending.pop();
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(fullPath);
      else if (
        entry.isFile() &&
        entry.name.endsWith(".ts") &&
        !entry.name.endsWith(".spec.ts") &&
        !entry.name.endsWith(".generated.ts")
      ) {
        files[relative(".", fullPath)] = readFileSync(fullPath, "utf8");
      }
    }
  }
  return files;
}

function selftest() {
  const valid = {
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
environment.NODE_ENV === 'production'
environment.VERCEL === '1'
environment.VERCEL_ENV !== undefined
code: 'RELEASE_AUTHORITY_UNAVAILABLE'`,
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
    activationLock:
      "export const RELEASE_ENVELOPE_ACTIVATION: ReleaseActivationLock =\n  'LOCKED_PENDING_ADR_007_ACCEPTANCE';",
    envelope: `if (RELEASE_ENVELOPE_ACTIVATION !== 'OPEN_ADR_007_ACCEPTED') {
  return deny('ACTIVATION_LOCKED');
}
const identity = this.sources.deploymentIdentity();`,
    envelopeSources: `deploymentIdentity: () => deploymentIdentityFromPlatform(process.env),
bootPolicy: () => NO_TRUST_ROOT,
controlPlaneSnapshot: () => Promise.resolve(null),
const vercelEnv = environment.VERCEL_ENV;
const projectId = environment.VERCEL_PROJECT_ID;
const commitSha = environment.VERCEL_GIT_COMMIT_SHA;`,
    envelopeModule: "useValue: PRODUCTION_RELEASE_AUTHORITY_SOURCES",
  };
  valid.releaseGuard = `${valid.releaseGuard}
RELEASE_AUTHORITY_PROBE_KEY,
if (this.envelope.precheck(className, handlerName)) throw unavailable();
return this.envelope.admitAtIngress(className, handlerName)`;
  valid.releaseAuthorityFiles = {
    [paths.envelopeSources]: valid.envelopeSources,
    [paths.envelope]: valid.envelope,
    "backend/src/release-authority/release-discovery.service.ts":
      "if (isReleaseRestrictedRuntime(process.env)) throw refusal();",
  };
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
      {
        activationLock: valid.activationLock.replace(
          "'LOCKED_PENDING_ADR_007_ACCEPTANCE'",
          "'OPEN_ADR_007_ACCEPTED'",
        ),
      },
      {
        envelope: `const identity = this.sources.deploymentIdentity();
if (RELEASE_ENVELOPE_ACTIVATION !== 'OPEN_ADR_007_ACCEPTED') {
  return deny('ACTIVATION_LOCKED');
}`,
      },
      {
        envelopeSources: valid.envelopeSources.replace(
          "bootPolicy: () => NO_TRUST_ROOT,",
          "bootPolicy: () => readBootPolicy(),",
        ),
      },
      {
        envelopeSources: valid.envelopeSources.replace(
          "controlPlaneSnapshot: () => Promise.resolve(null),",
          "controlPlaneSnapshot: () => store.read(),",
        ),
      },
      { envelopeModule: "useValue: TEST_SOURCES" },
      {
        releaseGuard: valid.releaseGuard.replace(
          "if (this.envelope.precheck(className, handlerName)) throw unavailable();",
          "",
        ),
      },
      {
        releaseAuthorityFiles: {
          ...valid.releaseAuthorityFiles,
          [paths.envelope]: `${valid.envelope}\nif (process.env.RELEASE_ENVELOPE_ENABLED) return admit();`,
        },
      },
      {
        releaseAuthorityFiles: {
          ...valid.releaseAuthorityFiles,
          "backend/src/release-authority/profile-manifest.ts": "const now = process.env.FAKE_NOW;",
        },
      },
      {
        releaseAuthorityFiles: {
          ...valid.releaseAuthorityFiles,
          "backend/src/release-authority/release-discovery.service.ts":
            "deploymentIdentityFromPlatform(process.env)",
        },
      },
      {
        envelopeSources: `${valid.envelopeSources}\nconst override = environment.RELEASE_PROFILE;`,
      },
      { releaseAuthorityFiles: {} },
    ]
  ) {
    const candidate = { ...valid, ...mutation };
    assert(releaseAuthorityProblems(candidate).length > 0);
  }
  // The stage-two rule fires on its own for an open lock without stage two,
  // and is satisfied (leaving only the Proposed-ADR lock rule) when it exists.
  const openLock = valid.activationLock.replace(
    "'LOCKED_PENDING_ADR_007_ACCEPTANCE'",
    "'OPEN_ADR_007_ACCEPTED'",
  );
  const stageTwoProblem = (candidate) =>
    releaseAuthorityProblems(candidate).some((problem) =>
      problem.startsWith("An open release lock needs the stage-two boundary")
    );
  assert(stageTwoProblem({ ...valid, activationLock: openLock }));
  assert(!stageTwoProblem(valid));
  const withStageTwo = {
    ...valid,
    activationLock: openLock,
    appModule: `${valid.appModule}\n${STAGE_TWO.registration}`,
    releaseAuthorityFiles: {
      ...valid.releaseAuthorityFiles,
      [STAGE_TWO.path]: `${STAGE_TWO.classDeclaration} { recheckFenceBeforeFirstByte() {} }`,
    },
  };
  assert(!stageTwoProblem(withStageTwo));
  for (
    const missing of [
      { appModule: valid.appModule },
      { releaseAuthorityFiles: valid.releaseAuthorityFiles },
      {
        releaseAuthorityFiles: {
          ...valid.releaseAuthorityFiles,
          [STAGE_TWO.path]: STAGE_TWO.classDeclaration,
        },
      },
    ]
  ) {
    assert(stageTwoProblem({ ...withStageTwo, ...missing }));
  }
  console.log("PASS: release-authority fail-closed selftest");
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
  documents.releaseAuthorityFiles = readReleaseAuthorityFiles(
    RELEASE_AUTHORITY_ROOT,
  );
  const problems = releaseAuthorityProblems(documents);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL: ${problem}`);
    process.exit(1);
  }
  console.log(
    `PASS: checked-in no-profile containment covers Nest source and ${
      Object.keys(documents.edgeEntrypoints).length
    } Edge entrypoints; deployment and runtime-envelope evidence remain OPEN.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
