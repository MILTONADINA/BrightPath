# Evidence: the 126 PENDING global-acceptance cells (preflight row G1.3)

Companion to `docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md` (DRAFT — NOT SIGNED). Documents only. Every command below was run in this session from the repository root; the output shown is what it printed.

## 1. Where 126 comes from, and why the first greps do not give 126

Command: `grep -c "PENDING" docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`
```
791
```

Command: `grep -c "" docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`
```
792
```

Command: `grep -rln "applicability" backend/src --include="*.register.ts" | head`
```
backend/src/finance-adjustments/applicability/finance-adjustments-applicability.register.ts
backend/src/finance-collection/applicability/finance-collection-applicability.register.ts
backend/src/finance-collection/finance-collection-activation.register.ts
backend/src/communication/communication-activation.register.ts
backend/src/timetable/timetable-applicability.register.ts
```

Command: `grep -rn "PENDING" backend/src --include="*.register.ts" | cut -c1-160 | head -4`
```
backend/src/finance-adjustments/applicability/finance-adjustments-applicability.register.ts:13: * A PENDING cell is an open owner/reviewer disposition (LB-06 / 
backend/src/finance-adjustments/applicability/finance-adjustments-applicability.register.ts:20:export type ApplicabilityValue = 'APPLIES' | 'PENDING';
backend/src/finance-adjustments/applicability/finance-adjustments-applicability.register.ts:55:/** Builds a full 13-cell row: every listed criterion PENDING, ot
backend/src/finance-adjustments/applicability/finance-adjustments-applicability.register.ts:59:    cells[criterion] = pending.includes(index + 1) ? 'PENDING' : 
```

Reading: the first command counts register lines that contain the text PENDING anywhere. That is 791, which is every data row (the second command counts 792 lines: the header plus 791 rows): the word also sits in source-class and profile values such as BLUEPRINT_DERIVED_PENDING_RECONCILIATION, so it is not a cell count. The `.register.ts` files are code mirrors of single-feature rows; they define the cell type and carry no cell lists that add to the 126.

Command (cell-level count in the register):
```
python3 - <<'PY'
import csv,collections
rows=list(csv.DictReader(open('docs/product/PRODUCT_REQUIREMENT_REGISTER.csv')))
c=collections.Counter()
for r in rows:
    for k,v in r.items():
        if k.startswith('BP_GLOBAL_AC') and v=='PENDING': c['PENDING cells']+=1
        if k.startswith('BP_GLOBAL_AC') and v=='APPLIES': c['APPLIES cells']+=1
print(len(rows),'rows;',dict(c))
PY
```
Output:
```
791 rows; {'APPLIES cells': 2383, 'PENDING cells': 7900}
```

Reading: the register holds 7900 PENDING cells in all, not 126. The 126 is a narrower set: the cells left PENDING by the FIRST_SCHOOL_PORTAL_V1 subset review, once the two independent review records (first record and K14 blind record) were reconciled. The K14 result JSON (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`) is one of the two inputs; the reconciliation JSON is the source of the 126.

Command (enumeration of the 126):
```
python3 - <<'PY'
import json,collections
d=json.load(open('docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json'))
c=d['cells']
P=[x for x in c if x['reconciled'].startswith('PENDING')]
print('cells in subject:',len(c))
print('status of all subject cells:',dict(collections.Counter(x['status'] for x in c)))
print('reconciled PENDING:',len(P),dict(collections.Counter(x['status'] for x in P)))
print('register value of those 126 today per reconciliation:',dict(collections.Counter(x['register_current'] for x in P)))
print('cells_not_in_register (not counted):',len(d['cells_not_in_register']),'; outside pending universe (not counted):',len(d['cells_outside_pending_universe']))
PY
```
Output:
```
cells in subject: 346
status of all subject cells: {'AGREE': 220, 'DISAGREE': 78, 'K14_ONLY': 48}
reconciled PENDING: 126 {'DISAGREE': 78, 'K14_ONLY': 48}
register value of those 126 today per reconciliation: {'PENDING': 126}
cells_not_in_register (not counted): 39 ; outside pending universe (not counted): 18
```

Command (reconcile the 126 against the register as it is now):
```
python3 - <<'PY'
import json,csv
d=json.load(open('docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json'))
rows={}
for r in csv.DictReader(open('docs/product/PRODUCT_REQUIREMENT_REGISTER.csv')): rows.setdefault(r['requirement_id'],[]).append(r)
P=[x for x in d['cells'] if x['reconciled'].startswith('PENDING')]
bad=[(x['row_or_control'],x['criterion']) for x in P if not rows.get(x['row_or_control']) or any(r['BP_GLOBAL_AC_'+x['criterion'][-3:]]!='PENDING' for r in rows[x['row_or_control']])]
print('cells of the 126 whose CURRENT register value is not PENDING:',len(bad))
PY
```
Output:
```
cells of the 126 whose CURRENT register value is not PENDING: 0
```

Reconciliation of the count: 346 register PENDING cells are in the subject; 220 were settled by agreement of the two records (194 APPLIES, 26 N/A with receipt not issued); 126 were not (78 disagreements, 48 proposed by K14 only). 220 + 126 = 346. The count matches the task figure of 126 exactly. Cells outside this set are not in this sheet: 18 cells already APPLIES in the register, 39 cells for rows not yet in the register, and the rest of the 7900.

Note on the 26 agreed-N/A cells: they are outside the 126. The signed PROFILE-R1 receipts cover them (receipt RG-A2 shows the pattern: covered cells only where both records agree).

## 2. Note on the cited lines PRODUCT_SPEC.md:758-762

The task cites `docs/product/PRODUCT_SPEC.md:758-762` for the N/A requirement. In this checkout those lines are the register-schema bullets (the bullet at line 759 says each cell is exactly APPLIES, PENDING or N/A:<decision-receipt-ref>). The rule that says what an N/A must contain is at lines 731-733. Both are quoted below and proved. I followed lines 731-733.

## 3. Quotations, each with its grep proof

Each proof is `grep -nF -- "<text>" <path>`; the printed line starts with the line number. All quotes are verbatim.

Quote (docs/product/PRODUCT_SPEC.md:731): "`N/A:<decision-receipt-ref>` is valid only when the referenced durable receipt"
Proof: `grep -nF -- '`N/A:<decision-receipt-ref>` is valid only when the referenced durable receipt' docs/product/PRODUCT_SPEC.md`
```
731:`N/A:<decision-receipt-ref>` is valid only when the referenced durable receipt
```
RESULT: MATCH at the stated line

Quote (docs/product/PRODUCT_SPEC.md:732): "contains the criterion-specific reason, accountable approver and evidence; a"
Proof: `grep -nF -- 'contains the criterion-specific reason, accountable approver and evidence; a' docs/product/PRODUCT_SPEC.md`
```
732:contains the criterion-specific reason, accountable approver and evidence; a
```
RESULT: MATCH at the stated line

Quote (docs/product/PRODUCT_SPEC.md:733): "bare `N/A`, empty cell, missing row, family-level row or prose “where applicable”"
Proof: `grep -nF -- 'bare `N/A`, empty cell, missing row, family-level row or prose “where applicable”' docs/product/PRODUCT_SPEC.md`
```
733:bare `N/A`, empty cell, missing row, family-level row or prose “where applicable”
```
RESULT: MATCH at the stated line

Quote (docs/product/PRODUCT_SPEC.md:759): "- each global-AC cell is exactly `APPLIES`, `PENDING`, or"
Proof: `grep -nF -- '- each global-AC cell is exactly `APPLIES`, `PENDING`, or' docs/product/PRODUCT_SPEC.md`
```
759:- each global-AC cell is exactly `APPLIES`, `PENDING`, or
```
RESULT: MATCH at the stated line

Quote (docs/product/PRODUCT_SPEC.md:781): "`PENDING` blocks; a bare `N/A`, blanket inheritance statement"
Proof: `grep -nF -- '`PENDING` blocks; a bare `N/A`, blanket inheritance statement' docs/product/PRODUCT_SPEC.md`
```
781:| `BP-GLOBAL-AC-013` | Every activatable requirement has exactly one explicit applicability entry for every global criterion and proposed profile. `N/A:<decision-receipt-ref>` resolves to the reason, approver and evidence; `PENDING` blocks; a bare `N/A`, blanket inheritance statement, parent-family row or omitted cell is not traceability. |
```
RESULT: MATCH at the stated line

Quote (docs/architecture/MASTERPIECE_WORKFLOW.md:125): "Every phase is evaluated. `N/A` is permitted only with a recorded reason and"
Proof: `grep -nF -- 'Every phase is evaluated. `N/A` is permitted only with a recorded reason and' docs/architecture/MASTERPIECE_WORKFLOW.md`
```
125:Every phase is evaluated. `N/A` is permitted only with a recorded reason and
```
RESULT: MATCH at the stated line

Quote (docs/architecture/MASTERPIECE_WORKFLOW.md:126): "approver; silence is not `N/A`."
Proof: `grep -nF -- 'approver; silence is not `N/A`.' docs/architecture/MASTERPIECE_WORKFLOW.md`
```
126:approver; silence is not `N/A`. A failed or indeterminate exit gate returns to
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21): "Register PENDING cells in subject: 346."
Proof: `grep -nF -- 'Register PENDING cells in subject: 346.' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`
```
21:Register PENDING cells in subject: 346. AGREE: 220. DISAGREE: 78. K14 only (first record did not propose): 48. Reconciled APPLIES (agreed): 194. Reconciled N/A, receipt not issued (agreed): 26. Reconciled PENDING: 126.
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:21): "Reconciled PENDING: 126."
Proof: `grep -nF -- 'Reconciled PENDING: 126.' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md`
```
21:Register PENDING cells in subject: 346. AGREE: 220. DISAGREE: 78. K14 only (first record did not propose): 48. Reconciled APPLIES (agreed): 194. Reconciled N/A, receipt not issued (agreed): 26. Reconciled PENDING: 126.
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json:98): ""cells_reconciled_PENDING": 126,"
Proof: `grep -nF -- '"cells_reconciled_PENDING": 126,' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`
```
98:    "cells_reconciled_PENDING": 126,
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json:127): ""DISAGREE_or_one_sided": 126"
Proof: `grep -nF -- '"DISAGREE_or_one_sided": 126' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`
```
127:      "DISAGREE_or_one_sided": 126
```
RESULT: MATCH at the stated line

Quote (/Users/milto/Projects/BrightPath-runtime/work/w-fixq-preflight-g1-1128/docs/evidence/fixq-preflight-g1-20261129.md:11): "G1.3 | NOT_MET | Nothing buildable. Gap: OWNER dispositions 126 PENDING cells with signed receipts."
Proof: `grep -nF -- 'G1.3 | NOT_MET | Nothing buildable. Gap: OWNER dispositions 126 PENDING cells with signed receipts.' /Users/milto/Projects/BrightPath-runtime/work/w-fixq-preflight-g1-1128/docs/evidence/fixq-preflight-g1-20261129.md`
```
11:G1.3 | NOT_MET | Nothing buildable. Gap: OWNER dispositions 126 PENDING cells with signed receipts. | NOT_MET
```
RESULT: MATCH at the stated line

Quote (docs/product/receipts/profile-r1/RG-A2.md:23): "A cell is listed as covered only when both independent records place it in this group"
Proof: `grep -nF -- 'A cell is listed as covered only when both independent records place it in this group' docs/product/receipts/profile-r1/RG-A2.md`
```
23:Membership rule. E:110: Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. A cell is listed as covered only when both independent records place it in this group: the reconciliation `cells[]` has `first_record` and `k14` both equal to `N/A:RG-A2`.
```
RESULT: MATCH at the stated line

Quote (docs/product/receipts/profile-r1/RG-A2.md:42): "the second record disputes a group's membership"
Proof: `grep -nF -- 'the second record disputes a group'"'"'s membership' docs/product/receipts/profile-r1/RG-A2.md`
```
42:Decided, E:112 (quoted clauses): "the second record disputes a group's membership".
```
RESULT: MATCH at the stated line

Quote (docs/product/receipts/profile-r1/RG-A2.md:19): "Milton Adina (accountable product owner)."
Proof: `grep -nF -- 'Milton Adina (accountable product owner).' docs/product/receipts/profile-r1/RG-A2.md`
```
19:Milton Adina (accountable product owner). E:110: "reason, approver Milton Adina, evidence, re-open condition".
```
RESULT: MATCH at the stated line

Quote (docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md:20): "The legacy-credential control is N/A by construction (J-C05); the BFF control is kept."
Proof: `grep -nF -- 'The legacy-credential control is N/A by construction (J-C05); the BFF control is kept.' docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md`
```
20:| O-10 | F02 controls | **Accept the reversal.** The legacy-credential control is N/A by construction (J-C05); the BFF control is kept. |
```
RESULT: MATCH at the stated line

Quote (docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md:487): "NOT_MAPPED (OPEN-4)"
Proof: `grep -nF -- 'NOT_MAPPED (OPEN-4)' docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md`
```
487:- Row 44 `BP-AUDIT-WRITE-001`: NOT_MAPPED (OPEN-4). No route performs the audit
```
RESULT: MATCH at the stated line

Quote (docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:3): "- **Status:** Proposed."
Proof: `grep -nF -- '- **Status:** Proposed.' docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`
```
3:- **Status:** Proposed. This is an implementation contract, not evidence that
```
RESULT: MATCH at the stated line

Quote (docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:47): "**DECIDED**, Option A: local counsel in the school's jurisdiction"
Proof: `grep -nF -- '**DECIDED**, Option A: local counsel in the school'"'"'s jurisdiction' docs/product/owner-decisions/OWNER_DECISION_QUEUE.md`
```
47:| 2 | [LB-08](LB-08-LEGAL-PRIVACY.md) (`OWNER-LEGAL-001`) | Engage counsel for the legal matrix, DPO duties, agreement and notices? Interim: pause the live contact form? | Local counsel in the school's jurisdiction, engaged the week LB-04 is answered. Interim: pause the form now and point the calls to action at the listed email address (Option A) | Real data anywhere, privacy notice and terms, 
```
RESULT: MATCH at the stated line

Quote (docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:60): "**DECIDED**, Option A: operational signals and scrubbed backend errors only"
Proof: `grep -nF -- '**DECIDED**, Option A: operational signals and scrubbed backend errors only' docs/product/owner-decisions/OWNER_DECISION_QUEUE.md`
```
60:| 15 | [LB-26](LB-26-TELEMETRY.md) (`OWNER-TELEMETRY-001`) | Which telemetry may leave? | Operational signals and scrubbed backend errors only; PostHog and portal Sentry off | Portal configuration, CSP, LB-08 list | Before LB-30 | **DECIDED**, Option A: operational signals and scrubbed backend errors only; portal Sentry, PostHog and replay off; the web-vitals beacon removed; no client IP in pro
```
RESULT: MATCH at the stated line

Quote (docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md:566): "the manual-rights branch remains a planning assumption, not a legal conclusion"
Proof: `grep -nF -- 'the manual-rights branch remains a planning assumption, not a legal conclusion' docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`
```
566:**Resolution (governs).** Carve the two cells out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (11-13) and before PROFILE-R2 (11-20), or move PROFILE-R1's latest date to 11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation; the manual-rights branch remains a planning assumption, not a legal conclusion.
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json:18141): ""reason": "a scrubbed error event carries no school-local date or money""
Proof: `grep -nF -- '"reason": "a scrubbed error event carries no school-local date or money"' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`
```
18141:   "reason": "a scrubbed error event carries no school-local date or money",
24972:   "reason": "a scrubbed error event carries no school-local date or money",
```
RESULT: MATCH at the stated line

Quote (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json:24974): ""reopen_if": "event fields change""
Proof: `grep -nF -- '"reopen_if": "event fields change"' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`
```
24974:   "reopen_if": "event fields change",
```
RESULT: MATCH at the stated line

Quote check summary: 23 of 23 quotes matched at the stated line.

## 4. Other facts used in the sheet, with the command that shows them

Command: `grep -c "^| [0-9]" docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md`
```
126
```

Command: `grep -c "| APPLIES |$" docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md`
```
126
```

Command: `grep -c "| N/A |$" docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md`
```
0
```

Command: `git status --short`
```
?? docs/evidence/fixq-pending-cells-126-20261129.md
?? docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md
```

The two counts above are the sheet table: 126 rows, all APPLIES, none N/A. `git status --short` at generation time lists only the new documents; no register, receipt, ADR or code file is edited.

## 5. What I did not verify

- I did not re-run `k14-tools/reconcile.py --check`. The erratum `docs/product/receipts/profile-r1/ERRATA-2026-11-25.md` says it reports drift in input digests only, with no cell outcome changed.
- I did not read the per-cell wording of every acceptance criterion in the 29 controls. Reasons in the sheet rest on the two records and the receipts, not on a fresh semantic review.
- The group receipts cited are signed; I read RG-A2 fully and relied on the first record JSON for the reasons and evidence of the others.
