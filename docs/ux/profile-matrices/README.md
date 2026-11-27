# Profile criterion matrices (feature 41 FR-003, FR-004)

Each proposed release profile's criterion matrix is one JSON file in this directory, listed in `index.json` (`{"schema": "brightpath.ux.profile-matrix-index.v1", "matrices": ["<file>.json", ...]}`). A JSON file that is not indexed is reported as `unindexed_record`. `scripts/ux-journeys/check-journey-packages.ts` checks every indexed matrix; pass `--require-profile <id>` to fail when a profile has no matrix.

Schema note: a matrix file has the `ProfileCriterionMatrix` shape from `backend/src/common/ux-journeys/profile-matrix.policy.ts`:

- `profileId` (required), `journeyCriteria[]` (journey criterion ids)
- `cells[]`: one per global criterion `BP-GLOBAL-AC-001`..`013` and per journey criterion: `criterionId`, `applicability` (`APPLIES` | `EVIDENCED` | `N/A`), `reason`, `evidenceRef`, `approver`, `evidenceDigest`, `dependentClaims[]`. `N/A` needs a real reason (not `n/a`, `tbd`, `disabled`, ...), an evidence reference and an approver. `EVIDENCED` needs an evidence reference.
- `scenarios[]`: one per FR-004 scenario class (`scenario`, `evidenceRef`, or `notApplicable` with `reason` and `approver`).

Evidence freshness: an `evidenceRef` of the form `repo:<path>` names a repository file. The check computes that file's sha256; a cell whose `evidenceDigest` differs is reported as `stale_cell`, and a missing file as `missing_evidence_file`. Any `currentDigests` field in the record is ignored, because a record cannot vouch for its own freshness. Other evidence references are opaque ids whose freshness this check cannot see.
