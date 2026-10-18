## Specification clauses

<!-- Descriptive only. The committed manifest below is authoritative. -->
- `INV-AREA-000`

## Committed conformance manifest

Human-authored change PRs must finish with an attestation-only commit that adds or
updates `.github/brightpath-pr-contract.json`. The PR body is never
authorization data. Use the exact `brightpath-conformance/v3` schema described
in `docs/ops/BRANCHING_STRATEGY.md`; its top-level shape begins:

```json
{
  "schema": "brightpath-conformance/v3",
  "clauses": ["INV-AREA-000"],
  "change_summary": "Replace with a substantive clause-wide change summary.",
  "lifecycle": [{
    "requirement": "INV-AREA-000",
    "acceptance_criterion": {
      "reference": "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md#INV-AREA-000/Falsified-by",
      "observable_failure": "Replace with the clause's exact Falsified by value."
    },
    "architecture_decision": {
      "status": "applicable",
      "reference": "docs/architecture/ADR/ADR-NNN-TITLE.md#decision",
      "reason": null,
      "approver": null
    },
    "implementation_task_and_changed_boundary": {
      "task_reference": "PR#123",
      "changed_paths": ["replace/with/authenticated-mutation-path"]
    },
    "independent_test_or_review_evidence": {
      "binding": "manifest.source+proof+mutation+red+green",
      "test_path": "replace-with-the-unchanged-test-path",
      "test_name": "replace with the exact test identity"
    },
    "production_signal_and_threshold": {
      "status": "applicable",
      "reference": "docs/MONITORING_OBSERVABILITY_SETUP.md#signal",
      "threshold": "error rate <= 1% for 30 minutes",
      "reason": null,
      "approver": null
    },
    "rollback_containment_or_forward_recovery": {
      "mode": "rollback",
      "control": "Replace with the exact recovery control.",
      "reference": "docs/ops/RUNBOOKS/example.md#rollback"
    }
  }],
  "source": {
    "workflow_blob_sha": "replace-with-40-character-git-blob-sha",
    "command_sha256": "replace-with-64-character-command-digest",
    "input_closure_sha256": "replace-with-64-character-closure-digest"
  },
  "proof": {
    "test_path": "replace-with-the-unchanged-test-path",
    "test_name": "replace with the exact test identity",
    "test_blob_sha": "replace-with-40-character-test-git-blob-sha",
    "expected_failure_sha256": "replace-with-digest-of-the-exact-clause-acceptance-failures"
  },
  "mutation": {
    "files": [],
    "digest": "replace-with-64-character-mutation-digest"
  },
  "red": {
    "run_id": 0,
    "job_id": 0,
    "check_suite_id": 0
  },
  "green": {
    "run_id": 0,
    "job_id": 0,
    "check_suite_id": 0
  }
}
```

This excerpt is documentation, not a valid manifest: the committed JSON must
contain every exact field, authenticated ID, SHA, tree/blob digest, and outcome
required by the v3 contract. Each declared clause has exactly one lifecycle
entry carrying the complete requirement-to-recovery traceability chain. An
untouched authenticated Dependabot PR uses its
narrow machine-validator route and does not add the human manifest.
Pinned-actor `dev` → `main` and `main` → `dev` protected-branch transitions
likewise use their exact-SHA machine route; their source work/hotfix PRs retain
the change-level lifecycle evidence.

For an approved `N/A`, use the exact canonical approver object and unedited,
manifest-blob-bound PR comment format documented in
`docs/ops/BRANCHING_STRATEGY.md`; a typed approver name alone is rejected.

## Change summary

<!-- Explain the implementation and the intentionally unaffected behavior. -->
