const fs = require('fs');
const data = require('./coverage/coverage-final.json');

const results = [];
for (const [filePath, info] of Object.entries(data)) {
  const b = info.b, bMap = info.branchMap;
  let uncoveredCount = 0;
  const uncoveredDetails = [];
  let fullyUncov = 0;

  for (const [key, counts] of Object.entries(b)) {
    if (!bMap[key]) continue;
    const allZero = counts.every(c => c === 0);
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0) {
        uncoveredCount++;
        const loc = bMap[key].loc;
        uncoveredDetails.push({
          type: bMap[key].type,
          line: loc.start.line,
          allZero,
        });
        if (allZero) fullyUncov++;
      }
    }
  }

  if (uncoveredCount > 0) {
    const shortPath = filePath.replace(/.*[\\\/]src[\\\/]/, 'src/').replace(/\\/g, '/');
    results.push({ path: shortPath, fullPath: filePath, count: uncoveredCount, fullyUncov, details: uncoveredDetails });
  }
}

results.sort((a, b) => b.count - a.count);
console.log('Total uncovered branch arms:', results.reduce((s, r) => s + r.count, 0));
console.log('  Of those, fully uncovered (all arms 0):', results.reduce((s, r) => s + r.fullyUncov, 0));
console.log('  Partially uncovered:', results.reduce((s, r) => s + r.count - r.fullyUncov, 0));

// Show which are decorator-only vs real code
console.log('\n--- SERVICE files with uncovered branches ---');
for (const r of results.filter(r => r.path.includes('.service.'))) {
  console.log(`  ${r.count} uncovered (${r.fullyUncov} fully) in ${r.path}`);
  // Show line details for real uncovered branches
  const byLine = {};
  for (const d of r.details) {
    const k = `${d.line}`;
    if (!byLine[k]) byLine[k] = { types: [], allZero: d.allZero };
    byLine[k].types.push(d.type);
  }
  try {
    const src = fs.readFileSync(r.fullPath, 'utf8');
    const lines = src.split('\n');
    for (const [line, info] of Object.entries(byLine)) {
      const code = (lines[parseInt(line) - 1] || '').trim();
      const marker = info.allZero ? 'FULL' : 'PART';
      console.log(`    L${line} [${marker}] [${info.types.join(',')}]: ${code.substring(0, 120)}`);
    }
  } catch {}
}

console.log('\n--- CONTROLLER files with uncovered branches ---');
for (const r of results.filter(r => r.path.includes('.controller.'))) {
  console.log(`  ${r.count} uncovered (${r.fullyUncov} fully) in ${r.path}`);
}

console.log('\n--- OTHER files with uncovered branches ---');
for (const r of results.filter(r => !r.path.includes('.service.') && !r.path.includes('.controller.'))) {
  console.log(`  ${r.count} uncovered (${r.fullyUncov} fully) in ${r.path}`);
}
