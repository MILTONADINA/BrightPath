const fs = require('fs');
const data = require('./coverage/coverage-final.json');

let decorator = 0, methodSig = 0, realLogic = 0;
const realByFile = {};

for (const [p, info] of Object.entries(data)) {
  const b = info.b, bMap = info.branchMap;
  let src;
  try { src = fs.readFileSync(p.replace(/\\/g, '/'), 'utf8').split('\n'); } catch { continue; }

  for (const [key, counts] of Object.entries(b)) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] !== 0) continue;
      if (!bMap[key]) continue;

      const line = bMap[key].loc.start.line;
      const code = (src[line - 1] || '').trim();

      // Check if this is a decorator line
      if (code.startsWith('@') || code === ')' || code === ') {' || code === '{' || code === '}') {
        decorator++;
      }
      // Method signature line (param declarations)
      else if (code.match(/^(async\s+)?\w+\s*\(/) && code.includes('@')) {
        methodSig++;
      }
      // Constructor params
      else if (code.includes('private readonly') || code.includes('private readonly')) {
        methodSig++;
      }
      else {
        realLogic++;
        const short = p.split('backend')[1] || p;
        realByFile[short] = (realByFile[short] || 0) + 1;
      }
    }
  }
}

console.log('=== UNCOVERED BRANCH BREAKDOWN ===');
console.log('Decorator lines (@...):', decorator);
console.log('Method signatures:', methodSig);
console.log('Real application logic:', realLogic);
console.log('Total:', decorator + methodSig + realLogic);
console.log('');
console.log('If we exclude decorator/method-sig branches:');
console.log('Coverable: ' + (9304 + realLogic) + ' / ' + (9304 + realLogic + decorator + methodSig));
console.log('Real ceiling: ' + ((9304 + realLogic) / (11483) * 100).toFixed(1) + '% if all real branches covered');
console.log('');
console.log('Top files with real uncov branches:');
Object.entries(realByFile).sort((a,b) => b[1] - a[1]).slice(0, 15).forEach(([f,c]) => console.log('  ' + String(c).padStart(4) + ' ' + f));
