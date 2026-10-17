BEGIN;

-- Business writes are canonical through NestJS. The historical blanket grant
-- made tenant-only RLS equivalent to authorization and bypassed controller
-- roles, DTO validation, audit hooks, and delete-integrity guards.
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE ON TABLES FROM authenticated;

-- Department membership/delegation rows expose authorization topology and are
-- also backend-owned. The department catalog itself retains its tenant-scoped
-- SELECT policy for read-only compatibility.
REVOKE SELECT ON TABLE
  public.department_delegations,
  public.hod_assignments,
  public.staff_departments
FROM authenticated;

-- Defense in depth: a future table grant must not silently re-open department
-- mutation through the old tenant-only policies.
DROP POLICY IF EXISTS "departments_insert_tenant" ON public.departments;
DROP POLICY IF EXISTS "departments_update_tenant" ON public.departments;
DROP POLICY IF EXISTS "departments_delete_tenant" ON public.departments;

-- Bypassing assertNoDepartmentDependents must fail closed at the database. A
-- department can be deleted only after its assignments are explicitly handled.
ALTER TABLE public.department_delegations
  DROP CONSTRAINT department_delegations_department_id_fkey,
  ADD CONSTRAINT department_delegations_department_id_fkey
    FOREIGN KEY (department_id) REFERENCES public.departments(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE public.hod_assignments
  DROP CONSTRAINT hod_assignments_department_id_fkey,
  ADD CONSTRAINT hod_assignments_department_id_fkey
    FOREIGN KEY (department_id) REFERENCES public.departments(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE public.staff_departments
  DROP CONSTRAINT staff_departments_department_id_fkey,
  ADD CONSTRAINT staff_departments_department_id_fkey
    FOREIGN KEY (department_id) REFERENCES public.departments(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION;

COMMIT;
