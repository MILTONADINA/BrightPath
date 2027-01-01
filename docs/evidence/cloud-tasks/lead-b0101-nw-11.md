# Cloud builder: the missing code of these roadmap items
BASE branch: dev. Deliver branch: feature/cloud-b0101-nw-11. Commit and push after each item; no pull request.
Earlier work: dev already holds most of these items' code; check first that a listed part is still missing, and build only that. Billing finish and institution finish are built by others (feature/cloud-b0101-billing-finish, feature/cloud-b0101-institution-finish).
Rules: spec in features/ first. No edits to gates, checkers, allowlists, baselines or CI; no weakened test; no applicability cell set to APPLIES; a new operation cites its own pending id and is on no release list. A part that needs an owner, a live account or a key: build up to it, switched off, and name it. The repository is public: no secret or personal data anywhere.
Report file: docs/evidence/cloud-tasks/report-b0101-nw-11.md, one line per item: done or what is left, with the test result and commit.

## J153 — [needs_architecture] Supply the governed tertiary_section_policies lifecycle
- missing: No writer or lifecycle routes (draft/publish/withdraw or record) for tertiary_section_policies: nothing in backend/src inserts it; only read at backend/src/university/university-section-allocation.helper.ts:77
- missing: No portal screen and menu entry for tertiary_section_policies

## J154 — [needs_architecture] Supply the governed tertiary_browse_policies lifecycle
- missing: No writer or lifecycle routes (draft/publish/withdraw or record) for tertiary_browse_policies: nothing in backend/src inserts it; only read at backend/src/university/university-offering-browse.service.ts:93
- missing: No portal screen and menu entry for tertiary_browse_policies

## J155 — [needs_architecture] Supply the governed tertiary_achievement_evidence lifecycle
- missing: No writer or lifecycle routes (draft/publish/withdraw or record) for tertiary_achievement_evidence: nothing in backend/src inserts it; only read at backend/src/university/university-catalogue-reads.helper.ts:200
- missing: No portal screen and menu entry for tertiary_achievement_evidence

## J156 — [needs_architecture] Supply the governed tertiary_prerequisite_waivers lifecycle
- missing: No writer or lifecycle routes (draft/publish/withdraw or record) for tertiary_prerequisite_waivers: nothing in backend/src inserts it; only read at backend/src/university/university-prerequisite-evaluation.helper.ts:113
- missing: No portal screen and menu entry for tertiary_prerequisite_waivers
- missing: No second-person approve act (WIRE_PREREQUISITE) or screen for it

## J157 — [needs_architecture] Supply the governed tertiary_waitlist_policies lifecycle
- missing: No writer or lifecycle routes (draft/publish/withdraw or record) for tertiary_waitlist_policies: nothing in backend/src inserts it; only read at backend/src/university/university-waitlist.helper.ts:45
- missing: No portal screen and menu entry for tertiary_waitlist_policies

## J160 — [needs_architecture] Supply the governed competency_rule_versions lifecycle
- missing: No HTTP route submits/approves a competency_rule_versions publication: publishCompetencyRule is reached only through TvetGovernedProducersService, whose only controllers are assessor-qualification and placement-record (backend/src/tvet/competency/tvet-producer-effect.helper.ts:21)
- missing: No portal screen to draft and publish a competency rule version

## J161 — [needs_owner] Supply the governed competency_assessor_qualifications lifecycle
- missing: No portal screen or menu entry calls tvet/assessor-qualification-requests; TvetGovernedPage mounts only PlacementRecordTab (apps/portal/src/pages/tvet/governed/TvetGovernedPage.tsx:18)

## J162 — [needs_architecture] Supply the governed competency_outcome_invalidations lifecycle
- missing: No HTTP route submits/approves a competency_outcome_invalidations record: effect exists at backend/src/tvet/competency/tvet-producer-effect.helper.ts:63 but no controller reaches it
- missing: No portal screen for it
