# J007: census acceptance rows

J007 repairs the census that builds are dispatched from. It changes no product
behaviour: a school can do nothing new when it is finished.
Rule applied: INV-VERIFY-013 (fix the class, not the instance).

The 12-21 census itself is not carried here (commits `419ee941f4` and
`e8c9b45cf5`); its line numbers and statuses describe an older tree. Only row
identities come from it: `calls.json` and `jobs.json` for routes and calls,
`store-rows.json` for table writers and grants. Dispatch from `census.py` and
`stores.py`, which read the tree they run on.

The proof is these tests, run on current dev:

    python3 -B docs/evidence/unbuilt-product-audit-20261221/test_census.py
    python3 -B docs/evidence/unbuilt-product-audit-20261221/test_stores.py

No test compares a file with a stored copy, a revision or a date.
`--write` saves readable snapshots (`route-call-current.json`,
`stores-current.json`); the tests do not read them, so they may age.

## Routes and calls

Covered rows: the handler candidates (`missing_from_route_census`,
`raw_literal_missing_candidates`, `missing_handler_bindings`) and the screen
candidates (`enabled_zero_operation_name_refs`) in `calls.json`, and the jobs
whose title names one of them.

| Row | Criterion | Test class in `test_census.py` |
|---|---|---|
| AC-1 | Every covered row appears exactly once, with a status from a closed set. | `Coverage` |
| AC-2 | Every citation is computed from the tree being read: the cited line holds a route decorator of that verb, a portal transport, or a reviewed trace text. No line number is stored. | `Citations` |
| AC-3 | A portal call with no declared route is `no_handler`; a route that is declared but absent from the operation catalogue is `declared_unregistered`, not `has_handler`; a binding the portal no longer calls is `call_removed`. | `HandlerStatus` |
| AC-4 | A screen row is `no_call` only when the portal holds no transport for it (a literal path, or `API_OPERATIONS.<name>` in a file that sends requests) and no trace: its operation name, or the resource and action segments of its path together in one file. A trace without a resolved transport is `unchecked`; a transport no other file uses is `wrapper_only`. | `ScreenStatus` |
| AC-5 | A reviewed hand trace is used only while every traced text is still present; otherwise the row is `unchecked`. | `ReviewedTrace` |
| AC-6 | Nothing is dropped silently: a controller prefix or route path the reader cannot resolve is listed, and a dynamic action segment is `unchecked`, not missing. | `Unreadable` |
| AC-7 | Every job derived from a covered row carries a dispatch verdict: `do_not_build`, `still_open`, `gone` or `check_by_hand`. | `Dispatch` |
| AC-8 | A row whose cited portal calls no rendered screen reaches carries `reached: false` and names the declarations where each chain ends; its job is `check_by_hand`, never `do_not_build` or `still_open`. Reached means symbol references lead from the declaration holding the call to code that `apps/portal/src/main.tsx` imports; a test file, an import or a re-export is not a use. If the check cannot run, the census fails; it never assumes reached. | `Reach` |

`gone` says only that the portal call or the route no longer exists. It does not
say the need behind the job went with it.

## Table writers

Covered rows: the tables in `store-rows.json` (101 left unchecked on 12-21, and
30 the recheck called `has_writer`, some on test fixtures alone). A **writer**
is product code that inserts rows. Product code is `backend/src` and
`supabase/functions` without tests, fixtures and spec helpers. Every table ends
in exactly one of `writer_exists`, `no_writer`, `could_not_tell`.

| Row | Criterion | Test class in `test_stores.py` |
|---|---|---|
| W-1 | Every covered table appears once with one of the three results; a table gone from the schema is `could_not_tell`. | `Coverage` |
| W-2 | A Prisma `create`, `createMany`, `createManyAndReturn` or `upsert` on the model, through a database handle, is a writer. The same method on something that is not a handle is `could_not_tell`. | `Delegate` |
| W-3 | A nested `create`, `createMany`, `connectOrCreate` or `upsert` through a relation field is a writer when the file also writes the parent model, and `could_not_tell` otherwise. | `Nested` |
| W-4 | `INSERT INTO` the mapped table in product code, or `.from(table).insert/upsert` in an edge function (the table written out or held in a file constant), is a writer. | `Sql` |
| W-5 | A database function that inserts the row is a writer when product code calls it or a trigger runs it; with neither it is `could_not_tell`. | `Functions` |
| W-6 | A delegate handed on as a value, or an interpolated insert target in a file that names the table, is `could_not_tell`. | `Indirect` |
| W-7 | Updates alone, migration seed rows, scripts and test code are not writers. They are recorded beside `no_writer`, except a script insert, which is `could_not_tell`. | `NotWriters` |
| W-8 | A table in the `auth` schema belongs to the provider: `could_not_tell` unless product code writes it. | `Provider` |
| W-9 | A file that picks a delegate by a string name and inserts through it makes the tables named in it, or in the files that import it, `could_not_tell`. A reviewed trace (`reviewed-writers.json`) makes such a row a writer only while every traced text is present. A backup restore re-inserts exported rows and is not a writer. | `PickedByName` |
| W-10 | The same tree gives the same output, citation order included, under any Python hash seed. | `SameBytes` |

## Grants

Covered rows: the capabilities in `store-rows.json` that had no grant path. Each
ends in `grant_path`, `no_grant_path` or `could_not_tell`.

| Row | Criterion | Test class in `test_stores.py` |
|---|---|---|
| G-1 | A capability that a role in the role catalogue holds has a grant path. | `RoleHeld` |
| G-2 | A capability of a closed-map module (tenancy lifecycle, cohort profiles) has a path only when the map names it and the mapped operation is held; a miss is `no_grant_path` while the module still binds the role-grant adapter, else `could_not_tell`. | `ClosedMap` |
| G-3 | A research capability has a path only when product code writes `research_capability_grants`. | `ResearchStore` |
| G-4 | A capability no longer declared in the backend is `could_not_tell`. | `Undeclared` |
| G-5 | Every job that asks for one of these tables or capabilities carries a verdict: `do_not_build`, `still_open` or `check_by_hand`. | `Dispatch` |

## Saved snapshots (`verify.py`)

PROVISIONAL: the 12-21 `verify.py` cannot run (it reads `inputs.json` and audit
files that are not carried), so it is rewritten to read the tree it runs on. It
is a check of the two saved snapshots, not a test: the tests still read no stored
copy. Run it after `--write`, before joining.

    python3 -B docs/evidence/unbuilt-product-audit-20261221/verify.py

| Row | Criterion |
|---|---|
| V-1 | `route-call-current.json` equals a fresh route/call census of this tree. |
| V-2 | `stores-current.json` equals a fresh writer and grant census of this tree. |
| V-3 | Every citation in `route-call-current.json` names a line of this tree that reads as quoted. |

It exits non-zero and names each row that does not hold. A later product change
makes it fail: that is the signal to run `--write` again.

## Limits

Static source reading only: it shows that code exists, not that a route is
admitted, a role is assigned or a row is in any database. A writer may be
refused at run time. Portal source only for screens, not Flutter. Portal
transports are `backendApi`, `apiClient` and `api` calls with a literal or
file-constant path, generated `API_OPERATIONS` references and the reviewed
traces, so `new_missing` is a lower bound and a `no_call` row still wants a
short look before a build is dispatched.

AC-8 needs Node and the installed workspace (the portal's TypeScript, through
`reach.cjs`); the other rows need only Python. `reached: true` is an upper bound:
an imported component that no parent renders still counts, so it proves neither a
route nor a role can open the screen. A use through a computed name
(`api[name]()`) is not followed, so search before deleting code a row calls
unreached.
