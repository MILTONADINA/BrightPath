import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { boundaryBody, requireBackendRefusalWithoutChange } from './role-boundary-evidence';
import { portalBff } from './portal-client-bff';
import { strandedOperatorGrants } from './operator-grant-fixture';

async function readState(page: Page, path: string): Promise<Record<string, unknown>> {
  const answer = await portalBff(page, { method: 'GET', path });
  expect(answer.status, 'the authorized observer must read real backend state').toBe(200);
  return boundaryBody(answer.json);
}

/** The new draft would appear at the head of the version-ordered page. */
export async function expectPolicyBackendDenied(page: Page, administrator: Page): Promise<void> {
  await requireBackendRefusalWithoutChange(
    () => readState(administrator, '/attendance/policies?limit=100'),
    () => portalBff(page, {
      method: 'POST', path: '/attendance/policies',
      body: {
        intent_id: randomUUID(),
        configuration: { sessions: [{ id: 'boundary-refusal' }], statuses: ['PRESENT', 'ABSENT'] },
      },
    }),
  );
}

/** Read the exact learner/version/maximum as the assigned teacher, then try
 * that same draft as finance. A refused PUT cannot append a grade version.
 */
export async function expectGradeBackendDenied(page: Page, teacher: Page, assessment: string): Promise<void> {
  const path = `/academic-publication/grades/drafts/${encodeURIComponent(assessment)}/cohort`;
  const cohort = await readState(teacher, path);
  expect(cohort.truncated, 'the complete synthetic roster is required').toBe(false);
  if (!Array.isArray(cohort.learners) || !cohort.learners.length) throw new Error('No seeded draft learner');
  const learner = boundaryBody(cohort.learners[0]);
  if (typeof learner.learner_id !== 'string' || typeof cohort.max_value !== 'string') {
    throw new Error('Malformed draft cohort');
  }
  const learnerId = learner.learner_id;
  const versions = Array.isArray(cohort.latest_versions) ? cohort.latest_versions.map(boundaryBody) : [];
  const current = versions.find((row) => row.learner_id === learner.learner_id);
  await requireBackendRefusalWithoutChange(
    () => readState(teacher, path),
    () => portalBff(page, {
      method: 'PUT',
      path: `/academic-publication/grades/drafts/${encodeURIComponent(assessment)}/${encodeURIComponent(learnerId)}`,
      body: {
        intent_id: randomUUID(), base_version: current?.version ?? null,
        value: '1', drafted_max_value: cohort.max_value,
      },
    }),
  );
}

async function recipientCapabilities(recipient: Page): Promise<unknown> {
  const items: unknown[] = [];
  let cursor = '';
  for (let count = 0; count < 10; count += 1) {
    const body = await readState(recipient, `/me/capabilities?surface=portal&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    expect(body.release_state).toBe('ADMITTED');
    const meta = boundaryBody(body.meta);
    expect(meta.complete).toBe(true);
    if (!Array.isArray(body.items)) throw new Error('No capability items');
    items.push(...body.items);
    if (meta.has_more === false) return items;
    if (typeof meta.next_cursor !== 'string' || !meta.next_cursor) throw new Error('Incomplete capability page');
    cursor = meta.next_cursor;
  }
  throw new Error('Capability observation exceeded its page bound');
}

/** A tenant school administrator can never satisfy the platform purpose:
 * PurposeElevationVerifier re-reads live operator authority and scope at USE.
 * The target is the dedicated tenant-less platform grantee, not a school
 * account: otherwise INV-AUTHZ-174 could mask the caller boundary. The teacher
 * remains the independent tenant-capability observer before and after. The
 * exact grantee's live platform grants are also read back from local stack B
 * before and after and must remain unchanged; the exact AUTH.ELEVATION.REQUIRED
 * refusal proves the caller fails before issuance.
 */
export async function expectPlatformGrantBackendDenied(page: Page, observer: Page, granteeId: string): Promise<void> {
  const grantsBefore = strandedOperatorGrants(granteeId);
  await requireBackendRefusalWithoutChange(
    () => recipientCapabilities(observer),
    () => portalBff(page, {
      method: 'POST', path: '/access/role-grants/platform',
      body: { intent_id: randomUUID(), principal_id: granteeId, reason: 'E2E role boundary refusal' },
    }),
    'AUTH.ELEVATION.REQUIRED',
  );
  expect(strandedOperatorGrants(granteeId), 'the refused attempt must not change the exact grantee\'s live platform grants').toEqual(grantsBefore);
}
