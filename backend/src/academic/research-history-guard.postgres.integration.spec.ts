/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 77 FR-013, FR-016: research
 * results and examiner review receipts are append-only and survive project
 * deletion. Runs against the runner-owned PostgreSQL database carrying the
 * whole migration chain; DELETE /research-projects/:id is exercised through its
 * production helper deleteResearchProject() and the real PrismaService.
 */
import { ConflictException } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  DIGEST_A,
  expectGuard,
  fixtureId,
  guardedHistoryDatabaseUrl,
  inRollback,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { deleteResearchProject } from './research-project-delete.helper';

const T = fixtureId(7305, 1);
const O = fixtureId(7305, 2);
const ACTOR = fixtureId(7305, 3);
const P_RESULT = fixtureId(7305, 11);
const P_RECEIPT = fixtureId(7305, 12);
const P_EMPTY = fixtureId(7305, 13);
const APPOINTMENT = fixtureId(7305, 21);
const RESULT = fixtureId(7305, 31);
const RECEIPT = fixtureId(7305, 41);
const GUARD = 'research_history.append_only';

function projectRow(id: string): string {
  return `INSERT INTO public.research_projects
    (id, tenant_id, student_program_enrollment_id, title, research_type, supervisor_id)
    VALUES ('${id}', '${T}', '${ACTOR}', 'Soil moisture study ${id.slice(-2)}', 'thesis', '${ACTOR}');`;
}

const fixtures =
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
     VALUES ('${T}', 'Research proof', 'standalone', 'gate73-research-proof', 'KE');
   INSERT INTO public.users (id, email, first_name, last_name)
     VALUES ('${ACTOR}', 'gate73.research.proof@example.org', 'Research', 'Proof');` +
  projectRow(P_RESULT) +
  projectRow(P_RECEIPT) +
  projectRow(P_EMPTY) +
  `INSERT INTO public.examiner_appointments
     (id, tenant_id, organization_id, project_id, examiner_id, external, rule_version, appointed_by, intent_id, intent_digest)
     VALUES ('${APPOINTMENT}', '${T}', '${O}', '${P_RECEIPT}', '${ACTOR}', true, 1, '${ACTOR}', '${APPOINTMENT}', '${DIGEST_A}');
   INSERT INTO public.research_results
     (id, tenant_id, organization_id, project_id, version, outcome_label, reasons, award_projection, issued_by, intent_id, intent_digest)
     VALUES ('${RESULT}', '${T}', '${O}', '${P_RESULT}', 1, 'Pass', '["Board minute 4"]', 'rule_not_configured', '${ACTOR}', '${RESULT}', '${DIGEST_A}');
   INSERT INTO public.research_review_receipts
     (id, tenant_id, organization_id, project_id, appointment_id, due_at, receipt_received, viva_recorded, recorded_by, intent_id, intent_digest)
     VALUES ('${RECEIPT}', '${T}', '${O}', '${P_RECEIPT}', '${APPOINTMENT}', now() + interval '30 days', false, false, '${ACTOR}', '${RECEIPT}', '${DIGEST_A}');`;

const removeRows = `
  DELETE FROM public.audit_logs WHERE tenant_id = '${T}';
  DELETE FROM public.research_review_receipts WHERE id = '${RECEIPT}';
  DELETE FROM public.research_results WHERE id = '${RESULT}';
  DELETE FROM public.examiner_appointments WHERE id = '${APPOINTMENT}';
  DELETE FROM public.research_projects WHERE id IN ('${P_RESULT}', '${P_RECEIPT}', '${P_EMPTY}');
  DELETE FROM public.tenants WHERE id = '${T}';
  DELETE FROM public.users WHERE id = '${ACTOR}';`;

registerAdmissionCase('research history guard');

describeGuardedHistory(
  'gate 73 part 5: research results and review receipts survive project deletion (feature 77)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(pool, removeRows + fixtures);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const inCase = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    it.each([
      ['research_results', RESULT, `outcome_label = 'Fail'`],
      ['research_results', RESULT, `reasons = '["Rewritten"]'`],
      ['research_review_receipts', RECEIPT, 'receipt_received = true'],
      [
        'research_review_receipts',
        RECEIPT,
        `due_at = due_at + interval '1 day'`,
      ],
    ])('refuses UPDATE of %s (%#)', (table, id, set) =>
      inCase((db) =>
        expectGuard(
          db,
          `UPDATE public.${table} SET ${set} WHERE id = '${id}'`,
          GUARD,
          `${table}:update_refused`,
        ),
      ),
    );

    it.each([
      ['research_results', RESULT],
      ['research_review_receipts', RECEIPT],
    ])('refuses DELETE and TRUNCATE of %s', (table, id) =>
      inCase(async (db) => {
        await expectGuard(
          db,
          `DELETE FROM public.${table} WHERE id = '${id}'`,
          GUARD,
          `${table}:delete_refused`,
        );
        await expectGuard(
          db,
          `TRUNCATE public.${table}`,
          GUARD,
          `${table}:truncate_refused`,
        );
      }),
    );

    it.each([
      [
        'a project with a result',
        `DELETE FROM public.research_projects WHERE id = '${P_RESULT}'`,
        'research_results_project_id_fkey',
      ],
      [
        'a project with a review receipt',
        `DELETE FROM public.research_projects WHERE id = '${P_RECEIPT}'`,
        'research_review_receipts_project_id_fkey',
      ],
      [
        'an examiner appointment with a review receipt',
        `DELETE FROM public.examiner_appointments WHERE id = '${APPOINTMENT}'`,
        'research_review_receipts_appointment_id_fkey',
      ],
    ])(
      'the database refuses deleting %s (ON DELETE RESTRICT)',
      (_label, sql, constraint) =>
        inCase(async (db) => {
          await db.query('SAVEPOINT fk_case');
          const error = await db.query(sql).then(
            () => null,
            (e: { code?: string; constraint?: string }) => e,
          );
          await db.query('ROLLBACK TO SAVEPOINT fk_case');
          expect(error).toEqual(
            expect.objectContaining({ code: '23503', constraint }),
          );
        }),
    );

    it('refuses a tenant hard delete that would cascade into retained research history (accepted feature 14 behaviour)', () =>
      inCase((db) =>
        expectGuard(
          db,
          `DELETE FROM public.tenants WHERE id = '${T}'`,
          GUARD,
          'research_results:delete_refused',
        ),
      ));

    it('DELETE /research-projects/:id (deleteResearchProject) answers 409 for a project with a result and keeps it', async () => {
      await expect(
        deleteResearchProject(prisma, {
          id: P_RESULT,
          tenantId: T,
          userId: ACTOR,
          scopeWhere: {},
        }),
      ).rejects.toThrow(ConflictException);
      expect(
        await prisma.research_results.count({
          where: { tenant_id: T, project_id: P_RESULT },
        }),
      ).toBe(1);
      expect(
        await prisma.research_projects.count({
          where: { tenant_id: T, id: P_RESULT },
        }),
      ).toBe(1);
    });

    it('DELETE /research-projects/:id (deleteResearchProject) answers 409 for a project with a review receipt and keeps it', async () => {
      await expect(
        deleteResearchProject(prisma, {
          id: P_RECEIPT,
          tenantId: T,
          userId: ACTOR,
          scopeWhere: {},
        }),
      ).rejects.toThrow(ConflictException);
      expect(
        await prisma.research_review_receipts.count({
          where: { tenant_id: T, project_id: P_RECEIPT },
        }),
      ).toBe(1);
    });

    it('DELETE /research-projects/:id (deleteResearchProject) still deletes a project with no result or receipt, with its audit row', async () => {
      await expect(
        deleteResearchProject(prisma, {
          id: P_EMPTY,
          tenantId: T,
          userId: ACTOR,
          scopeWhere: {},
        }),
      ).resolves.toBeUndefined();
      expect(
        await prisma.research_projects.count({
          where: { tenant_id: T, id: P_EMPTY },
        }),
      ).toBe(0);
      expect(
        await prisma.audit_logs.count({
          where: {
            tenant_id: T,
            action: 'research_project.delete',
            resource_id: P_EMPTY,
          },
        }),
      ).toBe(1);
    });
  },
);
