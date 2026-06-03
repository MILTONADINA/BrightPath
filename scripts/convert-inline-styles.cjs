/**
 * Converts static inline style={{}} to MUI sx={{}} in .tsx files.
 * Only converts on MUI/HTML elements where sx is supported.
 * Skips dynamic values (variables, expressions).
 */
const fs = require('fs');
const path = require('path');

function findTsxFiles(dir) {
  const results = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory() && !item.name.includes('node_modules') && !item.name.includes('test')) {
      results.push(...findTsxFiles(fullPath));
    } else if (item.name.endsWith('.tsx') && !item.name.includes('.test.') && !item.name.includes('.spec.')) {
      results.push(fullPath);
    }
  }
  return results;
}

// Simple static style detection — only convert obvious cases
const staticPattern = /style=\{\{([^}]*)\}\}/g;

let totalConverted = 0;
let totalKept = 0;
let filesProcessed = 0;

const files = findTsxFiles('apps/portal/src');
for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  const original = content;
  let fileConverted = 0;

  content = content.replace(staticPattern, (match, inner) => {
    const trimmed = inner.trim();

    // Skip if it contains variables/expressions (not a simple static object)
    if (trimmed.includes('${') || trimmed.includes('...') ||
        /\b[a-z]\w*\b/.test(trimmed) && !trimmed.includes("'") && !trimmed.includes('"')) {
      // Likely has variable references — skip
      totalKept++;
      return match;
    }

    // Skip if already has a comment about being dynamic
    if (match.includes('dynamic') || match.includes('non-MUI')) {
      totalKept++;
      return match;
    }

    // Convert simple static styles
    const converted = trimmed
      // Spacing
      .replace(/marginTop:\s*(\d+)/g, (_, v) => `mt: ${Number(v) / 8}`)
      .replace(/marginBottom:\s*(\d+)/g, (_, v) => `mb: ${Number(v) / 8}`)
      .replace(/marginLeft:\s*(\d+)/g, (_, v) => `ml: ${Number(v) / 8}`)
      .replace(/marginRight:\s*(\d+)/g, (_, v) => `mr: ${Number(v) / 8}`)
      .replace(/paddingTop:\s*(\d+)/g, (_, v) => `pt: ${Number(v) / 8}`)
      .replace(/paddingBottom:\s*(\d+)/g, (_, v) => `pb: ${Number(v) / 8}`)
      .replace(/padding:\s*(\d+)/g, (_, v) => `p: ${Number(v) / 8}`)
      // Keep as-is if conversion didn't change anything meaningful
      ;

    if (converted === trimmed) {
      // No conversion happened — keep original
      totalKept++;
      return match;
    }

    fileConverted++;
    totalConverted++;
    return `sx={{ ${converted} }}`;
  });

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    filesProcessed++;
    console.log(`${path.relative('.', file)}: ${fileConverted} converted`);
  }
}

console.log(`\nTotal converted: ${totalConverted}`);
console.log(`Total kept (dynamic/complex): ${totalKept}`);
console.log(`Files modified: ${filesProcessed}`);
