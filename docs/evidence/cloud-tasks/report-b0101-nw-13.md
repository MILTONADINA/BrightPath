# Cloud builder report b0101 nw-13

Base `feature/q-land-group3-0101` (72827039e5). Code head `2e14fbefb1`. Verdict: PARTIAL.

- J181: BUILT, SWITCHED OFF (2e14fbefb1). Screen "My consent" and own-visibility read, carried from 0608feb8f5. Portal spec 4/4, route spec 4/4. The alumnus subject surface stays closed (OWNER-GRANT-001, LB-08), so nobody is admitted and the screen shows the refusal. Waits for the owner.
- J182: BUILT, SWITCHED OFF (2e14fbefb1). Same screen, purpose grants. Same tests, same owner wait.
The brief's anchors for J192 to J195 (the platform publication service and `catalogue-named-review.helper.ts`) are on neither this base nor dev. That is the first reason none of the four was built.

- J192: NOT BUILT. Waits for the owner: default 21 keeps LMS video refusing and no approver family names video provider evidence. Draft/publish also needs a table.
- J193: NOT BUILT. `exchange_connections` has no author or approval columns, and this brief gives no migration number. Earlier routes (no screen) are on `feature/cloud-b1229-b3-export-exchange-finish`; not carried.
- J194: NOT BUILT. Same: `exchange_schema_versions` records no author. Same donor branch.
- J195: NOT BUILT. Needs a staged-source table (same donor) and a published J193 connection. The donor has no screen.
- J199: NOT BUILT HERE. Another session delivered it PARTIAL on `feature/cloud-b0101-redirect-allowlist` (54222c197f): routes, operator binding and page. Not duplicated. What is left is in its report, `docs/evidence/cloud-reports/b0101-redirect-allowlist-report.json`.

## migration_numbers_needed
2 for J193 to J195 (the donor's `governed_catalogue_publications` and `governed_catalogue_sources`). The donor also edits five migrations that the base already has; those edits must become new migrations. The donor was not checked against default 17. J192 not counted.

## J181/J182 against the bar
1 yes (HTTP spec and screen spec). 2 no (surface closed). 3 no (no `BP-*` id). 4 no. 5 no: the "Alumni records" menu entry follows the `/alumni` route guard, whose role lists (`roles-admin.ts`) give it to school admins and not to an alumnus, and the release profile marks `/alumni` ABSENT. So the person these screens are for cannot reach them. 6 no.
Writers: both grant tables are written by the alumnus through `PUT /alumni/me/visibility/:field` and `PUT /alumni/me/grants/:purpose` on the new screen, closed today.
Red before code: portal spec 4 failed with an empty panel, then 4 passed. Route spec red not observed (code carried from the donor).

## Join steps (not edited here: generated files, pins, baselines)
- **The admission census is RED on this head (3 tests, green on base):** `missing build operation alumni.self.field_visibility.list`. The new route is not in the generated operation catalogue. Regenerate `backend/openapi.json`, the operation catalogue, the shared and Dart projections, then the admission census with its writer. Not tried here. Until then `GET /alumni/me/visibility` is also unpublished and `check-release-catalogue.mjs` reports UNRECOGNIZED_BINDING for it. Default 19's census step is therefore open.
- `scripts/masterpiece/reachable_files.json` and `scripts/.openapi-response-schema-baseline.json`: the donor had to change both.
- `backend/release-catalogue-unmapped.baseline`: remove the five `alumni/me` lines now reported STALE_UNMAPPED_BASELINE.
- G5.5 pins: compiledBindings 3630, typedCatalogueBindings 718. With these the G5.5 file is 6/6 (tried, then put back); without them 4 fail.
- `node scripts/check-wire-contract-roundtrip.mjs --write` (inventory stale).
- Not lifted to dev: one branch was asked for, and no `-on-dev` branch was pushed.

## Checks
- Backend `src/alumni* src/release-catalogue src/common/guards`: 3654 of 3659. Failures: 4 G5.5 (pins above), 1 `evidence-registration` AC3 (also red on base).
- Portal alumni, navigation and route folders: 1081 of 1082. FR-010 prototypeModulesAbsent is red on base too.
- G3.3 first-half: 3 red, the same three names as on base; the six new rows pass.
- release-list-cites-registered-rows: 426/426.
- `src/common/tenancy` plus the admission census: 704 of 711. Compared by name with base, the only new reds are the 3 census tests.
- Repo-contract over `src/alumni*`, `src/release-catalogue`, `src/common`: 561 of 566, the same failing names as base.
- Portal `src/lib/api`: 87/87.
- Backend tsc: no diagnostic. Portal typecheck: PASS, 0 errors.
- unbounded-queries: `PASS: 9634 backend files, 2074 findMany calls, zero unbounded`. god-files: `PASS: 8939 source files scanned with four per-tree floors`.
- [36], [43], [44] (both scripts): PASS.
- [72] domain persistence and migration RLS: red, as on base (no table added here). Restore notes: PASS, 293 notes, 0 problems.
- check-release-catalogue: red on base (137 failures), 143 here: the six named above. check-release-catalogue-unmapped.mjs fails to load on base and here.

## PROVISIONAL
- The six `alumni.self.*` rows cite their own operation ids as pending requirements, are on no release list and are `deny_only` (default 19); named in the US-39.3 and G5.5 lists.
- A support session has no alumnus subject and answers not-found. This is in the shared `subjectFromRequest`, so besides the six rows it also covers `PUT /alumni/me/contacts/:kind` and the `profile/fields` biography, achievements and external-link routes.

## changed_assertions
Only additions to exact lists: FR-007 pinned map, pending registration, US-39.3 retained, G5.5 deny-only, G3.3 rows.
