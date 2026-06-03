const s = require('../coverage/coverage-summary.json');
const zeroFns = [];
const lowLines = [];
for (const [k, v] of Object.entries(s)) {
  if (k === 'total') continue;
  if (v.functions.total > 0 && v.functions.pct < 100) {
    zeroFns.push({ k, fnPct: v.functions.pct, total: v.functions.total, covered: v.functions.covered });
  }
  if (v.lines.pct < 100) lowLines.push({ k, linesPct: v.lines.pct });
}
console.log('Files with <100% function coverage:');
zeroFns
  .sort((a, b) => a.fnPct - b.fnPct)
  .slice(0, 15)
  .forEach((f) => console.log(' ', f.fnPct, f.covered + '/' + f.total, f.k.replace(/^.*?backend[\\/]src[\\/]/, '')));
console.log('\nFiles with <100% line coverage:', lowLines.length);
lowLines.slice(0, 15).forEach((l) => console.log(' ', l.linesPct, l.k.replace(/^.*?backend[\\/]src[\\/]/, '')));
