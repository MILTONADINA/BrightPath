// INV-SEC-070 / ADR-012 4.7: independent source shapes, not a key-regex generator.
export const BROWSER_STORE_PROBES = [
  ['nested templates', 'localStorage.getItem(`sb-${`${project.ref}`}-auth-token`);'],
  ['multiline concatenation', "localStorage.getItem('sb-' +\n project.ref +\n '-auth-token');"],
  [
    'assigned concat',
    "const key = 'sb-'.concat(project.ref, '-auth-token'); localStorage.getItem(key);",
  ],
  [
    'plus equals',
    "let key = 'sb-'; key += project.ref; key += '-auth-token'; localStorage.getItem(key);",
  ],
  ['bracket method', "localStorage['getItem'](key);"],
  ['storage alias', 'const store = localStorage; store.getItem(key);'],
  ['optional storage', 'globalThis.localStorage?.getItem(key);'],
  ['optional method', 'localStorage.getItem?.(key);'],
  ['direct concat', "localStorage.getItem('sb-'.concat(project.ref, '-auth-token'));"],
];
for (const store of ['localStorage', 'sessionStorage', 'indexedDB']) {
  BROWSER_STORE_PROBES.push([`bare ${store}`, `const handle = ${store};`]);
  for (const global of ['window', 'globalThis', 'self']) {
    BROWSER_STORE_PROBES.push(
      [`dot ${global} ${store}`, `const handle = ${global}.${store};`],
      [`bracket ${global} ${store}`, `const handle = ${global}['${store}'];`],
      [`shorthand ${global} ${store}`, `const { ${store} } = ${global};`],
      [`renamed ${global} ${store}`, `const { ${store}: handle } = ${global};`],
      [`let shorthand ${global} ${store}`, `let { ${store} } = ${global};`],
      [`var renamed ${global} ${store}`, `var { ${store}: handle } = ${global};`]
    );
  }
}
