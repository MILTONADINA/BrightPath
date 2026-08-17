# Unlocked count-then-delete sites

Detector: `brightpath-no-unlocked-count-then-cascade-delete` (`.claude/semgrep/brightpath-invariants.yml`).

A `count()` guard followed by `deleteMany()` outside a transaction is a
read-modify-write race whenever the child FK is ON DELETE CASCADE: a child
committed between the two statements is not counted, and the delete then
cascade-erases it while BOTH requests report success. Nothing is logged.

Verified instance: `assets.asset_category_id` is `onDelete: Cascade`, and
`AssetCategoriesService.deleteCategory` counts then deletes unlocked — an asset
created inside the window is destroyed.

## How to fix

Use `deleteParentWithLockedGuard` (`backend/src/common/locked-parent-delete.helper.ts`).
It opens one transaction, takes `SELECT ... FOR UPDATE` on the tenant-owned
parent, then runs the guard and the delete inside it. PostgreSQL takes a
key-share lock on the parent for an FK insert, so `FOR UPDATE` is what forces a
concurrent writer to be observed. A site whose child FK is `RESTRICT` only needs
a `// justified: FK is RESTRICT` note — the database already refuses.

## Already closed

- assessments: teacher route + two sibling services (`deleteAssessmentWithoutGrades`)
- lab equipment (`deleteParentWithLockedGuard`)
- academic years / terms / grade levels (`lockAcademicParent` + `runAcademicSerialized`)

## Open: 38 sites across 22 files

| File | Lines |
|---|---|
| `backend/src/activities/activities-core.service.ts` | 150, 151 |
| `backend/src/alumni/alumni-events.service.ts` | 110 |
| `backend/src/alumni/alumni-records.service.ts` | 152 |
| `backend/src/assets/asset-categories.service.ts` | 86, 88, 96 |
| `backend/src/assets/assets.service.ts` | 125, 126 |
| `backend/src/attendance/attendance-records.service.ts` | 183 |
| `backend/src/boarding/boarding-rooms.service.ts` | 70, 79, 131, 139 |
| `backend/src/communication/announcements.service.ts` | 178 |
| `backend/src/departments/departments.service.ts` | 157, 159 |
| `backend/src/guardians/guardians-links.service.ts` | 83, 134 |
| `backend/src/institution/services/jss-clubs.service.ts` | 161, 166, 171 |
| `backend/src/owner/owner-schools.service.ts` | 116 |
| `backend/src/security/security-write.service.ts` | 148 |
| `backend/src/staff/staff-assignments.service.ts` | 117 |
| `backend/src/timetable/timetable-entries.service.ts` | 102 |
| `backend/src/timetable/timetable.service.ts` | 95 |
| `backend/src/transport/transport-fleet.service.ts` | 105, 108, 194 |
| `backend/src/transport/transport-routes.service.ts` | 97, 99, 158, 165 |
| `backend/src/tvet/tvet-assessments.service.ts` | 132 |
| `backend/src/tvet/tvet-competency.service.ts` | 120 |
| `backend/src/tvet/tvet-industry.service.ts` | 175 |
| `backend/src/tvet/tvet-trades.service.ts` | 170 |
