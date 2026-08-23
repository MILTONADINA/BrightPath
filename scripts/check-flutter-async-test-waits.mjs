#!/usr/bin/env node
/**
 * Reject conditional async waits bounded by scheduler-turn counts.
 *
 * `for (i < 20 && !ready) await Future.delayed(...)` is not a timeout: the
 * elapsed wall time changes with runner load, so a healthy async operation can
 * fail only in the full suite. Tests must wait for their causal condition with
 * a real deadline instead. Unconditional turn drains are outside this rule.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = "apps/flutter/test";
const MIN_FILES = 300;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile() && path.endsWith(".dart")) out.push(path);
  }
  return out;
}

function maskCommentsAndStrings(source) {
  const out = source.split("");
  let index = 0;
  let blockDepth = 0;
  let quote = "";
  let triple = false;

  const mask = (at) => {
    if (out[at] !== "\n" && out[at] !== "\r") out[at] = " ";
  };

  while (index < source.length) {
    if (blockDepth > 0) {
      if (source.startsWith("/*", index)) {
        mask(index);
        mask(index + 1);
        blockDepth += 1;
        index += 2;
      } else if (source.startsWith("*/", index)) {
        mask(index);
        mask(index + 1);
        blockDepth -= 1;
        index += 2;
      } else {
        mask(index++);
      }
      continue;
    }

    if (quote) {
      const delimiter = triple ? quote.repeat(3) : quote;
      if (source.startsWith(delimiter, index)) {
        for (let offset = 0; offset < delimiter.length; offset += 1) {
          mask(index + offset);
        }
        index += delimiter.length;
        quote = "";
        triple = false;
      } else if (!triple && source[index] === "\\") {
        mask(index);
        if (index + 1 < source.length) mask(index + 1);
        index += 2;
      } else {
        mask(index++);
      }
      continue;
    }

    if (source.startsWith("//", index)) {
      while (index < source.length && source[index] !== "\n") mask(index++);
      continue;
    }
    if (source.startsWith("/*", index)) {
      mask(index);
      mask(index + 1);
      blockDepth = 1;
      index += 2;
      continue;
    }
    if (source[index] === "'" || source[index] === '"') {
      quote = source[index];
      triple = source.startsWith(quote.repeat(3), index);
      const length = triple ? 3 : 1;
      for (let offset = 0; offset < length; offset += 1) mask(index + offset);
      index += length;
      continue;
    }
    index += 1;
  }
  return out.join("");
}

function matchingDelimiter(source, start, open, close) {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === open) depth += 1;
    else if (source[index] === close && --depth === 0) return index;
  }
  return -1;
}

function splitForHeader(header) {
  const parts = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < header.length; index += 1) {
    if ("([{".includes(header[index])) depth += 1;
    else if (")]}".includes(header[index])) depth -= 1;
    else if (header[index] === ";" && depth === 0) {
      parts.push(header.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(header.slice(start));
  return parts;
}

export function findFixedTurnConditionalWaits(source) {
  const masked = maskCommentsAndStrings(source);
  const findings = [];
  const forPattern = /\bfor\s*\(/g;
  let match;
  while ((match = forPattern.exec(masked)) !== null) {
    const headerStart = masked.indexOf("(", match.index);
    const headerEnd = matchingDelimiter(masked, headerStart, "(", ")");
    if (headerEnd < 0) continue;
    const parts = splitForHeader(masked.slice(headerStart + 1, headerEnd));
    if (parts.length !== 3) continue;
    const condition = parts[1];
    if (!/\b[A-Za-z_]\w*\s*<\s*\d+\b/.test(condition) || !condition.includes("&&")) {
      continue;
    }
    let bodyStart = headerEnd + 1;
    while (/\s/.test(masked[bodyStart] ?? "")) bodyStart += 1;
    if (masked[bodyStart] !== "{") continue;
    const bodyEnd = matchingDelimiter(masked, bodyStart, "{", "}");
    if (bodyEnd < 0) continue;
    const body = masked.slice(bodyStart + 1, bodyEnd);
    if (!/await\s+Future(?:<\s*void\s*>)?\.delayed\s*\(/.test(body)) continue;
    findings.push({
      line: source.slice(0, match.index).split("\n").length,
      snippet: source.slice(match.index, headerEnd + 1).replace(/\s+/g, " "),
    });
  }
  return findings;
}

function selftest() {
  const bad = `
    for (var i = 0;
        i < 20 && !state.messages.any((message) => message.ready);
        i++) {
      await Future<void>.delayed(Duration.zero);
    }
  `;
  const safe = `
    while (!ready) {
      if (stopwatch.elapsed >= timeout) fail('timeout');
      await Future<void>.delayed(const Duration(milliseconds: 1));
    }
    for (var i = 0; i < 20; i++) {
      await Future<void>.delayed(Duration.zero);
    }
    // for (var i = 0; i < 20 && !ready; i++) {
    //   await Future<void>.delayed(Duration.zero);
    // }
  `;
  if (findFixedTurnConditionalWaits(bad).length !== 1) {
    throw new Error("selftest failed: multiline fixed-turn wait was not detected");
  }
  if (findFixedTurnConditionalWaits(safe).length !== 0) {
    throw new Error("selftest failed: deadline/unconditional wait was rejected");
  }
  console.log("PASS: Flutter async-wait detector self-test");
}

function main() {
  const files = walk(ROOT).sort();
  if (files.length < MIN_FILES) {
    throw new Error(`Flutter test corpus scanned only ${files.length} files; floor ${MIN_FILES}`);
  }
  const findings = [];
  for (const path of files) {
    for (const finding of findFixedTurnConditionalWaits(
      readFileSync(path, "utf8"),
    )) {
      findings.push({ path, ...finding });
    }
  }
  if (findings.length > 0) {
    console.error(
      "FAIL: conditional Flutter test waits must use a causal condition with a real deadline:",
    );
    for (const finding of findings) {
      console.error(`  ${finding.path}:${finding.line} ${finding.snippet}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(`PASS: ${files.length} Flutter test files use no fixed-turn conditional waits`);
}

if (process.argv.includes("--selftest")) selftest();
else if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
