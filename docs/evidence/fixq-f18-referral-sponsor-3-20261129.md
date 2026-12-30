# F18 referral and sponsor, third pass (2026-11-29)

Scope cut by the CTO: items 1 and 2 only. Items 3 (link revocation) and 4 (committed database test)
go to the next pull request: no role holds finance.plan.referral.read or the link capability today.

## Item 1 (medium): every disclosed credit is audited
- Still true on this tree: yes (aid-sponsor-credits.service.ts wrote one fact, resource_id = rows[0].id).
- Clause: INV-SEC-010 (an audit write failure fails the operation, cited by INV-TRUTH-036 and INV-AUTHZ-038)
  and the FR-004 disclosure audit. No clause says "one fact per disclosed record": NEW-CLAUSE text:
  "A read that discloses records to a non-owner MUST write, before returning, an audit fact that names
  every disclosed record; if the write fails the read fails." No clause id added.
- Convention used: one fact per disclosed credit (the module's audit helper has a single resource_id
  field, no id-list field), written with one createMany (one statement: whole page audited or the read fails).
  New helper writeFinanceAdjustmentsReadAudits; the single-id helper is unchanged (the referral read
  discloses one record, so it has no sibling defect). Sweep: no other caller of the read audit discloses a page.
- Test: f18-row-proofs-us18.7.spec.ts "a page of three credits audits all three, and a failed audit write
  fails the read" plus the old single-fact test updated (it enshrined the gap); fixture gained createMany and failAudit.
- Wire shape change: none.

## Item 2 (low): a create replay returns the first answer
- Still true: yes (holds() ran before commitOnce's replay lookup).
- Clause: durable idempotency, a replay returns the committed fact (commitOnce contract, INV-FIN idempotency
  rows); no new clause needed.
- Fix: the capability check moved into commitOnce's new-write step. Same actor, intent and body replays the
  referral; another actor or body stays FINANCE_INTENT_REUSED; a new intent is still refused as Not found.
  Reading taken: the recipient-differs and catalogue-authority checks stay before the replay (both depend
  only on the request, so a replay of a committed create passes them).
- Sweep: revoke has no capability check; no sibling.
- Wire shape change: none.

## Item 5 (record only, CTO decisions)
- student_id stays in the referral disclosure (the minimum a referral needs; no name, family or balance).
- Two referrals on one plan and recipient are allowed; each is revoked on its own.
- The new sponsor and referral paths reach backend/openapi.json at the CTO's regeneration.

## Not run
- scripts/semgrep-invariants-ratchet.sh timed out twice at the tool limit on this loaded host; not verified here.
