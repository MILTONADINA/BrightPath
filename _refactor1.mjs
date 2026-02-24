import fs from \ fs\;
const fp = \src/pages/teacher/GradeEntryDetail.tsx\;
let c = fs.readFileSync(fp, \utf8\);
console.log(\Original supabase count:\, (c.match(/supabase/gi) || []).length);
console.log(\File length:\, c.length);

