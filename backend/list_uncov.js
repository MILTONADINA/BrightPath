const data = require('./coverage/coverage-final.json');
const results = [];
for (const [filePath, info] of Object.entries(data)) {
  if (filePath.includes('.controller.') || filePath.includes('.dto.') || filePath.includes('.module.')) continue;
  const b = info.b, bMap = info.branchMap;
  let uncov = 0;
  for (const counts of Object.values(b)) {
    for (const c of counts) { if (c === 0) uncov++; }
  }
  if (uncov > 0) {
    const shortPath = filePath.replace(/.*[\\\/]src[\\\/]/, 'src/');
    results.push({ path: shortPath, count: uncov });
  }
}
results.sort((a, b) => b.count - a.count);
console.log('Total uncovered non-controller branch arms:', results.reduce((s,r) => s + r.count, 0));
for (const r of results) console.log(r.count + ' ' + r.path);
