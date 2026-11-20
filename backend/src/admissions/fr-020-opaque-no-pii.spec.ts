import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';
import { DomainException } from '../common/errors/domain.exception';
import {
  LEAD_PURPOSE,
  leadHarness,
} from './testing/admissions-lead.spec-helper';

// FR-020 (INV-SEC-005, INV-SEC-014, INV-SEC-020, features/feature-04-admissions.md).
// The real lead intake service: pre-authentication answers are opaque, and no audit
// fact, outbox fact or counter key carries applicant identity or contact data.

const NAME = 'Nomsa Hiddenname';
const CONTACT = 'nomsa.hidden@example.test';

function submission(over: Partial<AdmissionsLeadSubmitDto> = {}) {
  return Object.assign(new AdmissionsLeadSubmitDto(), {
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    contact_name: NAME,
    contact_value: CONTACT,
    notice_version: 'notice-1',
    declares_adult_submitter: true,
    ...over,
  });
}

describe('INV-SEC-005 INV-SEC-014 INV-SEC-020 FR-020: opaque pre-authentication lead ceremony without applicant data in facts', () => {
  it('answers a duplicate like a new lead and emits no name or contact anywhere', async () => {
    const h = await leadHarness();
    const created = await h.intake.submit(submission());
    const duplicate = await h.intake.submit(submission());
    const refused = await h.intake
      .submit(submission({ declares_adult_submitter: false }))
      .catch((e: unknown) => e as DomainException);

    expect(duplicate).toEqual(created);
    expect(refused).toBeInstanceOf(DomainException);
    const emitted = JSON.stringify([
      h.audit.logAwait.mock.calls,
      h.outbox.all(),
      h.limits.check.mock.calls,
      (refused as DomainException).message,
    ]);
    expect(emitted).not.toContain('Nomsa');
    expect(emitted).not.toContain('nomsa');
    expect(emitted).not.toContain('example.test');
  });
});
