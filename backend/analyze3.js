const fs = require('fs');
const data = require('./coverage/coverage-final.json');

// For each service file, show the exact uncovered branch arms and the code
const results = [];
for (const [filePath, info] of Object.entries(data)) {
  if (!filePath.includes('.service.')) continue;
  const b = info.b, bMap = info.branchMap;
  const details = [];

  for (const [key, counts] of Object.entries(b)) {
    if (!bMap[key]) continue;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0) {
        const bm = bMap[key];
        // Skip constructor/DI lines
        const src = fs.readFileSync(filePath, 'utf8');
        const lines = src.split('\n');
        const code = (lines[bm.loc.start.line - 1] || '').trim();
        if (code.startsWith('constructor(') || code.includes('private readonly') ||
            code.includes('private prisma') || code.startsWith('@')) continue;
        details.push({
          line: bm.loc.start.line,
          type: bm.type,
          armIndex: i,
          totalArms: counts.length,
          code: code.substring(0, 150),
        });
      }
    }
  }

  if (details.length > 0) {
    const shortPath = filePath.replace(/.*[\\\/]src[\\\/]/, 'src/').replace(/\\/g, '/');
    results.push({ path: shortPath, count: details.length, details });
  }
}

results.sort((a, b) => b.count - a.count);
console.log('Service files with REAL uncovered branches (excluding constructor DI):');
console.log('Total:', results.reduce((s, r) => s + r.count, 0));
for (const r of results) {
  console.log(`\n${r.path} (${r.count}):`);
  for (const d of r.details) {
    console.log(`  L${d.line} [${d.type}] arm ${d.armIndex}/${d.totalArms}: ${d.code}`);
  }
}
