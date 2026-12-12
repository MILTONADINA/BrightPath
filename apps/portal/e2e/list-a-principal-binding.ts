import { randomUUID } from 'node:crypto';
import { test, expect } from './auth.fixture';
import { bffGetJson, bffPostJson, sessionOf } from './list-p3-bff';
import { journeyRecord, journeyUuid } from './enrolment-journey-evidence';
import type { Page } from '@playwright/test';
import { declareListAJourney } from './list-a-gate';

/** This verifies the existing sign-in binding, not the unimplemented general linking ceremony. */
export function declarePrincipalBindingJourneys(teacherPage: () => Page): void {
  test('BP-PRINCIPAL-BIND-001: the signed-in synthetic teacher is the seed-bound principal and remains that principal after a reload', async () => {
    const page = teacherPage();
    // synthetic-seed.sql class_subjects.teacher_id and seed.sh's SYNTH_TEACHER identity (kind 13, n 3).
    const expectedId = '5e1f000d-0000-4000-8000-000000000003';
    expect((await sessionOf(page)).userId).toBe(expectedId);
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect((await sessionOf(page)).userId).toBe(expectedId);
  });

  declareListAJourney('principal binding second identity', ['financeApprover'], {}, () => {
    test('BP-PRINCIPAL-BIND-001: a second signed-in provider identity cannot read the teacher identity or change either session through the disabled linking endpoint (NOT_PROVEN for general linking: IdentityAccountService.bind is a refusing stub)', async ({
      financeApproverPage: second,
    }) => {
      const teacher = teacherPage();
      const teacherId = journeyUuid((await sessionOf(teacher)).userId);
      const other = await sessionOf(second);
      expect(other.userId).not.toBe(teacherId);
      const refusedRead = await bffGetJson(second, `/auth/identity/${teacherId}`);
      expect(refusedRead.status, 'identity lookup is limited to the session principal').toBe(403);
      const refusedBind = await bffPostJson(second, '/identity/principal-bindings', other.csrf, {
        intent_id: randomUUID(), ceremony_ref: `e2e-link:${teacherId}`,
      });
      expect(refusedBind.status).toBe(404);
      const error = journeyRecord(refusedBind.json);
      expect(error.error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect((await sessionOf(second)).userId).toBe(other.userId);
      expect((await sessionOf(teacher)).userId).toBe(teacherId);
      test.info().annotations.push({
        type: 'NOT_PROVEN',
        description: 'General binding is disabled by identity-account.service.ts:66-73. The setup-only provider refusal and invitation binding are exercised separately in list-a-recovery-acceptance.spec.ts, not inferred from this disabled endpoint.',
      });
    });
  });
}
