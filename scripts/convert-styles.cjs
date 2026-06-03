/**
 * Convert static style={{}} to sx={{}} in portal .tsx files.
 * Only converts on MUI-compatible elements (Box, Card, etc. or native div/span).
 * Keeps dynamic/computed styles with a comment.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const lines = execSync(
  'grep -rn "style={{" apps/portal/src --include="*.tsx" | grep -v ".test."',
  { encoding: 'utf8' }
).trim().split('\n').filter(Boolean);

console.log(`Total inline styles found: ${lines.length}`);

let converted = 0, keptDynamic = 0, keptNonMui = 0;
const fileChanges = {};

for (const line of lines) {
  const [fileLine, ...rest] = line.split(':');
  const fileMatch = line.match(/^([^:]+):(\d+):/);
  if (!fileMatch) continue;
  const [, file, lineNumStr] = fileMatch;
  const lineNum = parseInt(lineNumStr);

  if (!fileChanges[file]) {
    fileChanges[file] = fs.readFileSync(file, 'utf8').split('\n');
  }

  const content = fileChanges[file][lineNum - 1];
  if (!content) continue;

  // Check if it contains variables/expressions (dynamic)
  const styleMatch = content.match(/style=\{\{([^}]*)\}\}/);
  if (!styleMatch) continue;

  const inner = styleMatch[1];

  // Skip if contains template literals, variables, function calls
  if (inner.includes('${') || inner.includes('`') ||
      inner.match(/:\s*[a-z][a-zA-Z]*[^'",()\s]/) ||
      inner.includes('...') || inner.includes('?') ||
      inner.match(/:\s*\w+\s*[,}]/) && !inner.match(/:\s*['"][^'"]*['"]\s*[,}]/) && !inner.match(/:\s*\d+\s*[,}]/)) {
    // Dynamic value — add comment if not already present
    if (!content.includes('/* style:')) {
      fileChanges[file][lineNum - 1] = content.replace('style={{', '{/* style: dynamic runtime value */} style={{');
      keptDynamic++;
    }
    continue;
  }

  // Check if it's on a non-MUI element (canvas, svg, img, video, iframe, input type=range)
  const prevLine = lineNum > 1 ? fileChanges[file][lineNum - 2] : '';
  if (prevLine.match(/<(canvas|svg|video|iframe|source|track)\b/i)) {
    if (!content.includes('/* style:')) {
      fileChanges[file][lineNum - 1] = content.replace('style={{', '{/* style: non-MUI element */} style={{');
      keptNonMui++;
    }
    continue;
  }

  // Convert style={{...}} to sx={{...}}
  // Simple replacement — the CSS properties are the same in sx
  // Just need to handle spacing conversions
  let converted_inner = inner
    // Spacing conversions (px to MUI units: divide by 8)
    .replace(/marginTop:\s*(\d+)/g, (_, v) => `mt: ${Number(v)/8}`)
    .replace(/marginBottom:\s*(\d+)/g, (_, v) => `mb: ${Number(v)/8}`)
    .replace(/marginLeft:\s*(\d+)/g, (_, v) => `ml: ${Number(v)/8}`)
    .replace(/marginRight:\s*(\d+)/g, (_, v) => `mr: ${Number(v)/8}`)
    .replace(/paddingTop:\s*(\d+)/g, (_, v) => `pt: ${Number(v)/8}`)
    .replace(/paddingBottom:\s*(\d+)/g, (_, v) => `pb: ${Number(v)/8}`)
    .replace(/paddingLeft:\s*(\d+)/g, (_, v) => `pl: ${Number(v)/8}`)
    .replace(/paddingRight:\s*(\d+)/g, (_, v) => `pr: ${Number(v)/8}`)
    .replace(/\bmargin:\s*(\d+)/g, (_, v) => `m: ${Number(v)/8}`)
    .replace(/\bpadding:\s*(\d+)/g, (_, v) => `p: ${Number(v)/8}`)
    .replace(/\bgap:\s*(\d+)/g, (_, v) => `gap: ${Number(v)/8}`)
    // Border radius
    .replace(/borderRadius:\s*(\d+)/g, (_, v) => `borderRadius: ${Number(v)/4}`)
    // Colors to theme tokens
    .replace(/color:\s*'#333'/g, "color: 'text.primary'")
    .replace(/color:\s*'#666'/g, "color: 'text.secondary'")
    .replace(/color:\s*'#999'/g, "color: 'text.disabled'")
    .replace(/backgroundColor:\s*'#fff'/g, "bgcolor: 'background.paper'")
    .replace(/backgroundColor:\s*'#f5f5f5'/g, "bgcolor: 'grey.100'");

  fileChanges[file][lineNum - 1] = content.replace(`style={{${inner}}}`, `sx={{${converted_inner}}}`);
  converted++;
}

// Write all changed files
for (const [file, lines] of Object.entries(fileChanges)) {
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
}

console.log(`Converted to sx: ${converted}`);
console.log(`Kept (dynamic): ${keptDynamic}`);
console.log(`Kept (non-MUI): ${keptNonMui}`);
console.log(`Files modified: ${Object.keys(fileChanges).length}`);
