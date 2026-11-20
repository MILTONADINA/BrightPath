import {
  scenario0634,
  scenario0635,
  scenario0636,
  scenario0637,
  scenario0639,
  scenario0640,
  scenario0641,
} from './lms-assignment-model-anchor-scenarios.spec-helper';
import { LmsAssignmentsService } from './lms-assignments.service';

/**
 * Feature 65 row proofs. Each row id + requirement id drives the real services over the
 * in-memory model tables (only the database boundary is faked) through the scenario that
 * asserts every sentence of the row's Gherkin family.
 */
describe('feature 65 LMS assignment model rows', () => {
  it('BP-BLUEPRINT-0634-001 FR-001 refuses an absent, double or cross-school anchor and stores one valid anchor as a draft', async () => {
    await scenario0634();
    const prisma: any = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      user_roles: { findMany: jest.fn() },
      lms_assignments: { create: jest.fn() },
    };
    const err: any = await new LmsAssignmentsService(prisma)
      .create('u1', { title: 'HW', description: 'x' } as never, [
        { role: 'admin', organization_id: null },
      ])
      .catch((e) => e);
    expect(err).toMatchObject({
      code: 'ASSIGNMENT_ANCHOR_INVALID',
      details: { reason: 'no_anchor' },
    });
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0635-001 FR-002 binds an immutable policy at publication and supersedes instead of editing in place', async () => {
    await scenario0635();
  });

  it('BP-BLUEPRINT-0636-001 FR-003 enforces submission format and file reservation limits and keeps files dormant when disabled', async () => {
    await scenario0636();
  });

  it('BP-BLUEPRINT-0637-001 FR-004 keeps one attempt identity and returns the original receipt unchanged on retry', async () => {
    await scenario0637();
  });

  it('BP-BLUEPRINT-0639-001 FR-005 keeps lateness a derived fact and refuses a penalty score on the submission', async () => {
    await scenario0639();
  });

  it('BP-BLUEPRINT-0640-001 FR-006 refuses empty, wrong-type and competing payloads and retains the draft', async () => {
    await scenario0640();
  });

  it('BP-BLUEPRINT-0641-001 FR-007 preserves every submitted, resubmitted and withdrawn attempt version for audit', async () => {
    await scenario0641();
  });
});
