/**
 * Static a11y scanner (F-028).
 *
 * Flags two WCAG gaps:
 *  - <IconButton ...> with no aria-label / aria-labelledby / title / spread props
 *  - onClick on a non-interactive element (Box/div/span/Card/Paper) with no
 *    role / tabIndex / onKeyDown / component=button to make it keyboard-operable
 *
 * Usage: node scripts/a11y.mjs   (run from apps/portal)
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "src");

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else if (extname(p) === ".tsx") out.push(p);
  }
  return out;
}

// Read a JSX opening tag starting at index `start` (`<Tag`). Returns the full
// opening-tag text up to the matching top-level `>`.
function readOpeningTag(txt, start) {
  let depth = 0;
  let inStr = null;
  for (let i = start; i < txt.length; i++) {
    const c = txt[i];
    if (inStr) {
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") inStr = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return txt.slice(start, i + 1);
  }
  return txt.slice(start, start + 400);
}

const NONINTERACTIVE = ["Box", "div", "span", "Card", "Paper"];

let iconButtonMisses = 0;
let clickableMisses = 0;
const details = [];

for (const file of walk(SRC).filter((f) => !/\.test\.|\/tests\//.test(f.replace(/\\/g, "/")))) {
  const txt = readFileSync(file, "utf8");
  const rel = file.replace(SRC, "src").replace(/\\/g, "/");

  // IconButton without an accessible name
  const ibRe = /<IconButton(\s|>)/g;
  let match;
  while ((match = ibRe.exec(txt)) !== null) {
    const tag = readOpeningTag(txt, match.index);
    const hasName =
      /aria-label[=\s]/.test(tag) ||
      /aria-labelledby[=\s]/.test(tag) ||
      /\btitle[=\s]/.test(tag) ||
      /\{\.\.\./.test(tag); // spread props may carry the label
    if (!hasName) {
      iconButtonMisses++;
      details.push(`ICONBTN ${rel}:${txt.slice(0, match.index).split("\n").length}`);
    }
  }

  // Clickable non-interactive element
  for (const tagName of NONINTERACTIVE) {
    const re = new RegExp(`<${tagName}(\\s|>)`, "g");
    let hit;
    while ((hit = re.exec(txt)) !== null) {
      const tag = readOpeningTag(txt, hit.index);
      if (!/onClick[=\s]/.test(tag)) continue;
      const keyboardOk =
        /role[=\s]/.test(tag) ||
        /tabIndex[=\s]/.test(tag) ||
        /onKeyDown[=\s]/.test(tag) ||
        /onKeyUp[=\s]/.test(tag) ||
        /component=["'{]?button/.test(tag) ||
        /component=\{?["']?a\b/.test(tag);
      if (!keyboardOk) {
        clickableMisses++;
        details.push(`CLICKABLE<${tagName}> ${rel}:${txt.slice(0, hit.index).split("\n").length}`);
      }
    }
  }
}

for (const d of details) console.log(d);
console.log(`\nIconButton without aria-label: ${iconButtonMisses}`);
console.log(`clickable Box/div/Card without role/tabIndex/keyboard: ${clickableMisses}`);
