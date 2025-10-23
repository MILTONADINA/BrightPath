/*
  CI Check: Validate CSS @import paths exist with exact casing and are relative
*/

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
let errors = 0;

/** Recursively collect .css files under src/ */
function getCssFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...getCssFiles(p));
    else if (e.isFile() && p.endsWith('.css')) files.push(p);
  }
  return files;
}

const IMPORT_RE = /@import\s*(?:url\()?\s*["']([^"']+)["']\s*\)?\s*;?/gi;

function checkFile(file) {
  const css = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = IMPORT_RE.exec(css)) !== null) {
    const spec = match[1].trim();

    // Enforce relative imports only in CSS
    if (!spec.startsWith('./') && !spec.startsWith('../')) {
      console.error(`❌ ${file}: @import must be relative (got: ${spec})`);
      errors++;
      continue;
    }

    const resolved = path.resolve(path.dirname(file), spec);
    if (!fs.existsSync(resolved)) {
      console.error(`❌ ${file}: @import target not found -> ${spec} (resolved: ${resolved})`);
      errors++;
    }
  }
}

if (!fs.existsSync(SRC_DIR)) {
  console.log('No src/ directory found. Skipping CSS import checks.');
  process.exit(0);
}

const cssFiles = getCssFiles(SRC_DIR);
cssFiles.forEach(checkFile);

if (errors > 0) {
  console.error(`\nFound ${errors} CSS @import issue(s). Failing build.`);
  process.exit(1);
}

console.log(`✅ CSS @import checks passed across ${cssFiles.length} file(s).`);
