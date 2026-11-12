import { graphLmsAssignmentModelPolicy } from './graph-lms-assignment-model-policy-helper';
import { parseLmsAssignmentAnchor } from '../lms/lms-assignment-anchor.helper';
import { evaluateLmsPolicyInputs } from '../lms/lms-assignment-policy.helper';
import { assertLmsFileReservation } from '../lms/lms-assignment-file-reservation.helper';
import { deriveLateness } from '../lms/lms-lateness.helper';
import { validateLmsSubmissionPayload } from '../lms/lms-submission-payload.helper';
import {
  scenario0634,
  scenario0635,
  scenario0636,
  scenario0637,
  scenario0639,
  scenario0640,
  scenario0641,
} from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';

/**
 * BPB-LMS-ASSIGNMENT-MODEL D5 acceptance (feature 65). Each AC runs end to end through the
 * real services (LmsAssignmentsService, publish and extension, the attempt submit,
 * lifecycle and withdraw services, the audit and lateness-consequence services and the
 * file-upload service) over the in-memory model tables of lms-model-fake-prisma.
 */
describe('graph-lms-assignment-model acceptance', () => {
  it('the D2 facade is the services’ own rules, not a copy', () => {
    expect(graphLmsAssignmentModelPolicy.anchor).toBe(parseLmsAssignmentAnchor);
    expect(graphLmsAssignmentModelPolicy.policyInputs).toBe(
      evaluateLmsPolicyInputs,
    );
    expect(graphLmsAssignmentModelPolicy.fileReservation).toBe(
      assertLmsFileReservation,
    );
    expect(graphLmsAssignmentModelPolicy.submissionPayload).toBe(
      validateLmsSubmissionPayload,
    );
    expect(graphLmsAssignmentModelPolicy.lateness).toBe(deriveLateness);
  });

  it('BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor', async () => {
    await scenario0634();
  });

  it('BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication', async () => {
    await scenario0635();
  });

  it('BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format', async () => {
    await scenario0636();
  });

  it('BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp', async () => {
    await scenario0637();
  });

  it('BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score', async () => {
    await scenario0639();
  });

  it('BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy', async () => {
    await scenario0640();
  });

  it('BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt', async () => {
    await scenario0641();
  });
});
