import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { scanPortalCsv, unsafeCsvJoins, unsafeCsvPayload } from './check-portal-csv-encoding.mjs';

const sharedImport = "import { encodeCsvCell } from '@/lib/csv/serializeCsv';";
const producerImport = "import { buildCsv } from '@/lib/csv/serializeCsv';";
for (const [name, body] of [
  ['dynamic-parameter-MIME', 'function save(mime) { new Blob([render(rows)], { type: mime }); }'],
  [
    'reassigned-MIME',
    "let mime = 'text/plain'; mime = input; new Blob([render(rows)], { type: mime });",
  ],
  [
    'mutated-const-options',
    "const options = { type: 'text/plain' }; options.type = input; new Blob([render(rows)], options);",
  ],
  [
    'imported-prebuilt-Blob',
    "import { bytes } from './prebuilt'; const a = document.createElement('a'); a.href = URL.createObjectURL(bytes); a.download = 'export.csv';",
  ],
  [
    'constant-filename',
    "const filename = 'export.csv'; const a = document.createElement('a'); a.download = filename;",
  ],
  [
    'aliased-clipboard',
    'const { clipboard: board } = navigator; function exportCsv() { board.writeText(render(rows)); }',
  ],
  ['split-data-URL', "const url = 'data:' + 'text/csv,' + encodeURIComponent(render(rows));"],
  ['constructor-alias', 'const Make = Blob; new Make([render(rows)]);'],
  ['bracket-constructor', "new globalThis['Blob']([render(rows)]);"],
  ['bracket-object-URL', "URL['createObjectURL'](bytes);"],
  ['bracket-clipboard', "navigator['clipboard']['writeText'](render(rows));"],
  ['bracket-download', "anchor['download'] = filename;"],
  ['destructured-object-URL', 'const { createObjectURL: make } = URL; make(bytes);'],
  ['computed-global-access', 'const Make = globalThis[key]; new Make([render(rows)]);'],
  ['template-data-URL', 'const url = `data:${mime},${payload}`;'],
  ['JSX-download', 'const link = <a download={filename} href={url} />;'],
  ['ambient-root-alias', 'const root = globalThis; const Make = root[key]; new Make([text]);'],
  ['nested-bracket-object-URL', "window['URL']['create' + 'ObjectURL'](bytes);"],
  ['computed-download', 'anchor[key] = filename;'],
  [
    'aliased-setAttribute',
    "const set = anchor.setAttribute.bind(anchor); set('download', filename);",
  ],
  ['bracket-setAttribute', "anchor['setAttribute']('download', filename);"],
  ['Object.assign download', "Object.assign(anchor, { href: url, download: 'export.csv' });"],
  ['Object.assign quoted download', "Object.assign(anchor, { 'download': filename });"],
  ['Object.assign shorthand download', 'Object.assign(anchor, { download });'],
]) {
  test(`module boundary refuses verifier escape ${name}`, () => {
    assert.ok(unsafeCsvJoins(body, 'fixture.tsx').length > 0, name);
  });
}
for (const [name, body] of [
  ['Blob concatenation', "new Blob([buildCsv(rows) + extra], { type: 'text/csv' });"],
  ['File helper', "new File([render(rows)], 'export.csv', { type: 'text/csv' });"],
  ['constant MIME', "const mime = 'text/csv'; new Blob([render(rows)], { type: mime });"],
  ['constant options', "const options = { type: 'text/csv' }; new Blob([render(rows)], options);"],
  [
    'download helper',
    "function downloadText(text) { anchor.download = filename; } downloadText(render(rows), 'export.csv');",
  ],
  ['data URL helper', "const url = 'data:text/csv,' + encodeURIComponent(render(rows));"],
  ['literal data URL', "const url = 'data:text/csv,unsafe,second';"],
  ['clipboard', 'function exportCsv() { navigator.clipboard.writeText(render(rows)); }'],
  ['mutable local', "let bytes = buildCsv(rows); new Blob([bytes], { type: 'text/csv' });"],
  [
    'outer const',
    "const bytes = buildCsv(rows); function save() { new Blob([bytes], { type: 'text/csv' }); }",
  ],
  [
    'shadow producer',
    "function save(buildCsv) { new Blob([buildCsv(rows)], { type: 'text/csv' }); }",
  ],
  [
    'alias const',
    "const bytes = buildCsv(rows); const copy = bytes; new Blob([copy], { type: 'text/csv' });",
  ],
  ['ternary producer', "new Blob([ok ? buildCsv(rows) : buildCsv(other)], { type: 'text/csv' });"],
]) {
  test(`structural sink refuses ${name}`, () =>
    assert.ok(unsafeCsvJoins(`${producerImport}\n${body}`).length > 0));
}
for (const [name, body] of [
  ['direct producer', "new Blob([buildCsv(rows)], { type: 'text/csv' });"],
  [
    'local const',
    "function save() { const bytes = buildCsv(rows); new Blob([bytes], { type: 'text/csv' }); }",
  ],
  ['download', "downloadText(buildCsv(rows), 'export.csv');"],
  ['File', "new File([buildCsv(rows)], 'export.csv', { type: 'text/csv' });"],
  ['data URL', "const url = 'data:text/csv,' + encodeURIComponent(buildCsv(rows));"],
  ['clipboard', 'function exportCsv() { navigator.clipboard.writeText(buildCsv(rows)); }'],
]) {
  test(`module boundary ${name === 'download' ? 'admits delegated' : 'refuses native'} ${name}`, () => {
    if (name === 'download') assert.deepEqual(unsafeCsvJoins(`${producerImport}\n${body}`), []);
    else assert.ok(unsafeCsvJoins(`${producerImport}\n${body}`).length > 0);
  });
}
for (const [name, body, safe] of [
  ['direct producer', 'new Blob([buildCsv(rows)])', true],
  [
    'same-function preceding const',
    'function save() { const bytes = buildCsv(rows); new Blob([bytes]); }',
    true,
  ],
  ['mutable local', 'let bytes = buildCsv(rows); new Blob([bytes]);', false],
  ['outer const', 'const bytes = buildCsv(rows); function save() { new Blob([bytes]); }', false],
  ['alias const', 'const bytes = buildCsv(rows); const copy = bytes; new Blob([copy]);', false],
  ['following const', 'new Blob([bytes]); const bytes = buildCsv(rows);', false],
  ['shadowed producer', 'function save(buildCsv) { new Blob([buildCsv(rows)]); }', false],
  ['helper return', 'new Blob([render(rows)]);', false],
  ['ternary return', 'new Blob([ok ? buildCsv(rows) : buildCsv(other)]);', false],
])
  test(`CSV owner payload ${name}`, () => {
    assert.equal(unsafeCsvPayload(`${producerImport}\n${body}`).length === 0, safe);
  });
for (const [name, expression] of [
  ['helper return', "render(['injected,second'])"],
  ['wrapper return', "wrap(['injected,second'])"],
  ['ternary return', "true ? render(['injected,second']) : ''"],
]) {
  test(`rejects hostile sink ${name}`, () => {
    const text = `function render(fields) { return fields.join(','); }
      function wrap(fields) { return render(fields); }
      const bytes = ${expression};
      const blob = new Blob([bytes], { type: 'text/csv' });`;
    const bytes = new Function(`${text}; return bytes;`)();
    assert.equal(bytes, 'injected,second');
    assert.equal(bytes.split(',').length, 2, 'one input cell became two columns');
    assert.ok(unsafeCsvJoins(text).length > 0);
  });
}
for (const [name, body] of [
  [
    'parameter shadow',
    `function toCsv(fields, encodeCsvCell) {
      return fields.map(encodeCsvCell).join(',');
    }
    const csv = toCsv(['injected,second'], value => value);`,
  ],
  [
    'function declaration shadow',
    `function toCsv(fields) {
      function encodeCsvCell(value) { return value; }
      return fields.map(encodeCsvCell).join(',');
    }
    const csv = toCsv(['injected,second']);`,
  ],
  [
    'local const shadow',
    `function toCsv(fields) {
      const encodeCsvCell = value => value;
      return fields.map(encodeCsvCell).join(',');
    }
    const csv = toCsv(['injected,second']);`,
  ],
  [
    'nested per-cell parameter shadow',
    `function toCsv(fields, encodeCsvCell) {
      return (() => fields.map(value => encodeCsvCell(value)).join(','))();
    }
    const csv = toCsv(['injected,second'], value => value);`,
  ],
  [
    'nested per-cell function shadow',
    `function toCsv(fields) {
      function encodeCsvCell(value) { return value; }
      return (() => fields.map(function(value) { return encodeCsvCell(value); }).join(','))();
    }
    const csv = toCsv(['injected,second']);`,
  ],
  [
    'class member',
    `class Exporter {
      encodeCsvCell(value) { return value; }
      toCsv(fields) { return fields.map(value => this.encodeCsvCell(value)).join(','); }
    }
    const csv = new Exporter().toCsv(['injected,second']);`,
  ],
]) {
  test(`rejects hostile ${name}`, () => {
    const bytes = new Function(`${body}; return csv;`)();
    assert.equal(bytes, 'injected,second');
    assert.equal(bytes.split(',').length, 2, 'one input cell became two columns');
    assert.ok(unsafeCsvJoins(`${sharedImport}\n${body}`).length > 0);
  });
}
for (const [name, text] of [
  ['raw fixed rows', 'const csv = data.map(row => row.join(",")).join("\\n");'],
  ['raw headers', 'const csv = [headers.join(","), ...rows].join("\\n");'],
  ['template props', 'const csvContent = templateFields.join(",") + "\\n";'],
  [
    'neutralization alone',
    'const csv = rows.map(row => row.map(neutralizeSpreadsheetValue).join(",")).join("\\n");',
  ],
  [
    'local encoder',
    'function csvCell(v) { return v; } const csv = rows.map(row => row.map(csvCell).join(",")).join("\\n");',
  ],
  [
    'renamed Blob input',
    'const a = fields.join(","); const b = a; const blob = new Blob([b], {type: "text/csv"});',
  ],
  ['returned rows', 'function toCsv(fields) { return fields.join(","); }'],
  ['element access', "const csv = data.map(row => row['join'](',')).join('\\n');"],
  ['unresolved mapper', 'const csv = fields.map(encodeCsvCell).join(",");'],
]) {
  test(`rejects ${name}`, () => assert.ok(unsafeCsvJoins(text).length > 0));
}
for (const [name, text] of [
  [
    'shared callback',
    `${sharedImport} const csv = rows.map(row => row.map(encodeCsvCell).join(',')).join('\\n');`,
  ],
  [
    'shared per-cell mapping',
    `${sharedImport} const csv = columns.map(c => encodeCsvCell(row[c])).join(',');`,
  ],
  [
    'aliased legitimate import',
    `import { encodeCsvCell as cell } from '@/lib/csv/serializeCsv';
    const csv = fields.map(cell).join(',');`,
  ],
  [
    'aliased per-cell mapping in nested scope',
    `import { encodeCsvCell as cell } from '@/lib/csv/serializeCsv';
    function toCsv(fields) { return (() => fields.map(value => cell(value)).join(','))(); }`,
  ],
  [
    'shared binding outside unrelated shadow scope',
    `${sharedImport}
    function unrelated() { const encodeCsvCell = value => value; return encodeCsvCell; }
    const csv = fields.map(encodeCsvCell).join(',');`,
  ],
  ['query key', 'const queryKey = ["ids", ids.join(",")];'],
  ['Excel validation list', 'const programNames = programs.map(p => p.name).join(",");'],
  ['comment', '// const csv = row.join(",");'],
]) {
  test(`accepts ${name}`, () => assert.deepEqual(unsafeCsvJoins(text), []));
}
test('rejects a same-named import from another file', () => {
  const text = `import { encodeCsvCell } from './foreign';
    const csv = fields.map(encodeCsvCell).join(',');`;
  assert.ok(
    unsafeCsvJoins(text, 'fixture.ts', {
      'foreign.ts': 'export function encodeCsvCell(value) { return value; }',
    }).length > 0
  );
});
test('accepts aliases through re-exports of the approved binding', () => {
  const text = `import { cell as encode } from './barrel';
    const csv = fields.map(encode).join(',');`;
  assert.deepEqual(
    unsafeCsvJoins(text, 'fixture.ts', {
      'barrel.ts': "export { encodeCsvCell as cell } from './forward';",
      'forward.ts': "export * from '@/lib/csv/serializeCsv';",
    }),
    []
  );
});
test('rejects a same-named foreign binding through re-exports', () => {
  const text = `import { encodeCsvCell } from './barrel';
    const csv = fields.map(encodeCsvCell).join(',');`;
  assert.ok(
    unsafeCsvJoins(text, 'fixture.ts', {
      'barrel.ts': "export { encodeCsvCell } from './foreign';",
      'foreign.ts': 'export function encodeCsvCell(value) { return value; }',
    }).length > 0
  );
});
test('portal source has no CSV row join outside shared encoding', () => {
  const result = scanPortalCsv();
  assert.ok(result.files > 0);
  assert.deepEqual(result.findings, []);
});
test('the canonical encoder is not an exemption from the sole sink owner', () => {
  const file = path.resolve('apps/portal/src/lib/csv/serializeCsv.ts');
  const text = fs.readFileSync(file, 'utf8') + '\nnew Blob(["unencoded"]);\n';
  const result = scanPortalCsv(new Map([[file, text]]));
  assert.ok(result.findings.some((finding) => finding.file.endsWith('/lib/csv/serializeCsv.ts')));
});
test('Object.assign anchor download is refused inside a migrated directory', () => {
  const file = path.resolve('apps/portal/src/pages/platform/DatabaseBrowser.tsx');
  const text =
    fs.readFileSync(file, 'utf8') +
    "\nObject.assign(document.createElement('a'), { href: url, download: 'export.csv' }).click();\n";
  const result = scanPortalCsv(new Map([[file, text]]));
  assert.ok(
    result.findings.some(
      (finding) =>
        finding.file.endsWith('/platform/DatabaseBrowser.tsx') &&
        finding.expression === "download: 'export.csv'"
    )
  );
});
test('Object.assign can deliver unencoded cells without any other native capability spelling', () => {
  const body = `Object.assign(anchor, { href: url, download: 'export.csv' }).click();`;
  const downloads = [];
  const anchor = {
    click() {
      downloads.push({ href: this.href, filename: this.download });
    },
  };
  new Function('anchor', 'url', body)(anchor, 'unencoded,second');
  assert.deepEqual(downloads, [{ href: 'unencoded,second', filename: 'export.csv' }]);
  assert.ok(unsafeCsvJoins(body, 'fixture.tsx').length > 0);
});
