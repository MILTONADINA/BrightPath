#!/usr/bin/env node
/**
 * Prevent new Tailwind utility styling on BrightPath web surfaces.
 *
 * The portal still has grandfathered utility-class debt.  This checker binds
 * each existing JSX className initializer to its file and normalized source
 * digest, so moving an old initializer into a new file or growing one in place
 * is a violation.  Removing debt is always allowed; `--update` only tightens
 * the baseline after the live tree already passes.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import {
  compareIdentityDebt,
  updateShrinkOnlyRatchet,
} from "./shrink-only-ratchet.mjs";
import ts from "typescript";

const ROOTS = [
  ["apps/portal/src", 1500],
  ["apps/marketing/src", 10],
];
const BASELINE_FILE = "scripts/.web-tailwind-baseline.json";
const UTILITY_TOKEN = new RegExp(
  "^(?:[a-z][a-z0-9_-]*:)*(?:" +
    "-?(?:m[trblxy]?|p[trblxy]?|space-[xy]|gap[xy]?|w|min-w|max-w|h|min-h|max-h|" +
    "bg|text|border(?:-[trblxy])?|rounded(?:-[trbl])?|shadow|grid-cols|grid-rows|" +
    "col-span|row-span|flex|items|justify|content|self|place-items|font|leading|" +
    "tracking|opacity|overflow(?:-[xy])?|cursor|transition|duration|delay|ease|" +
    "animate|object|z|top|right|bottom|left|inset[xy]?)-[^\\s]+|" +
    "flex|grid|inline-flex|inline-grid|block|inline-block|hidden|relative|absolute|" +
    "fixed|sticky|uppercase|lowercase|capitalize|italic|truncate|sr-only|border|" +
    "rounded|shadow" +
    ")$",
);

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function excluded(path) {
  return (
    /(?:^|\/)tests?(?:\/|$)/.test(path) ||
    /\.(?:test|spec)\.tsx$/.test(path)
  );
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = normalize(join(dir, entry.name));
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile() && path.endsWith(".tsx") && !excluded(path)) out.push(path);
  }
  return out;
}

function classStrings(node, out = []) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    out.push(node.text);
    return out;
  }
  if (ts.isTemplateExpression(node)) {
    out.push(node.head.text);
    for (const span of node.templateSpans) {
      classStrings(span.expression, out);
      out.push(span.literal.text);
    }
    return out;
  }
  ts.forEachChild(node, (child) => {
    classStrings(child, out);
  });
  return out;
}

function tailwindTokens(strings) {
  return [
    ...new Set(
      strings
        .flatMap((value) => value.split(/\s+/))
        .map((value) => value.trim())
        .filter((value) => value && UTILITY_TOKEN.test(value)),
    ),
  ].sort();
}

export function occurrencesIn(path, source) {
  const sourceFile = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const occurrences = [];
  function visit(node) {
    if (
      ts.isJsxAttribute(node) &&
      node.name.text === "className" &&
      node.initializer
    ) {
      const tokens = tailwindTokens(classStrings(node.initializer));
      if (tokens.length > 0) {
        const normalizedInitializer = node.initializer
          .getText(sourceFile)
          .replace(/\s+/g, " ")
          .trim();
        occurrences.push({
          path,
          digest: sha256(normalizedInitializer),
          line:
            sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          tokens,
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return occurrences;
}

function summarize(occurrences) {
  const grouped = new Map();
  for (const occurrence of occurrences) {
    const key = `${occurrence.path}\0${occurrence.digest}`;
    const current = grouped.get(key) ?? {
      path: occurrence.path,
      digest: occurrence.digest,
      count: 0,
    };
    current.count += 1;
    grouped.set(key, current);
  }
  return [...grouped.values()].sort(
    (left, right) =>
      left.path.localeCompare(right.path) || left.digest.localeCompare(right.digest),
  );
}

function snapshot(entries) {
  const allowedOccurrenceSha256 = summarize(entries).flatMap((entry) =>
    Array.from({ length: entry.count }, (_, ordinal) =>
      sha256(`${entry.path}\0${entry.digest}\0${ordinal}`),
    ),
  );
  return {
    schema_version: 1,
    invariant: "INV-STRUCT-008",
    allowed_occurrence_sha256: allowedOccurrenceSha256.sort(),
  };
}

function diskScan() {
  const files = [];
  for (const [root, minimumFiles] of ROOTS) {
    const rootFiles = walk(root);
    if (rootFiles.length < minimumFiles) {
      throw new Error(
        `web MUI-only scan saw ${rootFiles.length} TSX files under ${root} ` +
          `(floor ${minimumFiles})`,
      );
    }
    files.push(...rootFiles);
  }
  files.sort();
  const occurrences = [];
  for (const path of files) {
    occurrences.push(...occurrencesIn(path, readFileSync(path, "utf8")));
  }
  return {
    files,
    occurrences,
  };
}

function headSnapshot() {
  const headPatterns = [];
  for (const [root] of ROOTS) headPatterns.push(`${root}/**/*.tsx`);
  const raw = execFileSync(
    "git",
    [
      "grep",
      "-l",
      "className",
      "HEAD",
      "--",
      ...headPatterns,
    ],
    { encoding: "utf8" },
  );
  const files = raw
    .split("\n")
    .filter(Boolean)
    .map((value) => value.replace(/^HEAD:/, ""))
    .filter((path) => !excluded(path));
  const occurrences = [];
  for (const path of files) {
    occurrences.push(
      ...occurrencesIn(
        path,
        execFileSync("git", ["show", `HEAD:${path}`], { encoding: "utf8" }),
      ),
    );
  }
  return snapshot(occurrences);
}

function parseBaseline(text) {
  const baseline = JSON.parse(text);
  if (
    baseline?.schema_version !== 1 ||
    baseline?.invariant !== "INV-STRUCT-008" ||
    !Array.isArray(baseline?.allowed_occurrence_sha256)
  ) {
    throw new Error(`${BASELINE_FILE} has an invalid schema`);
  }
  const hashes = baseline.allowed_occurrence_sha256;
  if (
    hashes.some((value) => typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value)) ||
    new Set(hashes).size !== hashes.length
  ) {
    throw new Error(`${BASELINE_FILE} contains a malformed or duplicate hash`);
  }
  return baseline;
}

function loadBaseline() {
  return parseBaseline(readFileSync(BASELINE_FILE, "utf8"));
}

function violations(current, baseline) {
  const allowed = new Set(baseline.allowed_occurrence_sha256);
  return current.filter((entry) =>
    Array.from({ length: entry.count }, (_, ordinal) =>
      sha256(`${entry.path}\0${entry.digest}\0${ordinal}`),
    ).some((digest) => !allowed.has(digest)),
  );
}

function selftest() {
  const clean = occurrencesIn(
    "clean.tsx",
    '<Box className="product-card" sx={{ display: "flex" }} />',
  );
  const dirty = occurrencesIn(
    "dirty.tsx",
    '<div className={`sm:grid ${ok ? "bg-red-500 text-white" : "rounded"}`} />',
  );
  if (clean.length !== 0) throw new Error("custom classes or sx were misclassified");
  if (
    dirty.length !== 1 ||
    !["bg-red-500", "rounded", "sm:grid", "text-white"].every((token) =>
      dirty[0].tokens.includes(token),
    )
  ) {
    throw new Error("Tailwind utility variants were not detected");
  }
  const base = snapshot(dirty);
  if (violations(summarize(dirty), base).length !== 0) {
    throw new Error("an exact baseline did not pass");
  }
  const moved = occurrencesIn("moved.tsx", '<div className="bg-red-500" />');
  if (violations(summarize(moved), base).length !== 1) {
    throw new Error("moving grandfathered utility styling was not rejected");
  }
  console.log("web MUI-only detector self-test PASS (4 assertions)");
}

function main() {
  const option = process.argv[2];
  if (option === "--selftest") return selftest();
  if (option === "--snapshot-head") {
    process.stdout.write(`${JSON.stringify(headSnapshot(), null, 2)}\n`);
    return;
  }
  if (option && option !== "--update") {
    throw new Error(`unknown option: ${option}`);
  }
  const { files, occurrences } = diskScan();
  const currentEntries = summarize(occurrences);
  const baseline = loadBaseline();
  const newEntries = violations(currentEntries, baseline);
  if (newEntries.length > 0) {
    for (const entry of newEntries) {
      const examples = occurrences
        .filter((value) => value.path === entry.path && value.digest === entry.digest)
        .map((value) => `${value.line} [${value.tokens.join(", ")}]`)
        .join("; ");
      console.error(`NEW Tailwind utility styling: ${entry.path}:${examples}`);
    }
    throw new Error(
      "web surfaces use MUI sx/styled(); grandfathered Tailwind debt may only shrink",
    );
  }
  if (option === "--update") {
    const current = snapshot(occurrences);
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_FILE,
      current,
      parseBaseline,
      compare: (next, prior) =>
        compareIdentityDebt(
          next.allowed_occurrence_sha256,
          prior.allowed_occurrence_sha256,
        ),
      serialize: (next) => `${JSON.stringify(next, null, 2)}\n`,
      label: "web MUI-only baseline",
    });
    console.log(
      `baseline ${transition.changed ? "tightened" : "unchanged"} at ${current.allowed_occurrence_sha256.length} utility initializers`,
    );
    return;
  }
  console.log(
    `PASS: ${files.length} web TSX files; ${occurrences.length} grandfathered Tailwind initializers did not grow`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
