# Independent check of the restored test protection (batch b85, 2026-12-22)

Owner rule for the gate [11] floor decision (2026-12-22 11:14 CST): "Restore any lost protection before the merge. If even one of
the 60 lost protection, check the rest of the files that commit touched too."

An independent read-only verifier, who wrote none of the code, read the restore work (`30bde52717..7f3c2a068c`) from git objects
only, ran no test, and answered six parts. Its full result is kept outside the repository by the CTO session
(`reviews/verify-b85-floor-restore-1222.json`).

| Part | Question | Result |
|---|---|---|
| A | Is each lost or removed protection back? | 12 of 12 units RESTORED-STRONGER, each with its quoted assertion |
| B | Do the refusals in the 8 product files act only on a missing tenant or caller id, and does any legitimate caller pass none? | Only on a missing id; every caller found passes an authenticated id; no cron, queue processor, seed or platform route calls them without one; each refusal runs before the first database call |
| C | Did any existing test lose a legitimate check? | One: see below |
| D | Can the three repaired controller specs' "nothing was called" checks fail now? | Yes; every handler's called service is in the walked list |
| E | Every test commit 352b669e6f removed or rewrote in `staff.service.spec.ts` (9 tests) | 2 SAME, 7 STRONGER |
| F | Any product file changed outside the eight? Is the "not done" list honest? | None; yes (four methods still pass a missing caller id to a lookup; follow-up filed) |

## The one finding, and its repair

The rewritten test for `getClassRoster` with no arguments had also been the only assertion of the roster query's soft-delete
and enrolled-status filters. Relative to dev nothing was lost (the test asserted nothing there); relative to the batch base a
legitimate check had disappeared. Repair, test only: `backend/src/teacher/teacher.service.spec.ts`, test "should return student
roster for a class", now asserts the query's `where` exactly (soft-delete, class, tenant, enrolled statuses).

Proof, each a single run of that one test (`npx jest src/teacher/teacher.service.spec.ts --maxWorkers=2 -t "should return
student roster for a class"`):

| Product code | Result |
|---|---|
| unchanged | exit 0, 1 passed |
| `deleted_at: null` removed from the roster query | exit 1, 1 failed (`toHaveBeenLastCalledWith`) |
| `status: { in: ENROLLED_STATUSES }` removed | exit 1, 1 failed (`toHaveBeenLastCalledWith`) |
| restored (`git diff --quiet` on the product file passes) | exit 0, 1 passed |

Not checked by the verifier: it executed nothing. The CTO session ran the 21 changed spec files once at `7f3c2a068c`:
21 suites, 1430 tests passed.
