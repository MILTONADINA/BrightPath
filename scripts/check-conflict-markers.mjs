#!/usr/bin/env node
/**
 * INV-VERIFY-059 — no tracked or working-tree file may contain a merge-conflict
 * marker: a start/separator/end triple, or a lone start or end marker.
 *
 * Two layers:
 *   1. a content scan of every tracked and untracked-unignored text file;
 *   2. `git diff --check HEAD` (staged + unstaged), filtered to its
 *      "leftover conflict marker" findings (whitespace findings are not this
 *      gate's concern).
 *
 * The markers are built by repetition so this file never contains one.
 *
 * Usage:
 *   node scripts/check-conflict-markers.mjs
 *   node scripts/check-conflict-markers.mjs --selftest
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const START = "<".repeat(7) + " ";
const SEPARATOR = "=".repeat(7);
const END = ">".repeat(7) + " ";
// Floor on text files actually read: an empty `git ls-files` must not pass.
const MIN_TEXT_FILES = 12_000;
/**
 * Explicit allowlist of paths that legitimately contain marker triples (e.g.
 * merge-conflict fixtures). Exact repo-relative paths only; every entry needs a
 * reason, and an entry that no longer matches a scanned file fails the gate.
 */
export const ALLOWLIST = Object.freeze([]);

export function isBinary(buffer) {
  return buffer.subarray(0, 8000).includes(0);
}

/**
 * Every reading of a file a marker could hide in. UTF-16 text (BOM or not) holds
 * a NUL per ASCII character, so it looks binary and a latin1 read sees
 * `<\0<\0...`: decode it as UTF-16LE, and as UTF-16BE via a one-byte shift.
 */
export function decodings(buffer, binary) {
  if (!binary) return [buffer.toString("utf8")];
  const out = [buffer.toString("latin1")];
  for (const from of [0, 1]) {
    const even = Buffer.from(buffer.subarray(from, buffer.length - ((buffer.length - from) % 2)));
    out.push(even.toString("utf16le"), even.swap16().toString("utf16le"));
  }
  return out;
}

/** Lines of `text`, splitting on LF, CRLF and bare CR, with a leading BOM removed. */
export function splitLines(text) {
  return text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
}

// Git treats a marker run followed by whitespace (space or tab) or the end of the line as a marker.
const isStart = (line) => line === START.trimEnd() || /^<{7}\s/.test(line);
const isEnd = (line) => line === END.trimEnd() || /^>{7}\s/.test(line);
const isSeparator = (line) => line.trimEnd() === SEPARATOR;

/**
 * First conflict marker of any shape: the first ordered triple, otherwise the
 * first lone start or end marker (a half-resolved conflict). A lone separator
 * is a setext heading and is not a finding.
 */
export function findConflictMarker(text) {
  const triple = findConflictTriple(text);
  if (triple) return triple;
  const lines = splitLines(text);
  for (let i = 0; i < lines.length; i += 1) {
    if (isStart(lines[i]) || isEnd(lines[i])) return { start: i + 1, separator: 0, end: i + 1 };
  }
  return null;
}

/** Returns 1-based line numbers of the first ordered marker triple, or null. */
export function findConflictTriple(text) {
  let start = 0;
  let separator = 0;
  const lines = splitLines(text);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!start) {
      if (isStart(line)) start = i + 1;
    } else if (!separator) {
      if (isSeparator(line)) separator = i + 1;
      else if (isStart(line)) start = i + 1;
    } else if (isEnd(line)) {
      return { start, separator, end: i + 1 };
    } else if (isStart(line)) {
      start = i + 1;
      separator = 0;
    }
  }
  return null;
}

export function scanFiles(root, files, allowlist = ALLOWLIST) {
  const allowed = new Set(allowlist.map((e) => e.path));
  const hits = [];
  let textFiles = 0;
  const matchedAllow = new Set();
  for (const rel of files) {
    let buffer;
    try {
      buffer = readFileSync(join(root, rel));
    } catch {
      continue; // deleted in the working tree
    }
    // A NUL byte must not hide a marker: binary files are scanned too (as
    // latin1, so no byte sequence is lost) but do not count toward the floor.
    const binary = isBinary(buffer);
    if (!binary) textFiles += 1;
    const triple = decodings(buffer, binary).map(findConflictMarker).find(Boolean);
    if (!triple) continue;
    if (allowed.has(rel)) matchedAllow.add(rel);
    else hits.push({ file: rel, ...triple });
  }
  const stale = [...allowed].filter((p) => !matchedAllow.has(p));
  return { hits, textFiles, stale };
}

export function validateAllowlist(allowlist) {
  return allowlist
    .filter((e) => typeof e?.path !== "string" || typeof e?.reason !== "string" || e.reason.trim().length < 10)
    .map((e) => `allowlist entry needs path and a descriptive reason: ${JSON.stringify(e)}`);
}

/** Extract "leftover conflict marker" findings from `git diff --check` output. */
export function parseDiffCheck(output) {
  return output
    .split("\n")
    .filter((l) => l.endsWith(": leftover conflict marker"))
    .map((l) => l.slice(0, -": leftover conflict marker".length));
}

function git(args, cwd = ROOT) {
  return execFileSync("git", args, { cwd, encoding: "buffer", maxBuffer: 1 << 28 });
}

function listFiles(cwd = ROOT) {
  return git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd)
    .toString("utf8")
    .split("\0")
    .filter(Boolean);
}

function workingTreeDiffCheck() {
  // Exit status 2 means whitespace findings, which are out of scope here.
  const res = spawnSync("git", ["diff", "--check", "HEAD"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  if (res.error || (res.status !== 0 && res.status !== 2)) {
    throw new Error(`git diff --check failed: ${res.error?.message ?? res.stderr}`);
  }
  return parseDiffCheck(res.stdout);
}

function main() {
  const bad = validateAllowlist(ALLOWLIST);
  const { hits, textFiles, stale } = scanFiles(ROOT, listFiles());
  const diffHits = workingTreeDiffCheck();
  for (const p of bad) console.error(`FAIL: ${p}`);
  for (const s of stale) console.error(`FAIL: stale allowlist entry (no marker triple in file): ${s}`);
  for (const h of hits) {
    console.error(`CONFLICT: ${h.file}:${h.start}-${h.end} (separator at ${h.separator})`);
  }
  for (const d of diffHits) console.error(`CONFLICT (git diff --check): ${d}`);
  if (textFiles < MIN_TEXT_FILES) {
    console.error(`FAIL: conflict-marker scan underscanned (${textFiles} text files, floor ${MIN_TEXT_FILES}).`);
    return 1;
  }
  if (bad.length || stale.length || hits.length || diffHits.length) {
    console.error(`FAIL: ${hits.length + diffHits.length} merge-conflict marker finding(s).`);
    return 1;
  }
  console.log(`PASS: no conflict markers (${textFiles} text files scanned, ${ALLOWLIST.length} allowlisted)`);
  return 0;
}

export function selftest() {
  const results = [];
  const check = (name, ok) => {
    results.push({ name, ok });
    if (!ok) console.error(`SELFTEST FAIL: ${name}`);
  };
  const triple = (a = "ours", b = "theirs") =>
    ["keep", START + "HEAD", a, SEPARATOR, b, END + "topic", "tail", ""].join("\n");

  // Positive: refused shapes.
  check("detects a standard triple", findConflictTriple(triple())?.end === 6);
  check("detects a CRLF triple", findConflictTriple(triple().replaceAll("\n", "\r\n")) !== null);
  check(
    "detects a diff3 triple",
    findConflictTriple(["a", START + "HEAD", "x", "|".repeat(7) + " base", "y", SEPARATOR, "z", END + "t"].join("\n")) !== null,
  );
  check(
    "detects the second of two triples",
    findConflictTriple(["a", START + "x", "b", "c", START + "y", "d", SEPARATOR, "e", END + "z"].join("\n"))?.start === 5,
  );

  // Negative: allowed shapes.
  check("ignores a lone separator (setext heading)", findConflictTriple(["Title", SEPARATOR, "body", ""].join("\n")) === null);
  check("ignores start without end", findConflictTriple([START + "HEAD", "a", SEPARATOR, ""].join("\n")) === null);
  check("ignores out-of-order markers", findConflictTriple([END + "t", SEPARATOR, START + "h", ""].join("\n")) === null);
  check("ignores indented markers", findConflictTriple(["  " + START + "h", "  " + SEPARATOR, "  " + END + "t"].join("\n")) === null);
  check("ignores longer separator runs", findConflictTriple([START + "h", SEPARATOR + "=", END + "t"].join("\n")) === null);
  check("detects marker runs without the trailing space", findConflictTriple(["<".repeat(7), SEPARATOR, ">".repeat(7)].join("\n")) !== null);
  check("ignores marker runs with text glued on", findConflictMarker(["<".repeat(7) + "x", SEPARATOR, ">".repeat(7) + "x"].join("\n")) === null);
  check("ignores shorter runs", findConflictTriple(["<".repeat(6) + " h", "=".repeat(6), ">".repeat(6) + " t"].join("\n")) === null);
  check("ignores empty input", findConflictTriple("") === null);
  check("ignores a separator and end marker with no start", findConflictTriple(["a", SEPARATOR, END + "t"].join("\n")) === null);
  check("a full triple reports its end line, not the first lone marker", findConflictMarker(triple())?.end === 6);
  check("ignores 8-character marker runs", findConflictMarker(["<".repeat(8) + " h", "=".repeat(8), ">".repeat(8) + " t"].join("\n")) === null);
  check("lone separator is not a marker", findConflictMarker(["Title", SEPARATOR, "body"].join("\n")) === null);

  // Review round 1: shapes that used to hide a marker.
  const bareStart = START.trimEnd();
  const bareEnd = END.trimEnd();
  check("detects bare start and end markers", findConflictTriple([bareStart, "a", SEPARATOR, "b", bareEnd].join("\n"))?.end === 5);
  check("detects a separator with trailing whitespace", findConflictTriple([START + "h", "a", SEPARATOR + " \t", "b", END + "t"].join("\n")) !== null);
  check("detects CR-only line endings", findConflictTriple(triple().replaceAll("\n", "\r")) !== null);
  check("detects a triple whose first line follows a BOM", findConflictTriple("\uFEFF" + triple().split("\n").slice(1).join("\n")) !== null);
  check("BOM before the start marker is stripped", findConflictTriple("\uFEFF" + [START + "h", "a", SEPARATOR, "b", END + "t"].join("\n"))?.start === 1);
  check("detects a lone start marker", findConflictMarker(["a", START + "HEAD", "b"].join("\n"))?.start === 2);
  check("detects a lone end marker", findConflictMarker(["a", "b", END + "topic"].join("\n"))?.end === 3);
  check("detects a lone bare end marker", findConflictMarker(["a", bareEnd].join("\n"))?.end === 2);
  check("detects a start marker after the first line", findConflictTriple(["keep", "keep", START + "h", "a", SEPARATOR, "b", END + "t"].join("\n"))?.start === 3);
  check("a restarted start marker resets the separator", findConflictTriple([START + "a", "x", SEPARATOR, START + "b", "y", END + "z"].join("\n")) === null);

  // Filesystem scan, binary exclusion, allowlist.
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "conflict-gate-"));
  try {
    mkdirSync(join(dir, "sub"));
    writeFileSync(join(dir, "bad.txt"), triple());
    writeFileSync(join(dir, "sub", "ok.txt"), "nothing here\n");
    writeFileSync(join(dir, "fixture.txt"), triple());
    writeFileSync(join(dir, "bin.dat"), Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(triple())]));
    writeFileSync(join(dir, "plain.bin"), Buffer.from([0, 1, 2, 255, 10, 13, 60, 61, 62, 10]));
    const le = Buffer.from(triple(), "utf16le");
    writeFileSync(join(dir, "u16le-bom.txt"), Buffer.concat([Buffer.from([0xff, 0xfe]), le]));
    writeFileSync(join(dir, "u16be-bom.txt"), Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(le).swap16()]));
    writeFileSync(join(dir, "u16le.txt"), le);
    writeFileSync(join(dir, "u16-clean.txt"), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("nothing here\n", "utf16le")]));
    const u16 = scanFiles(dir, ["u16le-bom.txt", "u16be-bom.txt", "u16le.txt", "u16-clean.txt"], []);
    check("scan finds a marker triple in UTF-16LE (BOM and BOM-less) and UTF-16BE files", u16.hits.map((h) => h.file).sort().join() === "u16be-bom.txt,u16le-bom.txt,u16le.txt");
    const files = ["bad.txt", "sub/ok.txt", "fixture.txt", "bin.dat", "plain.bin", "gone.txt"];
    let r = scanFiles(dir, files, []);
    check("scan flags the text and NUL-bearing files with a triple", r.hits.map((h) => h.file).sort().join() === "bad.txt,bin.dat,fixture.txt");
    check("scan counts only text files toward the floor and tolerates deleted files", r.textFiles === 3);
    const allow = [{ path: "fixture.txt", reason: "intentional merge-conflict fixture" }];
    r = scanFiles(dir, files, allow);
    check("allowlist admits only the listed path", r.hits.map((h) => h.file).sort().join() === "bad.txt,bin.dat" && r.stale.length === 0);
    check("allowlist entry with a 10-character reason is accepted", validateAllowlist([{ path: "x", reason: "0123456789" }]).length === 0);
    check("allowlist entry with a 9-character reason is rejected", validateAllowlist([{ path: "x", reason: "012345678" }]).length === 1);
    check("allowlist entry with a padded short reason is rejected", validateAllowlist([{ path: "x", reason: "   short   " }]).length === 1);
    r = scanFiles(dir, ["sub/ok.txt"], allow);
    check("allowlist entry without a marker triple is stale", r.stale.join() === "fixture.txt");
    check("allowlist entry without a reason is rejected", validateAllowlist([{ path: "x" }]).length === 1);

    // git diff --check layer, against a file outside any index.
    const res = spawnSync("git", ["diff", "--no-index", "--check", "--", "/dev/null", join(dir, "bad.txt")], { encoding: "utf8" });
    check("git diff --check reports the markers", parseDiffCheck(res.stdout).length === 3);
    const clean = spawnSync("git", ["diff", "--no-index", "--check", "--", "/dev/null", join(dir, "sub", "ok.txt")], { encoding: "utf8" });
    check("git diff --check is quiet for clean text", parseDiffCheck(clean.stdout).length === 0);
    check("diff-check parser ignores whitespace findings", parseDiffCheck("a.txt:1: trailing whitespace.\n").length === 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const failed = results.filter((x) => !x.ok);
  if (failed.length) {
    console.error(`FAIL: conflict-markers selftest (${failed.length}/${results.length} failed)`);
    return 1;
  }
  console.log(`PASS: conflict-markers selftest (${results.length} cases)`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = process.argv.includes("--selftest") ? selftest() : main();
}
