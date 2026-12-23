# b86 cloud: resource change reports the bookings it invalidates (feature 31 FR-038), round 2: build it

> CLOUD FORM. Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md` on this branch. Base branch: `feature/cloud-resource-change-invalidated-bookings-20261222`
> (round 1 left only its report there; its head starts with `fa8380af`). Deliver ONE new branch `feature/cloud-resource-change-invalidated-bookings-r2-20261222`
> cut from that base; push only that branch; open no pull request. Read round 1's brief `lead-resource-change-invalidated-bookings.md` on this branch
> (its lane and criteria stand) and round 1's report `docs/evidence/cloud-resource-change-invalidated-bookings-report.json` on the base.

Round 1 stopped on a design question. It is settled (CTO, 2026-12-22 20:06 CST):

1. Link. `facilities` is the room record, because bookings already validate against it. The resource version carries a facility reference: ONE additive
   migration, timestamp `20261223070000`, adds a nullable `facility_id` to the resource record the service writes, with a tenant-scoped foreign key, an
   index, row security unchanged, a forward-recovery note, and nothing that updates or moves an existing row. The writer accepts and validates the
   facility (same tenant and school) when a resource version is created or changed. Timetable slots are not changed and never carry `resource_key`.
   The migration file and the Prisma schema lines for it are added to the lane.
2. Truth. A resource with no facility link never answers an empty list (that would read as "nothing was invalidated"): it answers an explicit
   not-determinable state with a stable code. A test fails if it returns an empty list.
3. Replay. Store nothing. The list is the bookings in force at the resource change's recorded instant, computed from the append-only timetable versions
   with that instant as the bound, so the same change returns the same list every time. Bookings made after the change are outside the list by
   definition: the clause says so. Prove it with a test that adds a later booking and reads again.
4. Clause and acceptance criteria first in the feature file; each test fails before the code; tenant and school predicates on every query, each proven
   by removing it once.
5. Round 1's side finding (nothing sets `facilities.organization_id`) is not fixed here: keep it in the report with file and line.

Report: `docs/evidence/cloud-resource-change-invalidated-bookings-r2-report.json` (the rules file gives its form; add `design_choices`).
