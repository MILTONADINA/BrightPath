---
name: split-god-file
description: Split one BrightPath file that exceeds its code-quality-gates line limit (backend service 200, controller 150, portal 300, Flutter 200), using the established typedef-DI extraction pattern. Use when the user types `/split-god-file <path>` or asks to split a single known-offending file. For batch work or when no file path is given, delegate to the `god-file-splitter` subagent.
---

# /split-god-file

One file per invocation. If the user passes multiple paths, ask which to start with.

## When to delegate

If the user wants to grind through multiple files in one turn, or wants the work isolated in a sub-context, invoke the `god-file-splitter` subagent instead. This skill is for the in-line, single-file case.

## Limits ( same as `.github/workflows/code-quality-gates.yml` )

| Surface | Pattern | Limit |
|---|---|---|
| Backend service | `backend/src/**/*.service.ts` (not spec) | 200 |
| Backend controller | `backend/src/**/*.controller.ts` (not spec) | 150 |
| Portal | `apps/portal/src/**/*.{ts,tsx}` (skip list in the workflow) | 300 |
| Flutter | `apps/flutter/lib/**/*.dart` (skip `.g.dart`, `.freezed.dart`, `l10n/app_localizations*`) | 200 |

## Reference commits — read with `git show <sha>` if pattern not loaded

- `383fcc43` — backend service extraction
- `7e3e4fc2` — Flutter provider → service extraction
- `406c494c` — Flutter typedef-DI for SDK calls
- `64d20812` — Flutter service → identity-fetcher extraction

## Steps

1. Read the target file fully. Pick **one** cohesive extraction (CRUD, queries, mutations, side-effects, helpers). State the chosen unit in one sentence before editing.
2. `wc -l <file>` to record starting line count.
3. Read the existing spec to know the public surface that must not change.
4. Write the sibling: `<original-base>.<role>.<ext>` (e.g. `students-core.mutations.service.ts`).
5. Edit the parent to import + inject + forward to the sibling. Public signatures stay identical.
6. Update the parent's spec to bridge any test that directly invoked a now-forwarded method:
   ```ts
   beforeEach(() => {
     mutations = module.get(MutationsService);
     (service as any).create = (...a) => mutations.create(...a);
   });
   ```
7. Create the sibling's spec with the extracted unit's tests.
8. `wc -l` both files. Both must be ≤ limit.
9. Run focused tests:
   - Backend: `cd backend && npx jest <relative_path>`
   - Portal: `cd apps/portal && pnpm exec vitest run <relative_path>`
   - Flutter: `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test <relative_path>`
10. Report: files modified, before/after line counts, test pass/fail, one sentence on the extraction unit. Stop. Do not commit.

## Hard rules

- Do not loosen the gate.
- Do not introduce new modules, DI tokens, or abstractions unless the target file already implies one.
- Do not skip the spec bridge — a forwarded method whose spec still calls `(service as any).method()` silently no-ops. That's bug pattern #2 in the May 4 PM3 notes.
- Do not split into more than two files per invocation. If the parent still exceeds the limit after one extraction, the user runs `/split-god-file` again on the new parent.
- Do not write summary docs. Quality state lives in `docs/CTO_QUALITY_STATE.md` and is updated by the human.
