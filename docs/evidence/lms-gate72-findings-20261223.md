# LMS gate [72] findings: keys each JSON writer stores

For the LMS builder. Lines refer to `backend/src/lms/` at head `03d91f4a16`
(branch `feature/q-lms-20261223`). Forbidden classes: an id (snake_case or
camelCase), a state, a currency, a queried key. No writer below stores a
currency, and no migration or LMS source filters the database on a key inside
any of the three columns.

## `lms_access_policy_versions.values`

Writer: `access-grants/access-policy.service.ts:109`, value set at `:114`
(`{ ...input.values }`).

| Key | Declared at | Forbidden class |
|-----|-------------|-----------------|
| `purposes` | `access-grants/access-policy.service.ts:24`, DTO `access-grants/lms-access.dto.ts:50` | none |
| `projections` | same | none |
| `accommodationRules` | same, DTO `:67` | none |

## `lms_governance_versions.values`

Writer: `governance/lms-governance-store.service.ts:59`, value set at
`governance/lms-governance.service.ts:152` (`source.values`).
`governance/lms-governance-validation.helper.ts:99` allows only the top key
`entries` (a withdrawn version stores `{}`); the entry keys are the list at
`:64-91`.

| Family | Keys in each entry | Forbidden class |
|--------|--------------------|-----------------|
| all | `entries` | none |
| `lms_capability_profile` (no school route publishes it) | `capability`, `outcome_id`, `operation_id`, `guardian_reads_enabled`, `guardian_operation_id` | id: `outcome_id`, `operation_id`, `guardian_operation_id` |
| `lms_external_resource_registry` | `host`, `path_prefix`, `allow_subdomains`, `redirect_policy`, `tracking_params_allowed`, `age_safety_status`, `accessibility_status`, `link_status`, `link_checked_at`, `alternative_url` | state: `age_safety_status`, `accessibility_status`, `link_status` |
| `lms_transfer_limits` | `category`, `limit_bytes`, `resumable_approved`, `evidence_ref`, `resumable_evidence_ref` | none by name |

## `lms_governed_records.payload`

Writers: `governed-records/lms-governed-records.service.ts:75` (draft) and
`:127` (publication), both through
`governed-records/lms-governed-records.store.ts:105`. Keys are built by
`normalize`, `governed-records/lms-governed-projections.helper.ts:37`.

| Family | Keys | Forbidden class |
|--------|------|-----------------|
| `discussion-holds` (`:46`) | `contributionId`, `holdRef` | id (camelCase): `contributionId` |
| `discussion-retention` (`:67`) | `planKey`, `policyRef`, `items[].kind`, `items[].contributionId` | id (camelCase): `items[].contributionId` |
| `offline-quiz-proofs` | `profileId`, `proofKind`, `receiptRef` | id (camelCase): `profileId` |
