const fs = require('fs');
const data = require('./coverage/coverage-final.json');
const actionable = [];
for (const [p, info] of Object.entries(data)) {
  const content = fs.readFileSync(p, 'utf8').split('\n');
  const items = [];
  for (const [key, counts] of Object.entries(info.b)) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0 && info.branchMap[key]) {
        const br = info.branchMap[key];
        const line = br.loc.start.line;
        const col = br.loc.start.column;
        const lineText = (content[line - 1] || '');
        const textAtCol = lineText.substring(col).trim();

        // Skip decorator branches — they start with @, or the text at column is a decorator
        if (textAtCol.startsWith('@') || textAtCol.startsWith('private readonly') || textAtCol.startsWith('constructor')) continue;

        // Skip branches where the column points to a parameter decorator position
        // These are like: `getStats(@Req() req: Request)` at col 23 which points to `@Req()`
        if (textAtCol.match(/^@\w/)) continue;

        // Only include actual code patterns we can write tests for
        const snippet = textAtCol.substring(0, 100);
        if (snippet.includes('?.') || snippet.includes('??') || snippet.includes('||') ||
            snippet.includes('if (') || snippet.includes('if(') ||
            snippet.includes('? ') || snippet.includes('catch') ||
            snippet.includes('switch') || snippet.includes('error instanceof') ||
            snippet.includes('> 0') || snippet.includes('>= 0') ||
            snippet.includes('!') || snippet.includes('&&')) {
          items.push({ line, col, type: br.type, arm: i, text: snippet });
        }
      }
    }
  }
  if (items.length > 0) {
    const idx = p.lastIndexOf('src');
    let short = idx >= 0 ? p.substring(idx) : p;
    short = short.replace(/\\/g, '/');
    actionable.push({ count: items.length, path: short, items });
  }
}
actionable.sort((a, b) => b.count - a.count);
let total = 0;
actionable.forEach(f => {
  total += f.count;
  console.log('FILE: ' + f.count + ' ' + f.path);
  f.items.forEach(s => console.log('  L' + s.line + ':' + s.col + ' ' + s.type + ' arm=' + s.arm + ' | ' + s.text.substring(0, 100)));
});
console.log('\nTotal actionable branches:', total);
