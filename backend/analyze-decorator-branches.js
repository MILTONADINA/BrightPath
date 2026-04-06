const fs = require('fs');
const path = require('path');
const data = require('./coverage/coverage-final.json');

let decoratorCount = 0, realCount = 0;
const realFiles = {};

for (const [p, info] of Object.entries(data)) {
  const b = info.b, bMap = info.branchMap;
  let src;
  try {
    const normalized = p.replace(/\\/g, '/');
    src = fs.readFileSync(normalized, 'utf8').split('\n');
  } catch {
    continue;
  }

  for (const [key, counts] of Object.entries(b)) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0 && bMap[key]) {
        const line = bMap[key].loc.start.line;
        const code = src[line - 1] || '';
        const trimmed = code.trim();

        // Decorator/parameter lines
        if (trimmed.match(/^@(Body|Request|Param|Query|Req|Roles|Api|UseGuards|SkipRoles|Throttle|Public|ApiBearerAuth|Delete|Get|Post|Put|Patch|Injectable|Controller|Module)/) ||
            trimmed.match(/^(export class|constructor\(|@)/) ||
            trimmed === ')' || trimmed === ') {' || trimmed === '{') {
          decoratorCount++;
        } else {
          realCount++;
          const short = p.split('backend')[1] || p;
          if (!realFiles[short]) realFiles[short] = 0;
          realFiles[short]++;
        }
      }
    }
  }
}

console.log('Decorator/metadata/structural branches:', decoratorCount);
console.log('Real application logic branches:', realCount);
console.log('Total uncovered:', decoratorCount + realCount);
console.log('');

const sorted = Object.entries(realFiles).sort((a, b) => b[1] - a[1]);
console.log('Top 20 files with real uncov branches:');
sorted.slice(0, 20).forEach(([f, c]) => console.log('  ' + String(c).padStart(4) + ' ' + f));
