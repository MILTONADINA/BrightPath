# HELD: P6 53, two MEDIUM follow-ups (start after p6-53 is merged into dev)

> Not to be worked on until this box is removed. Then: base `dev`, one new branch `feature/cloud-b1229-p6-53-followups`, rules file as usual.

From `feature/cloud-verify-b1229-p6-53-86b190`: (1) the key-custody census reads the unbraced shell variable form too, with a test; (2) widen the
path filters of `.github/workflows/workflow-guard-tests.yml` to the scanned files. Nothing else in the workflow changes.
