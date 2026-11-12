import { DomainException } from '../common/errors/domain.exception';
import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';
import { AdmissionsLeadFollowUpDto } from './dto/admissions-lead-staff.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_OTHER_SCHOOL,
  LEAD_OWNER,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// FR-020 (INV-SEC-005, INV-SEC-020, INV-SEC-014, features/feature-04-admissions.md).
// The pre-authentication lead ceremony is opaque (no existence leak), isolated and
// abuse-bounded, and no log, audit fact or outbox fact carries the visitor's name or
// contact.

const NAME = 'Zanele Secretname';
const CONTACT = 'zanele.secret@example.test';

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

async function failure(promise: Promise<unknown>): Promise<DomainException> {
  return (await promise.then(
    () => undefined,
    (e: unknown) => e,
  )) as DomainException;
}

describe('FR-020 opaque pre-authentication lead ceremony', () => {
  it('answers a new lead, a duplicate and a spent contact budget with the same body', async () => {
    const fresh = await leadHarness();
    const created = await fresh.intake.submit(submission());
    const duplicate = await fresh.intake.submit(submission());
    const spent = await (
      await leadHarness({
        rateAllowed: (id) => !id.startsWith('admissions-lead:contact:'),
      })
    ).intake.submit(submission());

    expect(duplicate).toEqual(created);
    expect(spent).toEqual(created);
  });

  it('answers every refusal cause with one identical code and message', async () => {
    const causes = await Promise.all(
      [
        leadHarness({ policies: [] }).then((h) =>
          h.intake.submit(submission()),
        ),
        leadHarness({ target: null }).then((h) =>
          h.intake.submit(submission()),
        ),
        leadHarness().then((h) =>
          h.intake.submit(submission({ declares_adult_submitter: false })),
        ),
        leadHarness().then((h) =>
          h.intake.submit(submission({ notice_version: 'old' })),
        ),
        leadHarness().then((h) =>
          h.intake.submit(submission({ contact_value: 'bad' })),
        ),
      ].map(failure),
    );

    expect(new Set(causes.map((e) => `${e.code}|${e.message}`)).size).toBe(1);
    expect(causes[0].message).not.toContain(NAME);
    expect(causes[0].message).not.toContain(CONTACT);
  });

  it('never carries the name or contact in an audit fact, an outbox fact or a counter key', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    const emitted = JSON.stringify([
      h.audit.logAwait.mock.calls,
      h.outbox.all(),
      h.limits.check.mock.calls,
    ]);
    expect(emitted).not.toContain('Zanele');
    expect(emitted).not.toContain('zanele');
    expect(emitted).not.toContain('example.test');
  });

  it('writes the public audit fact with no actor, no address and no user agent', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    const [fact] = h.audit.logAwait.mock.calls[0] as [Record<string, unknown>];
    expect(fact.userId).toBeNull();
    expect(fact).not.toHaveProperty('ipAddress');
    expect(fact).not.toHaveProperty('userAgent');
  });

  it('derives the school on the server: the body has no school and the stored lead has the mapped one', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    expect(Object.keys(submission())).not.toContain('organization_id');
    expect(h.tables.admission_leads[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
    });
  });

  it('keeps a foreign school and an unknown lead indistinguishable on the staff route', async () => {
    const h = await leadHarness({
      leads: [seededLead()],
      grantSource: grantsByUser({
        [LEAD_STAFF]: [LEAD_SCHOOL],
        [LEAD_OWNER]: [LEAD_SCHOOL],
      }),
    });
    const dto = (school: string) =>
      Object.assign(new AdmissionsLeadFollowUpDto(), {
        intent_id: 'intent-fr020-probe-01',
        organization_id: school,
        purpose: LEAD_PURPOSE,
        channel: 'EMAIL',
        disposition: 'CONTACTED',
        assigned_owner_id: LEAD_OWNER,
      });

    const foreign = await failure(
      h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        dto(LEAD_OTHER_SCHOOL),
        LEAD_STAFF,
      ),
    );
    const unknown = await failure(
      h.followUps.record(
        LEAD_TENANT,
        '80000000-0000-0000-0000-0000000f9999',
        dto(LEAD_SCHOOL),
        LEAD_STAFF,
      ),
    );

    expect(foreign.code).toBe(unknown.code);
    expect(foreign.message).toBe(unknown.message);
  });
});
