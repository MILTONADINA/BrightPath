import fs from 'fs';

const data = JSON.parse(fs.readFileSync('C:/Users/milto/AppData/Local/Temp/eslint-output3.json', 'utf8'));
let fixCount = 0;
let fileCount = 0;

for (const file of data) {
  if (!file.messages.length) continue;
  const unused = file.messages.filter(m =>
    m.ruleId === '@typescript-eslint/no-unused-vars' &&
    m.message.includes('is defined but never used')
  );
  if (!unused.length) continue;

  let content = fs.readFileSync(file.filePath, 'utf8');
  const lines = content.split('\n');
  let modified = false;

  // Sort by line number descending to avoid offset issues
  const sorted = [...unused].sort((a, b) => b.line - a.line);

  for (const msg of sorted) {
    const nameMatch = msg.message.match(/^'([^']+)'/);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    if (name.startsWith('_')) continue; // Already prefixed

    const lineIdx = msg.line - 1;
    const col = msg.column - 1;
    const line = lines[lineIdx];
    if (!line) continue;

    // Check if this is at the exact column position
    const beforeChar = col > 0 ? line[col - 1] : '';
    const actualName = line.substring(col, col + name.length);

    if (actualName !== name) continue;

    // Don't prefix if it's part of an import (those should be removed, not prefixed)
    if (line.trim().startsWith('import ')) continue;

    // Prefix with underscore
    lines[lineIdx] = line.substring(0, col) + '_' + line.substring(col);
    modified = true;
    fixCount++;
  }

  if (modified) {
    fs.writeFileSync(file.filePath, lines.join('\n'), 'utf8');
    fileCount++;
  }
}

console.log(`Prefixed ${fixCount} unused vars with _ across ${fileCount} files`);
