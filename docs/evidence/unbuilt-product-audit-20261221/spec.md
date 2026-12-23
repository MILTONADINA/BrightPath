# J007: route/call census acceptance rows

J007 repairs the route/call census before anyone dispatches a build from it. It
changes no product behaviour: a school can do nothing new when it is finished.
Rule applied: INV-VERIFY-013 (fix the class, not the instance).

`inputs.json` (12-21 path digests, read only by `verify.py`) is not carried, so
`verify.py` cannot start; the original is in commit `419ee941f4`.

The files dated 12-21 in this folder are history. Their line numbers and
statuses describe an older tree: **do not dispatch from them**. Dispatch from
`census.py`, which reads the tree it runs on.

Covered rows: the handler candidates (`missing_from_route_census`,
`raw_literal_missing_candidates`, `missing_handler_bindings`) and the screen
candidates (`enabled_zero_operation_name_refs`) in `calls.json`, and the jobs in
`jobs.json` whose title names one of them. Table-writer and grant rows are not
route/call rows and are not covered.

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

The proof is these tests, run on current dev:

    python3 -B docs/evidence/unbuilt-product-audit-20261221/test_census.py

`gone` says only that the portal call or the route no longer exists. It does not
say the need behind the job went with it.

No test compares a file with a stored copy, a revision or a date.
`census.py --write` saves a readable snapshot, `route-call-current.json`; the
tests do not read it, so it may age. Run the census again before dispatching.

AC-8 needs Node and the installed workspace (the portal's TypeScript, through
`reach.cjs`); the other rows need only Python.

Limits: static source reading only. `reached: true` is an upper bound: an
imported component that no parent renders still counts, so it proves neither a
route nor a role can open the screen. A use through a computed name
(`api[name]()`) is not followed, so search before deleting code a row calls
unreached. `has_handler` means a catalogued route
declaration, not an admitted or enabled operation. Portal source only, not
Flutter. Transports are `backendApi`, `apiClient` and `api` calls with a literal
or file-constant path, generated `API_OPERATIONS` references, and the reviewed
traces. A call built by another wrapper is not read, so `new_missing` is a lower
bound, and a `no_call` row still wants a short look before a build is dispatched.
