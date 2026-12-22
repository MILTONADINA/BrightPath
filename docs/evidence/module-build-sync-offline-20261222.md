# Sync, offline leases and record boundaries — blocked specification handoff

Status: PARTIAL. No implementation is claimed.

## Ground truth and specification-integrity check

The task points to the external decision page
`/Users/milton/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/module-pages/institution-analytics-20261222.md`.
Its line 7 names J004, J006, J084, J087, J089, J116, J117, J124, J125 and J126.
It contains none of J166, J169 or J203. A content search for these three ids
across that module-pages directory also returned no matches. Therefore there
is no supplied take/bring pick for any assigned job. The standing engineering
answers establish generic policy/approver rules, not the missing per-store
producer, creation ceremony, retention or requirement contract.

The audit entries in `unbuilt-audit-jobs.json` were read for each assigned job;
each has `requirement_rows: []`, `status: VERIFY_BEFORE_BUILD`, and requires
confirmation of the authoritative requirement before code. The corresponding
sorted entries have `writer_result: unchecked` and ask which canonical
producer/lifecycle contract owns each store. These are not approved lifecycle
requirements. No missing-writer conclusion is drawn from these provisional
entries.

## Jobs, in assigned order

| Job | Outcome | Reason |
| --- | --- | --- |
| J166 — surface_offline_boundary | Not built | Supplied decision page has no J166 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |
| J169 — report_card_issue_deliveries | Not built | Supplied decision page has no J169 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |
| J203 — sync_retained_reports | Not built | Supplied decision page has no J203 pick; audit has no requirement rows. Need the correct approved producer/lifecycle decision. |

## Verification and proof

Read-only check executed with `functions.execute_code`, calling `read_file`
on the decision page and `search_files` across its directory:

    DECISION_PAGE_SCOPE: Taken: 10 `needs_architecture` jobs: J004, J006, J084, J087, J089, J116, J117, J124, J125, J126.
    J166: absent from supplied decision page; no approved lifecycle pick found there.
    J169: absent from supplied decision page; no approved lifecycle pick found there.
    J203: absent from supplied decision page; no approved lifecycle pick found there.
    MODULE_PAGES_JOB_SEARCH: {'total_count': 0, 'matches': []}

Tests and break/restore proof: not run; no code or guard changed. Baseline and
changed-module coverage: not measured; no source change. No runtime refusal,
new API, data mutation, migration or release activation is fabricated to
substitute for the absent decision contract. Existing runtime behavior is left
unchanged. The upstream writer trace is not claimed complete.

## Handoff

- rows_not_built: J166, J169, J203, for the individual reasons above.
- catalogue_entries_needed: none proposed before lifecycle specification.
- module_registration_needed: none.
- migrations: none.
- ports: none.
- follow_ups: provide the correct accepted decision page with each assigned
  job's producer, creation ceremony, requirement/acceptance and retention
  disposition; then resume alias/writer tracing, implementation and tests.

## LESSONS

Anomaly: decision-page handoff names a different job set. Instance response:
withhold speculative runtime changes and record all three blocked rows. Tool
cause: worker prompt line 22 references institution-analytics rather than a
page containing the assigned ids. Earliest class check: validate every assigned
job id against the supplied decision page before implementation. Executed
negative evidence is quoted above; no template or guard outside this worker's
lane was changed, and no positive guard proof is claimed.
