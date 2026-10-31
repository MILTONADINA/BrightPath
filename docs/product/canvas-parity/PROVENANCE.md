# Canvas parity studies: source provenance

Status: record. This file states which third-party checkouts the studies in this directory
cite, under which licences, and what is and is not known about them. It approves nothing.

## Checkouts

| Alias in the studies | Location (relative to this clone) | Licence | Commit on disk, 2026-10-31 |
|---|---|---|---|
| canvas-lms (A, B, C, D, F; PARITY_PLAN) | `../BrightPath-runtime/ext/canvas-lms` | AGPL-3.0 | `1c9f0bb8013e` |
| canvas-android (E, F) | `../BrightPath-runtime/ext/canvas-android` | GPL-3.0 | `896f61ff6fe7` |

Both locations are siblings of the BrightPath clone, outside this repository. Neither is a
submodule, a vendored copy or a `.gitignore` entry; nothing from either is tracked here.

## What the commits do and do not establish

- The two commits above are the `HEAD` of each checkout as found on the owner's disk on
  2026-10-31. They are recorded so that every `path:line` anchor in the studies has a candidate
  revision to be re-checked against.
- They are NOT confirmed to be the revisions the studies read on 2026-10-29. The studies recorded
  no commit at the time, and the checkouts could have moved between the two dates. Treat an anchor
  that does not match at these commits as unverified, not as wrong, until the reader's revision is
  established.
- No `path:line` anchor has been re-verified against these commits by anyone other than the
  original readers. The plan's own verification note lists the six BrightPath anchors it
  re-checked; it re-checked no Canvas anchor.
- Re-anchoring command, to be run from this clone when a work package starts:
  `git -C ../BrightPath-runtime/ext/canvas-lms rev-parse HEAD` (and the same for canvas-android).
  Record the result in the work package's attestation (see CLEAN_ROOM.md) before citing a line.

## What may be recorded from these checkouts

Under INV-STRUCT-011 (docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md) and gate `[61]`:

- Behaviour in BrightPath's own words: what the product does, which rules it enforces, which
  states exist.
- A `path` or `path:line` or `path:line-range` as evidence that the behaviour exists.
- Nothing else: no source statement, schema, migration, grep output, fenced source block, UI
  string, translation, icon or other asset. Evidence receipts (the fenced JSON blocks in each
  study) carry the citation only.
- Behaviour of closed Instructure services (Roll Call, New Quizzes, Studio, Data 2, the
  notification service, AI) is not in either checkout; see PARITY_PLAN section 5.

## Readers

The studies A to F were produced on 2026-10-29 in the repository owner's agent sessions (Claude
Code and Codex workers, per the PR description) reading the two checkouts above. PARITY_PLAN was
produced the same day from the studies. The owner's GitHub account, MILTONADINA, is the sole
committer of every file in this directory and held both checkouts on disk. The owner is therefore
recorded as exposed to the Canvas source. The roster and its consequences for implementation are
in CLEAN_ROOM.md.

## Changes to this record

Add a row or a dated note when a checkout moves, when a reader is added, or when an anchor is
re-verified. Do not rewrite earlier entries.
