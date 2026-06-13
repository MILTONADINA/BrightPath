# Security Audit Findings — authz-idor lens (round-9 convergence)

Branch: audit/launch-final · Date: 2026-06-13 · Scope: backend/src controllers + services
Lens: Endpoint authorization & multi-tenant IDOR. READ-ONLY analysis vs PROD Supabase
(Prisma DB role bypasses RLS — tenant isolation MUST be enforced in code).

| id | severity | owasp_or_asvs | file:line | summary |
|----|----------|---------------|-----------|---------|
| IDOR-R9-01 | HIGH | A01:2021 Broken Access Control / ASVS 4.2.1 | backend/src/timetable/timetable-entries.service.ts:38-51,125-134 | Timetable entry create/bulk-create stamp the JWT tenant but never tenant-validate the client-supplied `timetable_id` / `class_section_id` / `subject_id` / `teacher_id` FKs. A tenant-A admin can create an entry referencing tenant-B ids; the tenant-scoped list/detail reads then resolve the cross-tenant `subjects`, `class_sections`, `timetables`, and `staff → profiles` includes — leaking another tenant's subject/class names and teacher PII (name/email). Same vuln class round-7 fixed for `assignTeacher` and round-8 fixed for lab `createMaintenance`; the direct entry-create path was missed. |

---

## IDOR-R9-01 — Timetable entry create: unvalidated cross-tenant FKs → read-leak via include

- **severity:** HIGH
- **owasp_or_asvs:** A01:2021 Broken Access Control (IDOR / object-level authorization) — ASVS 4.2.1
- **file:line:**
  - `backend/src/timetable/timetable-entries-crud.controller.ts:50-77` (POST /timetables/entries + /entries/bulk — stamps JWT tenant, passes raw DTO)
  - `backend/src/timetable/timetable-entries.service.ts:38-51` (`createEntry` — stamps `tenant_id` only; no FK tenant check)
  - `backend/src/timetable/timetable-entries.service.ts:125-134` (`bulkCreateEntries` — same; `createMany`)
  - `backend/src/timetable/dto/timetable.dto.ts:102-159` (`CreateTimetableEntryDto` accepts `timetable_id`/`class_section_id`/`subject_id`/`teacher_id` as client UUIDs)
  - Read-leak sinks: `timetable-entries.service.ts:73-84` (`findEntries` include `class_sections/subjects/staff{profiles}/timetables`) and `:86-99` (`findEntryById`)
- **root_cause:** `createEntry`/`bulkCreateEntries` do `{ ...data, tenant_id: tenantId }` with the JWT tenant but do not assert the referenced FK rows belong to that tenant. The Prisma DB role bypasses RLS and the DB FK only requires the referenced row to exist in *some* tenant, so a foreign `subject_id`/`class_section_id`/`teacher_id`/`timetable_id` is accepted. The created row carries the attacker's tenant, so it passes the tenant-scoped read filter, and Prisma relational `include` follows the FK with no tenant predicate — returning the foreign tenant's related rows (subject name/code, class-section name, teacher staff + `profiles` PII).
- **evidence_command:** `sed -n '38,51p;125,134p' backend/src/timetable/timetable-entries.service.ts`
- **evidence_output:**
  ```
  async createEntry(data, tenantId) {
    this.assertValidSlot(data);
    return this.prisma.timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
      include: { class_sections: true, subjects: true, staff: { include: { profiles: true } } },
    });
  }
  ...
  async bulkCreateEntries(entries, tenantId) {
    const withTenant = entries.map((e) => ({ ...e, tenant_id: tenantId }));
    return this.prisma.timetable_entries.createMany({ data: withTenant, skipDuplicates: true });
  }
  ```
- **contrast (proves intent):** `timetable-schedules.service.ts:143` `assignTeacher` already Promise.all-validates `staff.user_id`/`class_sections.id`/`subjects.id` against the tenant before its upsert, with a comment that Prisma bypasses RLS; lab `createMaintenance` (`lab.service.ts:80-88`) cites the identical include-leak rationale. The entry-create path was not given the same guard.
- **proposed_fix:** Before the create/createMany, resolve the caller tenant and assert each present FK is in-tenant (`findFirst({ where: { id, tenant_id }, select: { id: true } })` → 404 on miss) for `timetable_id`, `class_section_id`, `subject_id`, and `teacher_id` (the latter against `staff` by id/user_id). Reject the whole batch in `bulkCreateEntries` if any FK is foreign. Mirror the `assignTeacher` guard.
- **status:** OPEN (verification-gatekeeper re-verifies; not marked resolved).
