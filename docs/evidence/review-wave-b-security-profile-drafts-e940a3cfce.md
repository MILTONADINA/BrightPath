# Re-review: `security_profile_version_drafts` after the column change

Date: 2026-12-23 05:27 CST. Head: `e940a3cfce` (`origin/fix/wave-b-security-profile-parameters-20261223`), compared with `ed5f5cb057`. Reviewer: the P1#56 journey agent, who wrote the first review and none of this code. Fetched into the staging checkout's refs only; read through `git show` / `git diff`. No test was run (load 72-74, over the limit of 60).

## Verdict: REVIEWED-OK

The condition from the first review still applies: it holds while the platform operator port refuses everyone. The controller still has no operator guard of its own.

## 1. Class, row security, grants: unchanged

The migration diff touches the header's restore note, adds the function, and swaps the `parameters` column for six columns and one constraint. Row security, the deny policy, the revokes and the append-only triggers are unchanged. The migration is not on `origin/dev`, so editing it in place is safe.

## 2. What the six columns can hold

- `range_settings`, `allowed_settings`: only the 16 catalogue names; no overlap between the two; no range twice.
- `range_minimums`, `range_maximums`, `allowed_values`: integers of 0 or more, no NULLs, matching lengths, at most 32 allowed values per setting.
- `required_provider_features`: at most 32 names of 1-64 characters from `[A-Za-z0-9_.-]`.

Free text is gone. **"Cannot hold a secret or tenant data" is slightly too strong:** a 64-character name in that alphabet fits many API keys and tenant slugs, if an operator types one. It is a much smaller opening than the neighbouring `reason` (500 characters of free text), which the class already allows. A closed list of feature names would remove it.

Correction to my first report: the catalogue has 16 settings, not 17.

## 3. The constraint function

`bpa_security_profile_parameters_valid` is `LANGUAGE sql IMMUTABLE`, `SET search_path = ''`. It reads no table: only its arguments, array operators, `unnest`, `count` and a regular expression, so IMMUTABLE is true of it. `REVOKE ALL … FROM PUBLIC, anon, authenticated`, then `GRANT EXECUTE … TO service_role` (the owner also has it).

The assertion exists and is real: `security-governance-persistence.repo-contract.test.ts`, "only the backend role may run the bounds check", asks `has_function_privilege` for `anon`, `authenticated` and `service_role` on a PGlite database holding the whole migration chain, and expects false, false, true. It does not perform an insert as `service_role`; the insert tests run as the database's default test role.

The setting names are repeated in SQL. A setting added only to `SECURITY_PARAMETER_KEYS` would fail the repo-contract test that drafts every key, which is the right direction.

## 4. Writers and limits

The only writer is still the lifecycle service (`security-profile-lifecycle.service.ts`, `draft`); the publish helper only reads. No script or deploy file names the table.

Both refusals, at both layers, are present in code and in specs (read, not run):

| Case | Request / service | Database |
|---|---|---|
| list too long (33 names, 33 values) | DTO `withinProfileSizeLimits` (400); `parseBoundedProfileParameters` (422) | constraint; repo-contract "refuses 33 …" |
| entry too long (65 characters) | DTO (400); service regex (422) | constraint; repo-contract "name of 65 characters" |

## 5. Publications

Table unchanged. `weakened_settings` is computed (`security-profile-strength.helper.ts`): setting names, `evidence_max_age_seconds`, and `provider_feature:<name>` for names taken from the version already in force. It copies nothing from a draft's free text. One limit on that: the version in force lives in the older `security_profile_versions`, whose JSON is not bounded by this change, so a long name inserted there by hand earlier could be copied. The publication's own `reason` is free text, as before. Publication now writes `security_profile_versions.parameters` rebuilt from the columns, not the request's raw object, which is tighter than before.

## Earlier follow-ups

1. Unregistered JSON column: **closed**. The table and its Prisma model have no JSON column. Gate [72] was not run.
2. Unrestricted strings: **closed** for values (numbers only) and length-limited for feature names, not a closed list.
3-5 (route-level operator guard, allowlist path scope and localhost, `docs/database-schema.md` declaration): unchanged and still open.

## Not determined

- No spec or migration was executed by me, and gates [72] and [73] were not run.
- The database role the deployed backend connects with; `service_role` is what the project documents.
