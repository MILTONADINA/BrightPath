# Report b0101 nw-12

Base: `origin/dev` f3fb68c07b. Branch: `feature/cloud-b0101-nw-12`.

- J164: not built here. The screen, menu entry and approver decisions are already on `feature/cloud-b0101-boarding-hr` (e2cc10e29a, not yet on dev: `/records/staff-assignments`). Building a second one would collide.
- J166: not started.
- J169: not started.
- J170: not started.
- J172: not started.
- J173: not started.
- J174: done for the preparer. Screen `/records/alumni-cost-approvals` (request, approve, revoke), menu entry on stored grant `alumni.cost_owner.request`; 5/5 tests pass. Left: a named approver who lacks that grant has no menu entry. The acts ask no step-up (server carries no session factor, feature 47 CO-1), and no product check of default 2(b) step-up was added.
- J176: not started.
