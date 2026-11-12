# Country, journey and device evidence records

Feature 11 (Evidenced Country Profiles), rows FR-001, FR-002, FR-003, FR-008
and US-11.1. Spec: `features/feature-11-country-profiles.md` (Key Entities,
API Requirements, Documentation & Support).

Country, journey and device assumptions stay **falsifiable** until a
representative cohort supports them. These records are the evidence. They are
version-controlled repository documents reviewed by the owner. There is **no
write endpoint** for them: the product validates their structure and refuses
to cite incomplete evidence, but it does not produce research.

Nothing in this directory enables a country, language, provider or release.
`ENABLED` is not a state of any record here. Only the signed release profile
(ADR-007, still PROPOSED) can admit an operation.

## What is here

| Path | What it is |
|------|------------|
| `README.md` | This template and the field rules. |
| `examples/*.example.json` | One **non-evidential** template per record kind. They contain no real school, person, cohort or measurement data and can never be cited. |
| `<kind>/<id>.json` (when they exist) | Real evidence records, one file per record, added through a reviewed pull request. |

There are no evidential records yet. Every claim that depends on one stays
unavailable until a record exists, passes the validator and is approved.

## Validation

`backend/src/common/country-profiles/evidence-records.cli.ts` loads every
`*.json` file under this directory (recursively). It dispatches each record by
`kind` to the existing pure validator in `backend/src/common/country-profiles/`,
prints each failing rule id as `FAIL <path> <RULE>`, and exits non-zero when
any record is invalid.

```bash
cd backend && npx ts-node src/common/country-profiles/evidence-records.cli.ts
# or against another checkout:
cd backend && npx ts-node src/common/country-profiles/evidence-records.cli.ts --dir ../docs/product/country-evidence
```

> The runner is **not yet a registered CI gate**. A new gate in
> `scripts/ci-local-gates.sh` needs a reserved `INV-*` clause first (gate
> `[41]`: no gate without a clause). Until then the runner is a manual check.

Exit codes: `0` every record valid, `1` at least one failing rule, `2` usage
error.

## The envelope (`bp.country-evidence.v1`)

Every record file is one JSON object:

| Field | Required | Meaning |
|-------|----------|---------|
| `schema` | yes | Always `bp.country-evidence.v1`. |
| `kind` | yes | `RESEARCH_RECORD`, `JOURNEY_STUDY`, `DEVICE_ENVELOPE`, `TARGET_PROFILE_PROPOSAL` or `PROFILE_RECOVERY_EXERCISE`. |
| `id` | yes | Lower-case kebab id, unique across the directory. |
| `evidential` | yes | `true` only for a real, complete, approved record. `false` for a template or example. |
| `status` | yes | `PROPOSAL`, `EVIDENCED` or `RETIRED`. `ENABLED` is always refused. A non-evidential record must be `PROPOSAL`. |
| `non_evidential_notice` | when `evidential` is `false` | A plain sentence saying the record is not evidence. |
| `claim_scope` | `RESEARCH_RECORD` only | The claim the record is offered for: `{ "scope": "CONTINENTAL" }`, `{ "scope": "MULTI_COUNTRY", "country_codes": [...] }` (two or more) or `{ "scope": "SINGLE_COUNTRY", "country_codes": ["XX"] }`. |
| `record` | yes | The record itself, described below. |

An **evidential** record must pass its validator with zero refusals. A
**non-evidential** record reports its refusals as `INFO` only, but these rules
fail for every record:

- an `ENABLED` label anywhere it is checked (`ENVELOPE.ENABLED_LABEL_REFUSED`,
  `TARGET_PROFILE_PROPOSAL.PROPOSAL_LABELLED_ENABLED`);
- an email-shaped or phone-shaped value (`ENVELOPE.EMAIL_SHAPED_VALUE`,
  `ENVELOPE.PHONE_SHAPED_VALUE`);
- identifying participant fields or non-pseudonymous participant references in
  a journey study;
- a malformed envelope, a duplicate id, a symbolic link or an oversized file.

## Research record (`RESEARCH_RECORD`, FR-001)

A research record speaks **only for its actual cohort**. It must state every
cohort field below:

| Field | Required content |
|-------|------------------|
| `cohort.label` | The named cohort, for example "rural public primary teachers in one district". |
| `cohort.country_codes` | ISO 3166-1 alpha-2 codes of the countries the participants came from. These must come from the closed African catalogue. They must cover every country in `claim_scope`. |
| `recruitment` | How participants were found and invited, who was excluded and why, and any incentive. |
| `setting` | Where and when sessions ran: institution type, rural or urban, connectivity and power. |
| `devices` | The device classes participants actually used. |
| `languages` | The languages the sessions ran in. |
| `method` | The method and protocol. |
| `limitations` | What this cohort cannot speak for. Must not be empty: every cohort has limits. |
| `conflicts` | Declared conflicts of interest. An empty list means "none declared". Omitting the field is refused. |
| `approver` | The role of the reviewer who approved the record. |
| `dated_at` | ISO-8601 date of the research. |
| `source_kind` | `FIELD_OBSERVATION`, `STRUCTURED_INTERVIEWS`, `USABILITY_STUDY`, `STRUCTURED_SURVEY` or `DIARY_STUDY`. |

These sources can never be representative evidence:

- `GENERATED_PERSONA`;
- `SINGLE_URBAN_ANECDOTE`;
- `VENDOR_BLOG`.

They are refused for any claim scope. For a continental or multi-country
claim, the rule is `RESEARCH_RECORD.WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM`.

## Journey study (`JOURNEY_STUDY`, FR-003)

| Field | Required content |
|-------|------------------|
| `journey` | `TEACHER`, `GUARDIAN`, `LEARNER` or `ADMINISTRATOR`. |
| `consent_ref` | A reference to the consent protocol, which is stored outside this repository. |
| `observations[]` | `{ id, participant_ref, text, contradicts_specification, spec_change_ref?, ui_change? }`. `participant_ref` is a pseudonymous code such as `T07`. Never write a name, phone number, email, address or national identifier. |
| `failures[]` | `{ observation_id, description, recovered }`. If no failure was observed, use an honest empty list. Omitting the field is refused. |
| `triggered_spec_changes[]` | `{ ref, kind: SPECIFICATION or ACCEPTANCE_CRITERION, reviewed_at }`. |

An observation that contradicts the reviewed specification must name a
specification or acceptance-criterion change. Any `ui_change` must be dated
**after** that change was reviewed. Contradictory evidence changes the
specification before it changes the UI.

## Device envelope (`DEVICE_ENVELOPE`, FR-002)

| Field | Required content |
|-------|------------------|
| `device` | `{ model, ram_gb (at most 3), obtainable_in_country: true, country_code }`. This is the selected low-end phone, bought new in the school's country. |
| `network_profile` | `{ label, rtt_ms, downlink_kbps, uplink_kbps }` measured values. It must be no better than Lighthouse Slow 4G (RTT at least 150 ms, downlink at most 1638.4 kbit/s, uplink at most 675 kbit/s). A label alone is not evidence. |
| `thresholds[]` | One `{ dimension, limit, unit }` for each of `STARTUP`, `INTERACTION`, `MEMORY`, `STORAGE`, `BATTERY` and `SYNC`. |
| `measurements[]` | Measured results `{ dimension, value, unit, device_model, network, evidence_ref }` on the selected device under that network, one for every dimension. |
| `image_bound_kb` | The image size bound. |
| `background_denied_run` | `{ device_model, background_work_denied: true, foreground_recovery_passed: true, evidence_ref }`. |

A budget is frozen only when every dimension was measured.

## Target profile proposal (`TARGET_PROFILE_PROPOSAL`, FR-008)

| Field | Required content |
|-------|------------------|
| `country_code` | An ISO 3166-1 alpha-2 code from the closed African catalogue. |
| `cohort_label` | The cohort the test target is designed for. |
| `research_refs[]` | `<repository path>@sha256:<64 hex>` references to **evidential, valid** research records in this directory. The runner checks that each file exists and that its bytes match the digest. |
| `approver`, `approved_at` | The approving role and the ISO-8601 approval date. |
| `status` | Always `PROPOSAL`. `ENABLED` is refused. |

A proposal needs no built artifact. It **never** satisfies runtime release
admission.

## Profile recovery exercise (`PROFILE_RECOVERY_EXERCISE`, FR-007)

A compromise or game-day exercise (BP-RELEASE-AC-010) is repository
evidence, never a tenant row. The runner validates it with
`backend/src/common/release-recovery/recovery-exercise.validator.ts`.

| Field | Required content |
|-------|------------------|
| `exercise_id`, `profile_id` | Opaque identifiers of the exercise and the release profile under test. |
| `started_at`, `completed_at` | ISO-8601 instants; completion is not before the start. |
| `failures_introduced[]` | Every release failure: `SUSPENSION`, `EMERGENCY_DISABLE`, `MANIFEST_OR_KEY_COMPROMISE`, `CORRUPT_CATALOGUE`, `PARTIAL_DEPLOYMENT`, `MIGRATION_FAILURE`, `CONFIGURATION_DRIFT`, `LOST_ACTIVATION_RESPONSE`, `CONTROL_PLANE_OUTAGE`. |
| `phases` | `DETECTION`, `EMERGENCY_SUSPENSION`, `LEAST_PRIVILEGE_RECONCILIATION`, `KEY_CATALOGUE_REPAIR`, `KNOWN_GOOD_RECOVERY`, `USER_OPERATOR_NOTICE`, `RESTORATION`, each `{ completed_at, receipt_id }`, in that order. A phase without a receipt fails. |
| `approved_operations[]`, `operations_enabled_during[]`, `operations_enabled_after[]` | Nothing outside the approved set may be enabled at any point. |
| `business_history`, `audit_history` | `{ before, after }` counts; `after` may never be lower. |
| `user_notice_sent`, `operator_notice_sent` | Both `true`. |
| `control_plane_observations[]` | At least one non-`REACHABLE` observation, every one reported `UNHEALTHY`. |

## Privacy

Records contain no personal data of participants. Observations must be
consent-safe and de-identified. Raw notes, recordings and consent forms stay
outside the repository under the research owner's custody. Evidence records
are repository artifacts, not tenant rows.
