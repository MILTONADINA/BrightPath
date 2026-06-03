const fs = require('fs');
const data = require('./coverage/coverage-final.json');
const results = [];
for (const [filePath, info] of Object.entries(data)) {
  if (filePath.includes('.controller.') || filePath.includes('.dto.') || filePath.includes('.module.')) continue;
  const b = info.b, bMap = info.branchMap;
  let src;
  try { src = fs.readFileSync(filePath, 'utf8'); } catch { continue; }
  const lines = src.split('\n');
  let realUncov = 0;
  let diUncov = 0;
  const details = [];

  for (const [key, counts] of Object.entries(b)) {
    if (!bMap[key]) continue;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0) {
        const line = bMap[key].loc.start.line;
        const code = (lines[line - 1] || '').trim();
        const isDI = code.startsWith('constructor(') || code.includes('private readonly') ||
                     code.includes('private prisma') || code.startsWith('@Inject') ||
                     code.startsWith('@InjectQueue') || code === ') {}' || code === ') {' ||
                     code === ')' || (code.startsWith('private ') && code.includes(':') && !code.includes('=') && !code.includes('if') && !code.includes('const'));
        if (isDI) {
          diUncov++;
        } else {
          realUncov++;
          details.push({ line, type: bMap[key].type, code: code.substring(0, 120) });
        }
      }
    }
  }

  if (realUncov > 0) {
    const shortPath = filePath.replace(/.*[\\\/]src[\\\/]/, 'src/');
    results.push({ path: shortPath, count: realUncov, diUncov, details });
  }
}

results.sort((a, b) => b.count - a.count);
const totalReal = results.reduce((s,r) => s + r.count, 0);
const totalDI = results.reduce((s,r) => s + r.diUncov, 0);
console.log('Real uncovered:', totalReal, '| DI metadata:', totalDI);
for (const r of results) {
  console.log('\n' + r.count + ' real (' + r.diUncov + ' DI) ' + r.path + ':');
  for (const d of r.details) {
    console.log('  L' + d.line + ' [' + d.type + ']: ' + d.code);
  }
}
