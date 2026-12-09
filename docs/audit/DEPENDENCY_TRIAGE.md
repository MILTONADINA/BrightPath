# Dependency triage

## GHSA-2756-j7rr-9464 — unzipper through ExcelJS

Current disposition: unzipper 0.12.5 is pinned beneath ExcelJS. The retained
upstream reproducer now passes both sibling-prefix containment assertions and
both normal-extraction controls. Application extraction remains unreachable;
these two cases do not establish a general archive-extraction safety guarantee.

- Current remediation: unzipper 0.12.5, pinned only beneath ExcelJS in the
  root/workspace pnpm maps and the backend npm override. No advisory exception
  is added.
- Historical residual on 0.12.4: `Extract` and `Open.buffer(...).extract()`
  accepted a sibling directory sharing the destination's string prefix. Both
  assertions in `scripts/repro-unzipper-containment.mjs` failed on 0.12.4;
  rerunning the unchanged reproducer on 0.12.5 passes (two tests, exit 0).
- Application boundary: current spreadsheet imports use
  `Workbook.xlsx.load`/JSZip in memory; exports use `Workbook.xlsx.writeBuffer`
  or `Workbook.xlsx.write(response)`, not extraction to archive entry paths.
  ExcelJS's optional streaming reader uses `unzipper.Parse`, not either
  extraction API. Application source does not import unzipper directly.
- Regression control: `brightpath-no-direct-unzipper` forbids direct module and
  extraction-subpath access across the application source surfaces. The
  invariant ratchet remains shrink-only; its hostile-import proof is wired at
  gate [77].
- Reporting: the upstream reproduction is retained for an authorized upstream
  report. This task does not submit an issue or change an upstream package.
- Separate pre-existing limitation: the portal importer has no inflated
  ZIP-byte, entry-count or compression-ratio budget. Its bulk wizard's 10 MiB
  compressed upload limit is not a ZIP-bomb guarantee. This dependency change
  does not claim to close decompression/memory denial of service or enable a
  release profile.

Evidence and source spans:
[unzipper/ExcelJS consumer evidence](../evidence/deps-unzipper-exceljs-20261208.md).
Current dependency and retest evidence:
[first Snyk dependency remediation](../evidence/snyk-deps-20261208.md).
