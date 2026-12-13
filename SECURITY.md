# Security Policy

## Reporting a vulnerability

Report security issues privately to security@brightpath.education. This is the existing contact published in `apps/portal/public/.well-known/security.txt`. Do not open a public issue containing vulnerability details or credentials.

Include the affected surface and version or commit, reproduction steps, expected and observed behaviour, and a description of impact. Use synthetic data where possible. Do not send live tokens, private keys, passwords or personal learner records. Coordinate sensitive evidence transfer with the team before sharing it.

Please allow time for investigation and remediation before public disclosure. Ask whether you wish to be credited or remain anonymous. This policy does not promise a reward or a fixed response deadline.

## Supported versions and release scope

The local git tag inventory reviewed for this record contains archive tags and `pre-audit-baseline`, not a numbered product release. `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` is explicitly DRAFT, unapproved and NOT_LISTED; it does not enable a release. No supported numbered product release is established by those records. Package versions, development branches and archive tags are not a security-support commitment.

A supported release must name the approved release profile and exact artifact under `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`. Report issues against the exact artifact or commit you used; this policy does not imply that all countries, institution types, surfaces or catalogued journeys are available.

## Verification status

Security evidence for item 46 is internally verified, not independently verified. This is the owner's closure basis for the evidence pack, not an independent audit, penetration-test completion, ASVS certification, legal-compliance declaration or release approval. Source mappings distinguish controls, partial evidence, missing controls and applicability assessments; they do not establish deployed protection or fresh passing receipts for every referenced test.

The evidence pack consists of:

- [ASVS 5.0 Level 2 mapping](docs/security/ASVS_L2_MAPPING.md): every level 1 and 2 requirement, internal status and concrete evidence references.
- [WSTG v4.2 test map](docs/security/WSTG_TEST_MAP.md): each unique case id, focused repository checks and uncovered procedures.
- [Required key custody](docs/security/KEY_CUSTODY.md): required signing, web-session, native-session and offline-key boundaries, with explicit evidence limits and the recorded historical agent-signing exception.
- [Secret history scan](docs/security/SECRET_HISTORY_SCAN.md): the retained internal scan record, classification and unresolved rotation/revocation limitations.

No Snyk upload or history scrub is authorized by this pack. Its history scan is not evidence that historical credentials have been revoked or rotated. Independent review, target-bound scans, provider configuration and human/device custody evidence remain separate work.
