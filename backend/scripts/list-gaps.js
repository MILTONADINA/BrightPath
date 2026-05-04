const cf = require('../coverage/coverage-final.json');

const gaps = [];
for (const [k, m] of Object.entries(cf)) {
  if (/\.spec\.ts$/.test(k) || /\.test\.ts$/.test(k) || /\.d\.ts$/.test(k)) continue;
  const sT = Object.keys(m.s || {}).length;
  const sC = Object.values(m.s || {}).filter((v) => v > 0).length;
  const fT = Object.keys(m.f || {}).length;
  const fC = Object.values(m.f || {}).filter((v) => v > 0).length;
  const bT = Object.values(m.b || {}).reduce((s, a) => s + a.length, 0);
  const bC = Object.values(m.b || {}).reduce(
    (s, a) => s + a.filter((v) => v > 0).length,
    0,
  );
  const lines = new Set();
  const linesCovered = new Set();
  for (const [stmtId, s] of Object.entries(m.statementMap || {})) {
    const ln = s.start && s.start.line;
    if (ln) {
      lines.add(ln);
      if ((m.s[stmtId] || 0) > 0) linesCovered.add(ln);
    }
  }
  const lT = lines.size,
    lC = linesCovered.size;
  const stmtPct = sT ? (sC / sT) * 100 : 100;
  const linePct = lT ? (lC / lT) * 100 : 100;
  const fnPct = fT ? (fC / fT) * 100 : 100;
  const brPct = bT ? (bC / bT) * 100 : 100;
  if (stmtPct < 100 || linePct < 100 || fnPct < 100 || brPct < 90) {
    const rel = k
      .replace(/^.*[\\/]src[\\/]/, '')
      .split('\\')
      .join('/');
    gaps.push({
      rel,
      stmtPct,
      linePct,
      fnPct,
      brPct,
      sMissing: sT - sC,
      fMissing: fT - fC,
      bMissing: bT - bC,
    });
  }
}
gaps.sort(
  (a, b) =>
    a.linePct - b.linePct ||
    a.stmtPct - b.stmtPct ||
    a.brPct - b.brPct,
);
console.log(
  'Files with any gap (line<100, stmt<100, fn<100, OR branch<90):',
  gaps.length,
);
console.log();
gaps.forEach((g) => {
  console.log(
    g.linePct.toFixed(0).padStart(3) +
      '%L ' +
      g.stmtPct.toFixed(0).padStart(3) +
      '%S ' +
      g.fnPct.toFixed(0).padStart(3) +
      '%F ' +
      g.brPct.toFixed(0).padStart(3) +
      '%B  s-' +
      String(g.sMissing).padStart(3) +
      ' f-' +
      String(g.fMissing).padStart(3) +
      ' b-' +
      String(g.bMissing).padStart(3) +
      '  ' +
      g.rel,
  );
});
