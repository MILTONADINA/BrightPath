# Security Audit Findings — authz-idor lens (round-8 convergence)

Branch: audit/launch-final · Date: 2026-06-13 · Scope: backend/src controllers + services
Lens: Endpoint authorization & multi-tenant IDOR. READ-ONLY analysis vs PROD Supabase
(Prisma DB role bypasses RLS — tenant isolation MUST be enforced in code).

| id | severity | owasp_or_asvs | file:line | summary |
|----|----------|---------------|-----------|---------|
| IDOR-R8-01 | MEDIUM | A01:2021 Broken Access Control / ASVS 4.2.1 | backend/src/lab/lab.service.ts:80-85,95-100,113-126 | Lab maintenance `equipment_id` (client-supplied FK) is never tenant-validated on create; the joined `lab_equipment` include leaks a foreign tenant's equipment name/asset_code on list, and `completeMaintenance` writes `last_maintenance` onto a foreign tenant's equipment row. |

---

## IDOR-R8-01 — Lab maintenance cross-tenant FK (read leak + write)

- **severity:** MEDIUM
- **owasp_or_asvs:** A01:2021 Broken Access Control (IDOR) / ASVS 4.2.1 (object-level authorization)
- **file:line:**
  - `backend/src/lab/lab-inventory.controller.ts:44-50` (createMaintenance — stamps tenant, passes raw equipment_id)
  - `backend/src/lab/lab.service.ts:80-85` (createMaintenance — no equipment tenant check)
  - `backend/src/lab/lab.service.ts:95-100` (findAllMaintenance — include leaks foreign equipment)
  - `backend/src/lab/lab.service.ts:113-126` (completeMaintenance — untenanted equipment update)
  - `backend/prisma/schema.prisma:2909-2931` (lab_maintenance.equipment_id FK has no tenant constraint)

- **evidence_command:**
  `grep -n "equipment_id" backend/src/lab/lab.service.ts backend/src/lab/dto/lab.dto.ts`

- **evidence_output:**
  - `dto/lab.dto.ts:124-125` → `@IsUUID() equipment_id!: string;` (client-supplied, unvalidated against tenant)
  - `lab.service.ts:80` → `async createMaintenance(data: Prisma.lab_maintenanceUncheckedCreateInput) { return this.prisma.lab_maintenance.create({ data, include: { lab_equipment: true } }); }`
  - `lab.service.ts:95-100` → `findAllMaintenance(... ) { ... include: { lab_equipment: { select: { name: true, asset_code: true } } } ... }`
  - `lab.service.ts:122-125` → `this.prisma.lab_equipment.update({ where: { id: maintenance.equipment_id }, data: { last_maintenance: now } })` (no tenant_id predicate)

- **root_cause:**
  Every other write path in lab.service.ts (updateEquipment, deleteEquipment, updateChemical)
  resolves ownership with a tenant-scoped `findFirst({ where: { id, tenant_id }})` before the
  bare-id write. `createMaintenance` is the lone exception: the controller stamps the row's own
  `tenant_id` from the JWT, but the `equipment_id` FK on the body is passed straight to
  `prisma.lab_maintenance.create` with no `assertEquipmentInTenant` check. The Prisma DB role
  bypasses RLS, and the `lab_maintenance.equipment_id → lab_equipment.id` FK only requires the
  equipment to exist in SOME tenant. A tenant-A admin/principal can therefore create a maintenance
  row (stamped tenant A) that points at tenant B's equipment UUID, then:
    (a) `GET /lab/maintenance` returns the joined `lab_equipment.name/asset_code` of tenant B
        (cross-tenant READ leak via the include), and
    (b) `POST /lab/maintenance/:id/complete` runs `lab_equipment.update({ where:{ id: equipment_id }})`
        with no tenant scope, overwriting tenant B's `last_maintenance` (cross-tenant WRITE).

- **proposed_fix:**
  In `LabService.createMaintenance`, resolve the caller tenant and assert the referenced
  `equipment_id` belongs to it before insert (mirror `findEquipmentById`); reject with 404 on miss.
  Additionally, scope the equipment update inside `completeMaintenance` via
  `updateMany({ where: { id: maintenance.equipment_id, tenant_id: tenantId }, ... })` so the
  cross-table write can never touch another tenant's row. (Defense-in-depth: keep both checks.)
  NOTE: verification-gatekeeper re-verifies — do not mark resolved.
