const fs = require('fs');
const data = require('./coverage/coverage-final.json');

const results = [];
for (const [filePath, info] of Object.entries(data)) {
  const b = info.b, bMap = info.branchMap;
  let uncoveredCount = 0;
  const uncoveredDetails = [];

  for (const [key, counts] of Object.entries(b)) {
    if (!bMap[key]) continue;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0) {
        uncoveredCount++;
        const loc = bMap[key].loc;
        uncoveredDetails.push({
          type: bMap[key].type,
          line: loc.start.line,
          col: loc.start.column,
        });
      }
    }
  }

  if (uncoveredCount > 0) {
    const shortPath = filePath.replace(/.*[\/\\]src[\/\\]/, 'src/');
    results.push({ path: shortPath, fullPath: filePath, count: uncoveredCount, details: uncoveredDetails });
  }
}

results.sort((a, b) => b.count - a.count);
console.log('Total uncovered branch arms:', results.reduce((s, r) => s + r.count, 0));
console.log('\nTop files:');
for (const r of results.slice(0, 30)) {
  console.log(`  ${r.count} uncovered in ${r.path}`);
}

// For top files, show line details
console.log('\n--- Details for top files ---');
for (const r of results.slice(0, 30)) {
  console.log(`\n${r.path} (${r.count} uncovered):`);
  // Group by line
  const byLine = {};
  for (const d of r.details) {
    const k = `${d.line}`;
    if (!byLine[k]) byLine[k] = [];
    byLine[k].push(d.type);
  }
  for (const [line, types] of Object.entries(byLine)) {
    // Read the actual source line
    try {
      const src = fs.readFileSync(r.fullPath.replace(/\\/g, '/'), 'utf8');
      const lines = src.split('\n');
      const code = (lines[parseInt(line) - 1] || '').trim();
      console.log(`  L${line} [${types.join(',')}]: ${code.substring(0, 120)}`);
    } catch {
      console.log(`  L${line} [${types.join(',')}]`);
    }
  }
}
