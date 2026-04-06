const fs = require('fs');
const data = require('./coverage/coverage-final.json');
const DECO = /^\s*@|^\s*\)|^\s*\) \{|^\s*\)\{|^\s*constructor\(|private readonly|private |@Body|@Param|@Query|@Req|@Request|@Headers/;
const byFile = {};
let total = 0;
for (const [p, info] of Object.entries(data)) {
  const b = info.b, bMap = info.branchMap;
  let src;
  try { src = fs.readFileSync(p.split('\\').join('/'), 'utf8').split('\n'); } catch { continue; }
  for (const [key, counts] of Object.entries(b)) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] !== 0 || !bMap[key]) continue;
      const ln = bMap[key].loc.start.line;
      const code = (src[ln - 1] || '').trim();
      if (!DECO.test(code) && code !== '{' && code !== '}') {
        const short = p.split('backend')[1] || p;
        if (!byFile[short]) byFile[short] = [];
        byFile[short].push({ ln, arm: i, code: code.substring(0, 80) });
        total++;
      }
    }
  }
}
const sorted = Object.entries(byFile).sort((a, b) => b[1].length - a[1].length);
console.log('Total real uncov branches: ' + total);
console.log('Across ' + sorted.length + ' files\n');
sorted.slice(0, 10).forEach(([f, items]) => {
  console.log(f + ' (' + items.length + '):');
  items.slice(0, 2).forEach(it => console.log('  L' + it.ln + ' arm=' + it.arm + ': ' + it.code));
});
