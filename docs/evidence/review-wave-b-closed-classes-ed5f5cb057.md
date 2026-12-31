# Independent review: four closed-class tables, wiring wave b

Date: 2026-12-23 04:48 CST. Commit reviewed: `ed5f5cb0575cb7ee1f45cd063ebd544d36193d60` (`feature/b86-wave-b-20261222`). Reviewer: the P1#56 journey agent, who wrote none of this code. Read-only through `git show` / `git grep` at that commit; nothing executed, nothing changed.

## Verdicts

| Table | Declared class | Verdict |
|---|---|---|
| `security_profile_version_drafts` | `CONTROL_PLANE` | REVIEWED-OK (follow-ups 1 and 2) |
| `security_profile_version_publications` | `CONTROL_PLANE` | REVIEWED-OK |
| `redirect_allowlist_version_drafts` | `CONTROL_PLANE` | REVIEWED-OK |
| `redirect_allowlist_version_publications` | `CONTROL_PLANE` | REVIEWED-OK |

These hold while the operator port refuses everyone (see "Authorization"). Review again when a real `PLATFORM_OPERATORS` is bound: the route stack has no operator guard of its own.

## Platform-wide?

Yes, all four. No table has a tenant or school column or a foreign key into tenant data (migrations `20261223002002` and `…002003`), and no input DTO carries one: a profile draft takes `profile_id`, `parameters`, evidence age and reason; an allowlist draft takes `surface`, `origins` and reason. A profile is bound per deployment (`bindingFromEnv`), an allowlist per surface.

## Readers and writers (`backend/src`, non-test)

`security_profile_version_drafts` (`session-custody/`)
- write: `security-profile-lifecycle.service.ts:79`
- read: same `:72` (by `intent_id`), `:133`, `:137` (list by `profile_id`); `security-profile-publish.helper.ts:110` (by URL draft id)

`security_profile_version_publications`
- write: `security-profile-publish.helper.ts:161`
- read: same `:95` alias (by `intent_id`, `draft_id`), `:120`

`redirect_allowlist_version_drafts` (`security-content/`)
- write: `redirect-allowlist-lifecycle.service.ts:83`
- read: same `:72`, `:135`, `:139`; `redirect-allowlist-publish.helper.ts:50`; `redirect-allowlist-published.service.ts:25`

`redirect_allowlist_version_publications`
- write: `redirect-allowlist-publish.helper.ts:72`
- read: same `:38` alias, `:61`, `:66`; `redirect-allowlist-lifecycle.service.ts:79`, `:157`, `:161`; `redirect-allowlist-published.service.ts:20`

The last two readers in `published.service` also serve the live redirect check (`redirect-allowlist.service.ts:42`), which takes the surface from code.

## Scope is server-derived

No caller supplies a tenant or school. Callers do choose a platform record: the URL draft id, `profile_id`, `surface`, a page cursor (looked up inside the same `profile_id` or `surface`) and `intent_id`. A reused `intent_id` replays only when the stored digest matches, and the digest includes the actor; otherwise it is refused. The actor comes from the token.

## Authorization

Both controllers are `@UseGuards(SupabaseGuard)` only (`platform/security-profiles`, `platform/redirect-allowlist`), so any signed-in principal of any tenant reaches the service. The service then requires the operator port (`requirePlatformOperator`, `governed-record.helper.ts`; readers need draft or approve). Both modules bind `REFUSING_PLATFORM_OPERATORS` (`security-profile-lifecycle.module.ts:16`, `redirect-allowlist-lifecycle.module.ts:15`), so every call is refused today. Two-person publication is enforced in code (`refuseSelfApproval`) and by CHECK `approved_by <> drafted_by`.

## Row security and grants

All four: RLS enabled, one deny policy `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`, `REVOKE ALL` from `PUBLIC`, `anon`, `authenticated`. Not `FORCE`. `service_role` keeps all privileges from the platform default; the migrations neither add nor narrow. UPDATE, DELETE and TRUNCATE raise through `bpa_governed_record_reject_change` (`20261223002000…sql:13-25`). That function lets a DELETE through when it comes from another trigger (`pg_trigger_depth() > 1`, meant for tenant cascades); no foreign key here cascades, so no such path exists today.

## The JSON column `security_profile_version_drafts.parameters`

- **What goes in:** `{ entries, required_provider_features }`. Each entry key must be one of the 17 names in `SECURITY_PARAMETER_ENV` (session, ceremony and rate-limit settings), and its rule is exactly `{allowed: [string or number]}` or `{min, max}` (`security-profile.helper.ts`, `parseSecurityProfileParameters`).
- **Who validates:** the DTO only checks "is an object"; the service parses before storing (`lifecycle.service.ts`, `draft`); the database CHECK fixes the two top-level keys and their JSON types; publication parses again.
- **Tenant data or a secret:** no code path puts either there. The shape does allow it by hand: strings in `allowed[]` and in `required_provider_features[]` have no format or length limit, and the text is copied into `security_profile_versions.parameters` on publication. Only an operator can write it, and nothing legitimate here looks like a secret: every one of the 17 settings is a number of seconds, milliseconds or attempts.

## Can one tenant's allow-list entry open a redirect for another?

There are no tenant entries: only a platform operator adds an origin, and the table cannot express "for this tenant". So not today, and no per-tenant domain exists in the schema. The consequence to write into the contract: any published origin is valid for every tenant's sign-up, invitation and resume links on that surface, so only platform-owned origins may be published. The targets checked today are built by the server from `FRONTEND_URL` plus a fixed path (`return-target.helper.ts:13-21`), not from the caller.

## Follow-ups (none changes a verdict)

1. `security_profile_version_drafts.parameters` is a new JSON column and is in neither `JSON_EXTENSION_REGISTRY` (`json-boundary.helper.ts:56-67`, one entry) nor the gate baseline. I expect gate [72] to report `FR-008 UNREGISTERED_JSON_EXTENSION` for it; the gate was not run.
2. Restrict the strings: numbers only in `allowed[]`, and a closed or length-limited set for `required_provider_features`.
3. Add `PlatformOperatorGrantGuard` to both controllers, as the wave a2 control routes have, so a future port binding is not the only barrier.
4. A published allowlist version admits each origin with path prefix `/` and replaces the legacy `redirect_allowlist` rows, which could limit paths. The CHECK and the matcher also accept `http://localhost` and `http://127.0.0.1` in any environment.
5. None of the four tables is declared in `docs/database-schema.md`, which STRUCT-CLOSED-CLASS (`feature-14-domain-persistence.md:342`) requires.

## Not determined

- Grants, policies, triggers and CHECKs are read from SQL, not from a replayed database; gates [72] and [73] were not run.
- Release-catalogue admission of the routes, and the request body size limit that bounds `parameters`.
- `security_profile_versions` and `redirect_allowlist`, the older tables these feed or replace, were not reviewed.
