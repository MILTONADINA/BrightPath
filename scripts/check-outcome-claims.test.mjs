import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { require as tsxRequire } from 'tsx/cjs/api';
import './check-outcome-claims-regressions.test.mjs';
import {
  ABSENCE_SENTENCE,
  REPO_ROOT,
  SCOPE_PATH,
  checkProfileAbsence,
  copySegments,
  scanCorpus,
  selftest,
} from './check-outcome-claims.mjs';

const { findUnsupportedClaims, findUnsupportedOutcomeClaims } = tsxRequire(
  '../apps/marketing/src/lib/public-claims.ts',
  import.meta.url
);

test('FR-011 rejects school-attributed positive-result claims in both vocabularies', () => {
  for (const text of [
    'Schools report positive results with BrightPath.',
    'A school reports positive outcomes with BrightPath.',
    'Teachers have reported positive results with BrightPath.',
    'Institutions are reporting positive outcomes with BrightPath.',
  ]) {
    for (const detect of [findUnsupportedClaims, findUnsupportedOutcomeClaims]) {
      assert.ok(
        detect(text).some(({ claimClass }) => claimClass === 'outcome'),
        text
      );
    }
  }
  assert.deepEqual(
    findUnsupportedOutcomeClaims('Schools report attendance records with BrightPath.'),
    []
  );
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'bp-outcome-claims-'));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  return { root, put };
}

const sourceCorpus = {
  id: 'copy',
  kind: 'source-tree',
  path: 'apps/marketing/src/app',
  min_files: 1,
};

const quotedTagHtml = [
  'BrightPath ra<span title="1 > 0">ises</span> academic attainment.',
  "BrightPath ra<span title='1 > 0'>ises</span> academic attainment.",
  'BrightPath ra<span title="1 > \'0\'">ises</span> academic attainment.',
  'BrightPath ra<span title=\'1 > "0"\'>ises</span> academic attainment.',
  'BrightPath ra<span title="1 < 2 > 0"><b data-note=\'2 > 1\'>is&#101;s</b></span> academic attainment.',
  '<p title="1 > 0">BrightPath raises</p><p title=\'2 > 1\'>academic attainment.</p>',
];
const quotedTagMdx = [
  'BrightPath ra<span title={"1 > 0"}>{"ises"}</span> academic attainment.',
  "BrightPath ra<span title={'1 > 0'}>{'ises'}</span> academic attainment.",
  'BrightPath ra<span title="1 > 0">{`ises`}</span> academic attainment.',
  'BrightPath ra**<span\n title="1 > 0"\n>ises</span>** academic attainment.',
];

test('FR-011 seeded prohibited claims fail in executable source, JSON, HTML and prose scans', () => {
  for (const [path, source, kind] of [
    [
      'apps/marketing/src/app/page.tsx',
      'export default () => <p>BrightPath improves outcomes.</p>;',
      'source-tree',
    ],
    [
      'apps/marketing/src/app/copy.ts',
      'export const text = "Save five hours every week.";',
      'source-tree',
    ],
    [
      'apps/marketing/src/app/copy.json',
      '{"label":"Trusted by hundreds of schools."}',
      'json-tree',
    ],
    ['apps/marketing/src/app/count.json', '{"label":"500+ schools."}', 'json-tree'],
    [
      'apps/marketing/src/app/copy.html',
      '<meta content="Proven efficacy"><p>Save 3 hours.</p>',
      'text-tree',
    ],
    ['apps/marketing/src/app/copy.md', 'A time-saving platform.', 'text-tree'],
  ]) {
    const f = fixture();
    f.put(path, source);
    const result = scanCorpus(f.root, [{ ...sourceCorpus, kind }]);
    assert.ok(result.findings.length > 0, path);
    assert.equal(result.counts.copy, 1);
  }
});

test('FR-011 scanning keeps accessible attributes, split JSX and static concatenations', () => {
  for (const source of [
    'export default () => <p aria-label="Save five hours">Attendance</p>;',
    'export default () => <p>BrightPath <b>improves</b> outcomes.</p>;',
    'export const text = "Save " + "five hours";',
    'export const text = `Save ${count} hours`;',
    'export default () => <p>Save &#53; hours</p>;',
  ]) {
    const f = fixture();
    f.put('apps/marketing/src/app/page.tsx', source);
    assert.ok(scanCorpus(f.root, [sourceCorpus]).findings.length > 0, source);
  }
  assert.ok(
    copySegments('copy.ts', '// Save five hours\nexport const label = "Save attendance";').length >
      0
  );
});

for (const [path, sources] of [
  [
    'copy.tsx',
    [
      'export const label = <p>BrightPath im<b>proves</b> outcomes.</p>;',
      'export const label = <p>BrightPath im<><b>pro</b>ves</> outcomes.</p>;',
      'export const label = <p>BrightPath im<b>{"proves"}</b> outcomes.</p>;',
      'export const label = <><p>BrightPath improves</p><p>outcomes.</p></>;',
      'export const label = `BrightPath im${"proves"} outcomes.`;',
    ],
  ],
  [
    'copy.html',
    [
      '<p>BrightPath im<strong>proves</strong> outcomes.</p>',
      '<p>BrightPath im<span><strong>pro</strong>ves</span> outcomes.</p>',
      '<p>BrightPath im<strong>prov&#101;s</strong> outcomes.</p>',
      '<p>BrightPath improves</p><p>outcomes.</p>',
    ],
  ],
]) {
  test(`FR-011 preserves inline word boundaries in ${path}`, () => {
    const f = fixture();
    for (const source of sources) {
      f.put(path, source);
      assert.ok(
        scanCorpus(f.root, [{ id: 'inline', kind: 'file', path, min_files: 1 }]).findings.some(
          (finding) => finding.includes('outcome: improves outcomes')
        ),
        source
      );
    }
  });
}

for (const path of [
  'apps/portal/public/legal/privacy-policy.md',
  'apps/portal/public/legal/terms-of-service.md',
  'docs/play-store/RELEASE_NOTES.md',
]) {
  test(`FR-011 declared scope scans ${path} and rejects seeded claims`, () => {
    const scope = JSON.parse(readFileSync(join(REPO_ROOT, SCOPE_PATH), 'utf8'));
    const corpus = scope.corpora.find((corpus) => corpus.kind === 'file' && corpus.path === path);
    assert.ok(corpus, `missing declared copy location: ${path}`);
    assert.equal(corpus.min_files, 1);
    const f = fixture();
    assert.throws(() => scanCorpus(f.root, [corpus]), /ENOENT/);
    f.put(path, '');
    assert.throws(() => scanCorpus(f.root, [corpus]), /empty copy file/);
    f.put(path, 'No outcome has been measured or claimed.');
    assert.deepEqual(scanCorpus(f.root, [corpus]).findings, []);
    f.put(path, 'BrightPath improves outcomes.');
    assert.ok(scanCorpus(f.root, [corpus]).findings.length > 0, path);
  });
  for (const [format, sources] of [
    [
      'JSX',
      [
        '<p>BrightPath ra<strong>{"ises"}</strong> academic attainment.</p>',
        "<p>BrightPath ra<span>{'ises'}</span> academic attainment.</p>",
        '<>BrightPath ra<span>{`ises`}</span> academic attainment.</>',
      ],
    ],
    [
      'HTML',
      [
        '<p>BrightPath ra<strong>ises</strong> academic attainment.</p>',
        '<p>BrightPath ra<span><b>is</b>es</span> academic attainment.</p>',
        '<p>BrightPath ra<strong>is&#101;s</strong> academic attainment.</p>',
        '<p>BrightPath raises</p><p>academic attainment.</p>',
      ],
    ],
    [
      'Markdown',
      [
        'BrightPath ra**ises** academic attainment.',
        'BrightPath ra*ises* academic attainment.',
        'BrightPath **raises academic** attainment.',
        'BrightPath __raises academic__ attainment.',
        'BrightPath _raises academic_ attainment.',
        'BrightPath ra***ises*** academic attainment.',
        'BrightPath ra~~ises~~ academic attainment.',
        'BrightPath ra`ises` academic attainment.',
        'BrightPath ra[ises](https://example.invalid) academic attainment.',
        'BrightPath ra[ises][claim] academic attainment.\n\n[claim]: https://example.invalid',
        'BrightPath ra**<span>ises</span>** academic attainment.',
      ],
    ],
    ['quoted-tag HTML', quotedTagHtml],
    ['quoted-tag MDX', quotedTagMdx],
  ]) {
    test(`FR-011 ${path} rejects split ${format} outcome copy`, () => {
      const scope = JSON.parse(readFileSync(join(REPO_ROOT, SCOPE_PATH), 'utf8'));
      const corpus = scope.corpora.find((corpus) => corpus.kind === 'file' && corpus.path === path);
      assert.ok(corpus, `missing declared copy location: ${path}`);
      const f = fixture();
      for (const source of sources) {
        f.put(path, source);
        assert.ok(
          scanCorpus(f.root, [corpus]).findings.some((finding) =>
            finding.includes(`${path}:1: outcome: raises academic attainment`)
          ),
          `${path}: ${source}`
        );
      }
    });
  }
  test(`FR-011 ${path} retains plain text and accessible HTML attributes`, () => {
    for (const source of [
      'Schools report positive results with BrightPath.',
      '<span aria-label="BrightPath raises academic attainment.">Attendance records</span>',
      "<img alt='BrightPath raises academic attainment.' src='attendance.png'>",
      '<span title="BrightPath raises academic attainment.">Attendance records</span>',
      '<span aria-label="BrightPath raises academic attainm&#101;nt.">Attendance records</span>',
    ]) {
      const f = fixture();
      f.put(path, source);
      assert.ok(
        scanCorpus(f.root, [{ id: 'attributes', kind: 'file', path, min_files: 1 }]).findings
          .length > 0,
        `${path}: ${source}`
      );
    }
  });
}

for (const path of ['copy.html', 'copy.md', 'copy.mdx']) {
  test(`FR-011 quoted-tag normalization rejects visible outcome copy in ${path}`, () => {
    const f = fixture();
    const corpus = [{ id: 'quoted-tags', kind: 'text-tree', path: '.', min_files: 1 }];
    const sources = path.endsWith('.html') ? quotedTagHtml : [...quotedTagHtml, ...quotedTagMdx];
    for (const source of sources) {
      f.put(path, source);
      assert.ok(
        scanCorpus(f.root, corpus).findings.some((finding) =>
          finding.includes(`${path}:1: outcome: raises academic attainment`)
        ),
        `${path}: ${source}`
      );
    }
  });
  test(`FR-011 quoted-tag normalization preserves honest copy and attributes in ${path}`, () => {
    const f = fixture();
    const corpus = [{ id: 'quoted-tags', kind: 'file', path, min_files: 1 }];
    const honest = 'Record at<span title="1 > 0">tendance</span>.';
    f.put(path, honest);
    assert.deepEqual(scanCorpus(f.root, corpus).findings, []);
    assert.ok(copySegments(path, honest).some(({ text }) => text === 'Record attendance.'));
    f.put(
      path,
      '<span title="1 > 0" aria-label="BrightPath raises academic attainment.">Attendance</span>'
    );
    assert.ok(scanCorpus(f.root, corpus).findings.length > 0, path);
  });
}

for (const path of ['copy.md', 'copy.mdx']) {
  test(`FR-011 Markdown normalization applies to ${path} in text-tree corpora`, () => {
    const f = fixture();
    f.put(path, 'BrightPath ra**ises** academic attainment.');
    const corpus = [{ id: 'guides', kind: 'text-tree', path: '.', min_files: 1 }];
    assert.ok(scanCorpus(f.root, corpus).findings.length > 0);
    f.put(path, '**Save** attendance records. <span aria-label="Attendance">History</span>');
    assert.deepEqual(scanCorpus(f.root, corpus).findings, []);
  });
}

test('FR-011 only the exact single profile absence sentence is permitted', () => {
  assert.equal(checkProfileAbsence(ABSENCE_SENTENCE), '');
  assert.equal(checkProfileAbsence(ABSENCE_SENTENCE.replace(/ /g, '\n')), '');
  for (const text of [
    '',
    `${ABSENCE_SENTENCE} ${ABSENCE_SENTENCE}`,
    `${ABSENCE_SENTENCE} BP-PILOT-OUTCOME-001`,
    ABSENCE_SENTENCE.replace('no outcome', 'improved outcomes'),
  ]) {
    assert.throws(() => checkProfileAbsence(text), /profile absence/);
  }
  const f = fixture();
  const path = 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';
  f.put(path, `${ABSENCE_SENTENCE}\nSave five hours weekly.`);
  assert.ok(
    scanCorpus(f.root, [{ id: 'release-profile', kind: 'file', path, min_files: 1 }]).findings
      .length > 0
  );
});

test('FR-011 missing, empty, underscanned and malformed corpora fail closed', () => {
  const f = fixture();
  assert.throws(() => scanCorpus(f.root, [sourceCorpus]), /ENOENT/);
  mkdirSync(join(f.root, sourceCorpus.path), { recursive: true });
  assert.throws(() => scanCorpus(f.root, [sourceCorpus]), /underscanned/);
  f.put(`${sourceCorpus.path}/page.tsx`, 'export default () => <p>Attendance records</p>;');
  assert.throws(() => scanCorpus(f.root, [{ ...sourceCorpus, min_files: 2 }]), /underscanned/);
  f.put(`${sourceCorpus.path}/broken.tsx`, 'export const = ;');
  assert.throws(() => scanCorpus(f.root, [sourceCorpus]), /cannot parse/);
  assert.throws(() => copySegments('copy.json', '{"label":'), SyntaxError);
  assert.throws(() => scanCorpus(f.root, []), /empty copy corpus/);
  assert.throws(
    () => scanCorpus(f.root, [{ id: 'outside', kind: 'file', path: '../copy.tsx', min_files: 1 }]),
    /outside copy scope/
  );
});

test('FR-011 module graph follows aliases and lazy imports; reconnecting legacy copy fails', () => {
  const f = fixture();
  const entry = 'apps/portal/src/main.tsx';
  f.put(
    'apps/portal/tsconfig.json',
    '{"compilerOptions":{"baseUrl":".","paths":{"@/*":["src/*"]}}}'
  );
  f.put(entry, 'import "./page";');
  f.put('apps/portal/src/page.tsx', 'export const page = <p>Attendance records</p>;');
  f.put('apps/portal/src/legacy.ts', 'export const claim = "Saves five hours";');
  const corpus = [
    {
      id: 'portal',
      kind: 'module-graph',
      path: entry,
      config: 'apps/portal/tsconfig.json',
      min_files: 2,
    },
  ];
  assert.deepEqual(scanCorpus(f.root, corpus).findings, []);
  f.put(entry, 'import "./page"; const legacy = () => import("@/legacy");');
  assert.ok(scanCorpus(f.root, corpus).findings.length > 0);
  f.put(entry, 'import "./missing";');
  assert.throws(() => scanCorpus(f.root, corpus), /unresolved local module/);
});

test('FR-011 selftest exercises hostile input and legitimate record-saving copy', () => {
  assert.ok(selftest() >= 8);
});

test('FR-011 executes the declared repository corpus, not just a vocabulary helper', () => {
  const run = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts/check-outcome-claims.mjs')], {
    encoding: 'utf8',
    timeout: 120000,
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  assert.match(run.stdout, /PASS outcome-claims: .*corpora/);
  const scope = JSON.parse(readFileSync(join(REPO_ROOT, SCOPE_PATH), 'utf8'));
  assert.equal(scope.corpora.length, 15);
  assert.deepEqual(
    scope.corpora.map(({ id, kind, path, min_files }) => [id, kind, path, min_files]),
    [
      ['marketing-pages', 'source-tree', 'apps/marketing/src/app', 12],
      ['marketing-components', 'source-tree', 'apps/marketing/src/components', 6],
      ['marketing-constants', 'file', 'apps/marketing/src/lib/constants.ts', 1],
      ['portal-modules', 'module-graph', 'apps/portal/src/main.tsx', 3500],
      ['portal-locales', 'json-tree', 'apps/portal/src/i18n/languages', 35],
      ['portal-entry', 'file', 'apps/portal/index.html', 1],
      ['portal-manifest', 'file', 'apps/portal/public/manifest.json', 1],
      ['portal-offline', 'file', 'apps/portal/public/offline.html', 1],
      ['portal-privacy', 'file', 'apps/portal/public/legal/privacy-policy.md', 1],
      ['portal-terms', 'file', 'apps/portal/public/legal/terms-of-service.md', 1],
      ['release-profile', 'file', 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md', 1],
      ['release-status', 'file', 'docs/LAUNCH_STATUS.md', 1],
      ['play-store-release-notes', 'file', 'docs/play-store/RELEASE_NOTES.md', 1],
      ['school-guides', 'text-tree', 'docs/user-guides', 4],
      ['school-admin-guide', 'file', 'docs/admin-guide.md', 1],
    ]
  );
  assert.equal(
    scope.corpora.find(({ id }) => id === 'portal-modules').config,
    'apps/portal/tsconfig.app.json'
  );
  assert.match(scope.owner_copy_review, /^NOT_PROVEN/);
  assert.match(scope.school_consent_review, /^NOT_PROVEN/);
});

test('FR-011 quoted-tag outcome copy fails the actual repository scanner in Play Store notes', () => {
  const path = 'docs/play-store/RELEASE_NOTES.md';
  const target = join(REPO_ROOT, path);
  const original = readFileSync(target, 'utf8');
  try {
    writeFileSync(target, `${original}\n${quotedTagHtml[0]}\n`);
    const run = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts/check-outcome-claims.mjs')], {
      encoding: 'utf8',
      timeout: 120000,
    });
    assert.equal(
      run.status,
      1,
      `quoted-tag scanner exit=${run.status}; expected=1\n${run.stdout}\n${run.stderr}`
    );
    assert.ok(run.stderr.includes(`${path}:1: outcome: raises academic attainment`), run.stderr);
  } finally {
    writeFileSync(target, original);
  }
});
