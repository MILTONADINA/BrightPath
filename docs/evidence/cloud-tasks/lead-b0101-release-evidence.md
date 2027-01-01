# b0101 release-evidence: Finish J200: recording and reading release evidence (J200)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-release-evidence`. Report `docs/evidence/cloud-reports/b0101-release-evidence-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: the record service, the append-only table and the read are on dev (backend/src/security/release-evidence, backend/src/auth/security-release-evidence.service.ts). Your branch also holds the finished job codex-research-catalogue-1231.

## The task
Spec: features/feature-80 FR-023, FR-024 and FR-025 (BP-BLUEPRINT-0430-001). Read them first.
a. Producer: release-evidence.module.ts:21 binds RefusingReleaseEvidenceProducerAuthority. Bind instead an authority that admits a platform operator who holds the duty security.release_evidence.record: the verified signed operator roster names the duty for this person AND a live platform_operator grant exists, in the form of operatorRefusal in backend/src/auth/role-grants/authority-source.operator.helper.ts, plus a fresh second factor. No role label, request field or configuration switch makes a producer. The release pipeline's own identity stays refused.
b. Reader: the entry security.release_evidence.read in backend/src/common/capabilities/security-keys-supply-chain.capabilities.ts is an empty list. Read by the duty security.release_evidence.read in the same form. The three security.keys.* entries stay exactly as they are: empty and refusing.
c. Menu entry for a holder to apps/portal/src/pages/platform/security-posture, with the evidence in pages and a form to record evidence or a correction that names the record it supersedes. A record needs a published release manifest: the form offers the published ones to pick; with none, it says so and cannot send. Do not publish or fake a manifest and leave UnavailableReleaseAncestryFacts bound.
