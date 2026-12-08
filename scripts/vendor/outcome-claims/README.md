# Outcome-copy parser dependencies

FR-011 / INV-TRUTH-028 uses the real HTML, CommonMark/GFM and MDX parsers, not
regular-expression markup stripping.

- HTML: `parse5` and its `entities` decoder, resolved through the portal's
  declared and workspace-locked `jsdom` dependency. No global/hoisted lookup.
- Markdown/MDX: the Node-target bundles of `@mdx-js/mdx@3.1.1` and
  `remark-gfm@4.0.1`. `createProcessor().parse()` supplies the CommonMark/MDX
  syntax tree, including the Acorn-parsed expression ESTree. Only parsing is
  used: the scanner never compiles, imports, evaluates or runs corpus code.

These two bundles are vendored because this bounded change may not alter the
root workspace manifest/lockfile, and must work offline without reinstalling
workspace dependencies. They are not generated API clients. Do not format or
hand-edit their bytes. `integrity.json` records the exact HTTPS source URLs and
SHA-256 identities. The scanner contract suite verifies both hashes. Any update
requires explicit review of the new bytes, licenses, hashes and parser
regressions; changing an upstream semver range is not an integrity update.

`THIRD_PARTY_NOTICES.txt` retains MIT/ISC license notices for every package
represented in the bundles' published source maps. Each heading identifies the
npm tarball from which its license notice was copied, not a transitive version
inventory of the CDN build. The immutable bundle hashes, rather than an
assertion about the CDN resolver, bind the executable parser artifacts. The
corresponding source maps are available at each source URL plus `.map`.

The parser adapter owns compatibility projections and limitations:

- It traverses parsed HTML text and attributes, ignoring comments, script and
  style bodies, with exact and conservative spaced joins.
- `.md` is CommonMark/GFM with raw HTML. A second MDX parse retains the existing
  static JSX projection where valid; a failure there does not reject valid
  CommonMark. `.mdx` must parse; malformed expressions and tags fail closed.
- A fully parsed TSX opening tag may have internal line breaks folded before
  retrying MDX, preserving the established multiline static-JSX fixtures.
- Static string expressions, concatenations and templates are projected from
  ESTree, never evaluated. Computed/runtime text remains outside static scope.
- Markdown is reparsed after HTML/JSX projection to retain conservative
  delimiter-straddling detection. This is deliberately not a rendering or
  semantic-approval oracle; a clean closed-English scan grants no permission.

Verification:
`node --test --test-concurrency=1 scripts/check-outcome-claims.test.mjs`.
Mutation proofs: `node scripts/check-outcome-claims.mutations.mjs` (serial;
restores the original files in `finally`; do not run concurrently with edits).
