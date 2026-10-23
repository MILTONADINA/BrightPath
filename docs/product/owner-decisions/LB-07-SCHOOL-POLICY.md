# LB-07 — School policy values for the enabled journeys

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-07; `PRODUCT_SPEC.md` rows `OWNER-ACADEMIC-001`, `OWNER-ATTENDANCE-001`, `OWNER-FINANCE-001`, `OWNER-COMMS-001` |
| Accountable | The owner together with the named school's competent authorities: principal, finance lead and safeguarding lead. **Not owner-alone** |
| Status | OPEN; needs LB-04 first |
| Unblocks | School journeys (LB-22) and finance (LB-23); the policy versions that profile list A rows 15-42 bind to |

## Question

Which written school policies, at which versions, govern attendance, grades and
fees for the first school? BrightPath encodes the school's rules; it must not
invent them (two-team D1 boundary record: "no institution scale, quorum or
rounding rule is invented").

## Questions for the school

**Academic.** Year and term dates. Levels, classes and subjects. Which staff
teach which subject and class. The grading scale (marks, percentages or
letters), weights, rounding and pass marks. The review stages a grade passes
through before it is official, who approves, and whether a teacher may approve
their own grades. How a published grade is corrected or withdrawn. Whether an
appeal procedure exists (who may appeal, by when, who decides).

**Attendance.** Which registers are taken (one morning register, per lesson, or
both). The statuses (for example present, absent, late, excused). Whether every
learner must be marked before a register is saved. Whether "mark all remaining
as present" is allowed (recommended: no). Who may correct a saved register,
within what time, and with what reason. Which statuses count as attended in
reports.

**Fees.** Fee items, amounts, currency and due dates. When invoices are issued.
Who prepares invoices and records payments, and who approves. Accepted payment
methods (cash, bank transfer, cheque). Receipt numbering. How a payment is
allocated across invoices. Who approves corrections and reversals. How refunds
and discounts are handled during the pilot. Any tax on fees.

**Communication.** None in the first release (messaging is disabled). Confirm.

## Options

| Option | Consequence | Date effect |
| --- | --- | --- |
| **A. Encode the school's existing written policies** | Each becomes a versioned policy configuration the school signs off | Paced by how quickly the school supplies documents |
| B. BrightPath drafts defaults for the school to accept | Faster on paper, but it invents policy that the specification forbids engineers to choose | Not acceptable as the source of truth |
| C. Fallback: release attendance and fees first, grades later | List A loses rows 29-35 until the assessment policy is ready; the owner approves the narrower list | Shortens the path if the assessment policy is the slow item |

## Recommendation

**Option A**, with C as the fallback if the assessment policy is not ready when
LB-22 starts. Ask for the documents the day LB-04 is answered.

## Until decided

Each dependent operation stays disabled, as its `OWNER-*` row states. There is
no default-present attendance and no assumed grading scale.

## Evidence

- `PRODUCT_SPEC.md` section 11, rows `OWNER-ACADEMIC-001`, `OWNER-ATTENDANCE-001`,
  `OWNER-FINANCE-001`, `OWNER-COMMS-001`; section 7.2.1 and 7.3.1 row tables.
- `docs/architecture/specs/UX_SPEC.md` section 11 (owner-gated items).
- Two-team D1 owner-decision boundary record (private handoff,
  `two-team-d1-owner-decisions-v1/SUMMARY.md`): the academic and attendance
  choices remain real decisions.

## How to answer

"Use the school's policies (A); the school's contact for policy is _name_", or
"A, with fallback C".
