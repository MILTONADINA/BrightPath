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
        const lineText = (content[line - 1] || '').trim();
        if (lineText.includes('req.user') || lineText.includes('req.tenantId') ||
            lineText.includes('if (') || lineText.includes('if(') ||
            lineText.includes('catch') || lineText.includes('switch') ||
            (lineText.includes('??') && !lineText.includes('@')) ||
            (lineText.includes('||') && !lineText.includes('@')) ||
            lineText.includes('? ') || lineText.includes('error instanceof')) {
          items.push({ line, type: br.type, arm: i, text: lineText.substring(0, 120) });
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
actionable.slice(0, 60).forEach(f => {
  console.log('FILE: ' + f.count + ' ' + f.path);
  f.items.forEach(s => console.log('  L' + s.line + ' ' + s.type + ' arm=' + s.arm + ' | ' + s.text));
});
