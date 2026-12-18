VERDICT: ACCEPT — the stray-entry check is correct, small and wired into gate [27], all three of my mutations are caught, the real repository passes, and the floor equals the real count; the only defect is a false failure on an ignored `.DS_Store` on macOS (note).

Branch `feature/b80-cloud6-b5-20261218` at eb4a991bc, BASE 3cb2ce2e9d (`git merge-base --is-ancestor` exit 0). It has 1 commit and changes 4 files, +80/-5. I verified it independently in the cloud on 2026-12-18 and read every hunk.

## What the branch does
At BASE a TypeScript generator already existed: `scripts/shared-ts-projection.mjs`, with `--write`/`--check`, a byte comparison, an operation floor of 3181, gate [27] and floor 7. B5's "generator missing" premise is therefore out of date. The branch adds `strayEntries()`: `--check` now fails, and names the entry, when `packages/shared/src/api/generated/` holds anything besides `operations.ts`. It adds two tests: a planted `types.ts` and a header edit outside every operation block. It moves the test scratch layout into a `generated/` subfolder, so the spec file is not a stray. It raises the floor from 7 to 9 and adds clause INV-VERIFY-214.

## Findings
1. note: there is a false failure on developer machines. `strayEntries` (`scripts/shared-ts-projection.mjs:131`) lists the directory with `readdirSync`, so ignored files count too. `touch packages/shared/src/api/generated/.DS_Store` (ignored by `.gitignore:71`) makes `node scripts/shared-ts-projection.mjs --check` exit 1 with `holds entries the generator does not write: .DS_Store`. CI checkouts are clean, so CI is unaffected. On the owner's macOS checkout a Finder visit would fail local gate [27]. The message names the file, so recovery is trivial. Possible repair: filter through `git ls-files --cached --others --exclude-standard` in a git tree, the way G1.5 does in the preflight-A branch, and keep `readdirSync` for non-git scratch trees.
2. note: the second new test (a header edit fails) pins behaviour that already held at BASE (whole-file `===`). It is a valid regression anchor rather than new protection, and my mutation N3 confirms it bites.
3. note (process): no `docs/evidence/cloud-reports/b80-cloud6-b5-20261218.md` exists, and the B5 first line (`TS CLIENT: generator exists: ...`) is not committed anywhere. The commit (06:47 UTC) predates the report-file rule (00:49 CST = 06:49 UTC), so this is not a rule breach. The coordinator still has no committed investigation summary. The preflight G4.1 evidence row is not updated.
4. Security and scope: this is tooling only. No product, backend, controller or DTO changed, so OpenAPI is unaffected. The check reads one local directory and makes no network call. `packages/shared` builds to `dist/` (`tsconfig.json` `outDir`), so no build output lands in `generated/`. `--write` neither creates nor removes strays, which is correct: stray removal stays a human decision.

## Commands (worktree of eb4a991bc)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 50.8s` (exit 0)
- `node --test scripts/shared-ts-projection.test.mjs` → `# pass 9` / `# fail 0`, which equals floor 9 at `ci-local-gates.sh:1438`. The floor line is followed by its own `[ $? -ne 0 ] && fail=1` (line 1439).
- `node scripts/shared-ts-projection.mjs --check` (the real repository) → `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json` (exit 0). The directory holds only `operations.ts`.
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → `PASS` (exit 0). Before the install it failed with `ERR_MODULE_NOT_FOUND typescript`, an environment issue rather than a branch defect.
- `node --check scripts/shared-ts-projection.mjs` → exit 0
- Suppression scan of the added lines → 0. Removed `assert` lines: none. The floor was raised (7→9), and no baseline was lowered.
- The clause cites gate `[27]`. The gate header is `ci-local-gates.sh:1409` ("[27] Generated Dart SDKs and the TypeScript operation projection ..."), and the step sits at 1429-1439, inside that gate.

## Mutation proofs (mine; restored with `cp` from a saved copy, `cmp` equal, `git status` clean)
- N1 stray check disabled (`stray.length > 99`) → `# pass 8 # fail 1`
- N2 `.ts` strays ignored by the filter → `# pass 8 # fail 1`
- N3 freshness by operation blocks only (`drift(...).length === 0` instead of `===`) → `# pass 8 # fail 1`
- After restore → `# pass 9 # fail 0`

## Collisions
INV-VERIFY-214..216 were reserved for B5 (`cloud-tasks/B4-to-B9.md:8`). INV-VERIFY-214/215/216 appear on none of the other 73 `feature/b80-*` branches (74 listed by `git ls-remote`, this one excluded), nor on `feature/first-school-integration-20261215`. The branch adds no new gate number.

## Not run here
- The full `scripts/ci-local-gates.sh` and the Docker canonical backend battery: the backend is unchanged, and Docker is not available.
- The Dart SDK freshness half of gate [27] (`scripts/mobile-dart-sdk.sh`): no Dart toolchain was used, and the branch does not touch it.
