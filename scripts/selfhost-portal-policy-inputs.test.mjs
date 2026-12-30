// INV-SEC-002 / feature 79: poison actual repository reads in isolated children.
// No checked-in HTML, host config or guard is changed by these regression tests.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { HOST_CONFIGS, ROOT, shellErrors } from './selfhost-portal-policy.mjs';

const entrypoints = ['check-portal-csp.mjs', 'selfhost-portal-policy-selftest.mjs'];
const htmlPath = 'apps/portal/index.html';

function run(entrypoint, poison) {
  const entry = new URL(entrypoint, import.meta.url);
  // syncBuiltinESMExports binds the real inventory's named fs import to this
  // one-purpose read interceptor. All other reads and module loading stay real.
  const source = `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const poison = ${JSON.stringify(poison ?? null)};
    const read = fs.readFileSync;
    fs.readFileSync = function (path, ...args) {
      const value = read.call(this, path, ...args);
      if (!poison || String(path) !== poison.path) return value;
      console.log('POISONED INPUT: ' + poison.path);
      assert.equal(typeof value, 'string');
      if (poison.append) return value + poison.append;
      assert.ok(value.includes(poison.before), 'poison must match a real input');
      return value.replace(poison.before, poison.after);
    };
    syncBuiltinESMExports();
    process.argv[1] = ${JSON.stringify(fileURLToPath(entry))};
    await import(${JSON.stringify(entry.href)});
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', source], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 90000,
  });
  assert.ifError(child.error);
  return child;
}

function rejects(entrypoint, poison, diagnostic) {
  const input = { ...poison, path: resolve(ROOT, poison.path) };
  const child = run(entrypoint, input);
  assert.ok(
    child.stdout.includes(`POISONED INPUT: ${input.path}`),
    `entrypoint must read the poisoned inventory\n${child.stdout}\n${child.stderr}`
  );
  assert.equal(child.status, 1, `${entrypoint} accepted poisoned ${poison.path}\n${child.stdout}`);
  assert.match(child.stderr, diagnostic);
  assert.doesNotMatch(child.stdout, /PASS: self-hosted portal policy|PASS: portal CSP is singular/);
}

for (const entrypoint of entrypoints) {
  test(`F1 ${entrypoint} accepts the actual clean inventory`, () => {
    const child = run(entrypoint);
    assert.equal(child.status, 0, child.stderr);
    assert.match(child.stdout, /PASS:/);
  });

  for (const [name, append, diagnostic] of [
    ['inline CSS', '<style>body{color:red}</style>', /built shell contains inline CSS/],
    ['inline JavaScript', '<script>alert(1)</script>', /built shell contains inline script/],
  ]) {
    test(`F1 ${entrypoint} rejects actual HTML with ${name}`, () => {
      rejects(entrypoint, { path: htmlPath, append }, diagnostic);
    });
  }

  for (const path of HOST_CONFIGS) {
    test(`F1 ${entrypoint} rejects a third-party policy origin in ${path}`, () => {
      rejects(
        entrypoint,
        {
          path,
          before: "style-src 'self' 'unsafe-inline'",
          after: "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        },
        /exceeds frozen self-host ceiling: style-src/
      );
    });

    test(`F1 ${entrypoint} rejects host-policy drift in ${path}`, () => {
      rejects(
        entrypoint,
        {
          path,
          before: 'header Cross-Origin-Embedder-Policy "credentialless"',
          after: 'header Cross-Origin-Embedder-Policy "require-corp"',
        },
        /static portal COEP must match root credentialless policy/
      );
    });

    test(`F2 ${entrypoint} rejects omitted enforced default-src in ${path}`, () => {
      rejects(
        entrypoint,
        {
          path,
          before: "header Content-Security-Policy \"default-src 'self'; ",
          after: 'header Content-Security-Policy "',
        },
        /enforced boundary changed: default-src/
      );
    });
  }
}

const endTags = [
  '</script >',
  '</script\t>',
  '</script\n>',
  '</script\f>',
  '</script\r>',
  '</ScRiPt \t\n\f\r>',
  '</script/>',
  '</script ignored>',
];

for (const endTag of endTags) {
  test(`F3 HTML-equivalent end tag ${JSON.stringify(endTag)} rejects inline script`, () => {
    for (const entrypoint of entrypoints) {
      rejects(
        entrypoint,
        { path: htmlPath, append: `<script>alert(1)${endTag}` },
        /built shell contains inline script/
      );
    }
    const shell = '<link rel="stylesheet" href="/shell.css">';
    assert.ok(
      shellErrors(`${shell}<script>alert(1)${endTag}`).includes(
        'built shell contains inline script'
      )
    );
    assert.deepEqual(shellErrors(`${shell}<script src="/main.js"> \n${endTag}`), []);
    assert.deepEqual(
      shellErrors(`${shell}<script src="/first.js"></script><script src="/next.js">${endTag}`),
      []
    );
  });
}

test('F3 an end-tag name prefix does not terminate script raw text', () => {
  assert.ok(
    shellErrors('<link rel="stylesheet" href="/shell.css"><script></scripture></script>').includes(
      'built shell contains inline script'
    )
  );
});
