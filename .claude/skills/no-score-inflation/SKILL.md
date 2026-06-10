---
name: no-score-inflation
description: Guardrail — refuse to raise any health/quality score, mark any register entry CLOSED, or claim "passing/100%/0 findings" without a linked evidence artifact. Auto-invoke whenever a score, status, or scorecard is about to change.
---
Before ANY of the following edits, run this gate:
- a number in a "health score" / "scorecard" table changes upward,
- a register entry (SG-/ARCH-/AUD-/M-/H-/L-/D-) moves to CLOSED/RESOLVED,
- a doc gains the words "passing", "100%", "0 findings", "launch-ready".

GATE:
1. Identify the claim's verification command (from docs/audit/VERIFICATION.md
   or the finding's retest_command).
2. Locate the evidence: a run of that command in docs/audit/findings/
   verification-log.md (or run it now) with raw output matching the claim,
   dated at the current commit.
3. If evidence exists → proceed, and the edit MUST cite it inline:
   "MEASURED <date>, evidence: <file#section>".
4. If evidence does not exist → REFUSE the edit. Output exactly what command
   must be run and what its output must show. Do not soften, do not estimate,
   do not write "expected to pass".

The owner's standard: scores update only after verification, never after
documentation or intention. A claim without evidence is itself a defect.
