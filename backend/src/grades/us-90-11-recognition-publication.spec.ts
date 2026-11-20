import { randomUUID } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import { AwardProjectionService } from './award-projection.service';
import { AwardProjectionController } from './award-projection.controller';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { TranscriptRecognitionController } from './transcript-recognition.controller';
import { makeTable } from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

/**
 * US-90.11 (BP-BLUEPRINT-0589-AC-001): reaching an example 3.5 GPA publishes nothing; under
 * an approved rule recognition goes only to the rule's audience and only where the issuer
 * disclosure policy names the award; a linked correction and a withdrawal keep the original
 * award and projection and stop new disclosure. Exercised through the award-projection and
 * recognition controllers and services over the migration-equivalent tables, with the real
 * school-scope helpers.
 */

const TENANT = 'tenant-A';
const REGISTRAR = 'registrar-1';
const SCHOOL = 'school-1';
const SIBLING = 'school-2';
const ISSUER = 'univ-issuer-01';
const OTHER_ISSUER = 'univ-issuer-02';
const CODE = 'HONOURS';
const LEARNER = '30000000-0000-4000-8000-000000000011';
const TIED_LEARNER = '30000000-0000-4000-8000-000000000012';
const SIBLING_LEARNER = '30000000-0000-4000-8000-000000000013';
const REQUEST = '40000000-0000-4000-8000-000000000011';

const sequence = () => {
  let next = 0;
  return (row: Row) => {
    next += 1;
    row.recorded_seq = next;
  };
};
const byTenantIntent = (r: Row, d: Row) =>
  r.tenant_id === d.tenant_id && r.intent_id === d.intent_id;

function setup() {
  const decisions: Row[] = [];
  const projections: Row[] = [];
  const policies: Row[] = [];
  const db: Row = {
    students: makeTable([
      ...[LEARNER, TIED_LEARNER].map((id) => ({
        id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: null,
        deleted_at: null,
      })),
      {
        id: SIBLING_LEARNER,
        tenant_id: TENANT,
        organization_id: SIBLING,
        profile_id: null,
        deleted_at: null,
      },
    ]),
    user_roles: makeTable([
      {
        user_id: REGISTRAR,
        tenant_id: TENANT,
        role: 'registrar',
        organization_id: SCHOOL,
      },
    ]),
    transcript_requests: makeTable([
      {
        id: REQUEST,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
      },
    ]),
    // The learner has reached a 3.5 GPA. No service below may read it to recognise anything.
    gpa_projections: makeTable([
      { tenant_id: TENANT, student_id: LEARNER, gpa: '3.5', version_no: 1 },
    ]),
    transcript_award_rules: makeTable([], [byTenantIntent]),
    transcript_award_decisions: makeTable(
      decisions,
      [byTenantIntent],
      sequence(),
    ),
    transcript_award_projections: makeTable(projections, [
      byTenantIntent,
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.student_id === d.student_id &&
        r.award_code === d.award_code &&
        r.projection_no === d.projection_no,
    ]),
    transcript_disclosure_policies: makeTable(policies, [byTenantIntent]),
  };
  db.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(db));
  const audit = { logAwait: jest.fn(async () => undefined) };
  const awards = new AwardProjectionController(
    new AwardProjectionService(db as never, audit as never),
  );
  const recognition = new TranscriptRecognitionController(
    new TranscriptRecognitionService(db as never, audit as never),
    new TranscriptRecognitionReadService(db as never, audit as never),
  );
  const req = {
    user: { sub: REGISTRAR, tenant_id: TENANT },
    authorizedRoles: ['registrar'],
  } as never;
  return { db, awards, recognition, req, decisions, projections, policies };
}

const ruleDto = () =>
  ({
    intent_id: randomUUID(),
    award_code: CODE,
    eligibility: 'approved_award_decision',
    exclusions: 'withdrawn_or_pending',
    ties: 'not_ranked',
    correction: 'linked_correction',
    consent: 'granted_required',
    audience: 'issuer_transcript',
    publication: 'on_approved_decision',
  }) as never;
const decisionDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: randomUUID(),
    student_id: LEARNER,
    award_code: CODE,
    status: 'approved',
    consent: 'granted',
    ...over,
  }) as never;
const publishDto = (studentId = LEARNER) =>
  ({
    intent_id: randomUUID(),
    student_id: studentId,
    award_code: CODE,
  }) as never;
const policyDto = (issuerId: string) =>
  ({
    intent_id: randomUUID(),
    issuer_id: issuerId,
    disclosed_recognition_fields: [CODE],
  }) as never;
const fieldsQuery = (issuerId: string) => ({ issuer_id: issuerId }) as never;

describe('US-90.11 (BP-BLUEPRINT-0589-AC-001) recognition needs a versioned award and a lawful disclosure decision', () => {
  it('US-90.11 a 3.5 GPA with no rule and no decision publishes nothing, automatically or on request', async () => {
    const env = setup();
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);

    await expect(
      env.awards.publish(publishDto(), env.req),
    ).rejects.toMatchObject({
      response: { code: 'AWARD.RULE.NOT_CONFIGURED' },
    });
    await env.awards.activateRule(ruleDto(), env.req);
    await expect(
      env.awards.publish(publishDto(), env.req),
    ).rejects.toMatchObject({ response: { code: 'AWARD.DECISION.NONE' } });

    expect(env.projections).toHaveLength(0);
    const fields = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(ISSUER),
      env.req,
    );
    expect(fields.published).toEqual([]);
  });

  it('US-90.11 under an approved rule recognition reaches the rule audience and an issuer whose policy names it; ties are not ranked; a pending learner is excluded', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);
    await env.recognition.recordAwardDecision(decisionDto(), env.req);
    await env.recognition.recordAwardDecision(
      decisionDto({ student_id: TIED_LEARNER }),
      env.req,
    );

    const first = await env.awards.publish(publishDto(), env.req);
    const tied = await env.awards.publish(publishDto(TIED_LEARNER), env.req);
    for (const row of [first, tied]) {
      expect(row).toMatchObject({
        outcome: 'recognised',
        published: true,
        audience: 'issuer_transcript',
        rule_version_no: 1,
      });
      // not_ranked: a tie is two independent recognitions, never an order.
      expect(Object.keys(row)).not.toContain('rank');
    }

    // Audience: the issuer whose policy names the award carries it; another issuer does not.
    const named = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(ISSUER),
      env.req,
    );
    expect(named.published).toContain(CODE);
    const other = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(OTHER_ISSUER),
      env.req,
    );
    expect(other.published).toEqual([]);

    // Exclusion: a pending decision is withheld under the same rule and never published.
    await env.recognition.recordAwardDecision(
      decisionDto({
        student_id: TIED_LEARNER,
        status: 'pending',
        consent: 'granted',
      }),
      env.req,
    );
    const excluded = await env.awards.publish(
      publishDto(TIED_LEARNER),
      env.req,
    );
    expect(excluded).toMatchObject({
      outcome: 'withheld',
      withheld_reason: 'no_approved_award',
      published: false,
    });
  });

  it('US-90.11 a linked correction and a withdrawal keep the original award and projection and refuse new disclosure', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);
    const original = await env.recognition.recordAwardDecision(
      decisionDto(),
      env.req,
    );
    const published = await env.awards.publish(publishDto(), env.req);
    expect(published.published).toBe(true);

    // A source result is corrected, then the learner withdraws permission.
    const correction = await env.recognition.recordAwardDecision(
      decisionDto({
        status: 'withdrawn',
        consent: 'withdrawn',
        corrects_decision_id: original.id,
      }),
      env.req,
    );
    const afterWithdrawal = await env.awards.publish(publishDto(), env.req);
    expect(afterWithdrawal).toMatchObject({
      projection_no: 2,
      outcome: 'withheld',
      published: false,
    });

    // The original decision and the first projection are retained untouched; the
    // correction is a separate row that links back to the original.
    expect(correction.corrects_decision_id).toBe(original.id);
    expect(env.decisions.find((row) => row.id === original.id)).toMatchObject({
      status: 'approved',
      consent: 'granted',
      corrects_decision_id: null,
    });
    expect(
      env.projections.find((row) => row.id === published.id),
    ).toMatchObject({
      projection_no: 1,
      outcome: 'recognised',
      published: true,
    });

    // New unauthorized disclosure is refused at the transcript read path.
    const fields = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(ISSUER),
      env.req,
    );
    expect(fields.published).not.toContain(CODE);
  });

  it('US-90.11 a registrar cannot record a decision for, or read recognition of, a learner in a sibling school', async () => {
    const env = setup();
    await expect(
      env.recognition.recordAwardDecision(
        decisionDto({ student_id: SIBLING_LEARNER }),
        env.req,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(env.decisions).toHaveLength(0);

    const sibling = setup();
    sibling.db.transcript_requests.rows[0].organization_id = SIBLING;
    await expect(
      sibling.recognition.recognitionFields(
        REQUEST,
        fieldsQuery(ISSUER),
        sibling.req,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('US-90.11 the registrar who publishes can list the learner projections; a sibling-school registrar cannot', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    await env.recognition.recordAwardDecision(decisionDto(), env.req);
    await env.awards.publish(publishDto(), env.req);
    const listed = await env.awards.list(LEARNER, env.req);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ outcome: 'recognised', published: true });
    env.db.user_roles.rows[0].organization_id = SIBLING;
    await expect(env.awards.list(LEARNER, env.req)).rejects.toBeDefined();
  });
});

describe('BP-BLUEPRINT-0589-001 FR-021 / FR-022 / US-90.11 recognition is a versioned award projection', () => {
  it('BP-BLUEPRINT-0589-001 FR-021 re-activating the rule is a new version, and a decision without granted consent is withheld while a granted one reaches only the rule audience', async () => {
    const env = setup();
    const v1 = await env.awards.activateRule(ruleDto(), env.req);
    const v2 = await env.awards.activateRule(ruleDto(), env.req);
    expect(v2.rule_version_no).toBe(v1.rule_version_no + 1);
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);

    await env.recognition.recordAwardDecision(
      decisionDto({ consent: 'not_given' }),
      env.req,
    );
    const noConsent = await env.awards.publish(publishDto(), env.req);
    expect(noConsent).toMatchObject({
      outcome: 'withheld',
      withheld_reason: 'consent_not_granted',
      published: false,
      rule_version_no: v2.rule_version_no,
    });

    await env.recognition.recordAwardDecision(decisionDto(), env.req);
    const granted = await env.awards.publish(publishDto(), env.req);
    expect(granted).toMatchObject({
      outcome: 'recognised',
      published: true,
      audience: 'issuer_transcript',
      projection_no: 2,
    });
    // The earlier withheld projection is kept, not rewritten.
    expect(env.projections[0]).toMatchObject({
      projection_no: 1,
      outcome: 'withheld',
    });
    const other = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(OTHER_ISSUER),
      env.req,
    );
    expect(other.published).toEqual([]);
  });

  it('BP-BLUEPRINT-0589-001 FR-022 withdrawing permission keeps the original award and its linked correction and refuses any later disclosure', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);
    const original = await env.recognition.recordAwardDecision(
      decisionDto(),
      env.req,
    );
    await env.awards.publish(publishDto(), env.req);
    const withdrawal = await env.recognition.recordAwardDecision(
      decisionDto({
        status: 'approved',
        consent: 'withdrawn',
        corrects_decision_id: original.id,
      }),
      env.req,
    );
    expect(withdrawal.corrects_decision_id).toBe(original.id);
    expect(env.decisions).toHaveLength(2);
    expect(env.decisions[0]).toMatchObject({
      id: original.id,
      consent: 'granted',
    });
    const after = await env.awards.publish(publishDto(), env.req);
    expect(after).toMatchObject({ published: false, outcome: 'withheld' });
    expect(
      (
        await env.recognition.recognitionFields(
          REQUEST,
          fieldsQuery(ISSUER),
          env.req,
        )
      ).published,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0589-001 US-90.11 recording an approved decision under an active rule publishes nothing until a publication is requested', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    await env.recognition.approveDisclosurePolicy(policyDto(ISSUER), env.req);
    await env.recognition.recordAwardDecision(decisionDto(), env.req);
    // The learner's cached 3.5 GPA and an approved decision alone create no projection.
    expect(env.projections).toHaveLength(0);
    expect(env.decisions).toHaveLength(1);
    const listed = await env.awards.list(LEARNER, env.req).catch((e) => e);
    expect(listed).toBeInstanceOf(NotFoundException);
  });
});

describe('BP-BLUEPRINT-0591-001 FR-025 / US-90.13 transcript recognition fields need award and issuer policy', () => {
  it('BP-BLUEPRINT-0591-001 FR-025 a field appears only when an approved award and the issuer policy both name it', async () => {
    // Policy without any award decision: absent.
    const policyOnly = setup();
    await policyOnly.recognition.approveDisclosurePolicy(
      policyDto(ISSUER),
      policyOnly.req,
    );
    expect(
      (
        await policyOnly.recognition.recognitionFields(
          REQUEST,
          fieldsQuery(ISSUER),
          policyOnly.req,
        )
      ).published,
    ).toEqual([]);

    // Approved award without that issuer's policy: absent.
    const awardOnly = setup();
    await awardOnly.awards.activateRule(ruleDto(), awardOnly.req);
    await awardOnly.recognition.recordAwardDecision(
      decisionDto(),
      awardOnly.req,
    );
    await awardOnly.awards.publish(publishDto(), awardOnly.req);
    expect(
      (
        await awardOnly.recognition.recognitionFields(
          REQUEST,
          fieldsQuery(ISSUER),
          awardOnly.req,
        )
      ).published,
    ).toEqual([]);

    // Both: present, and only for the issuer whose policy names it.
    const both = setup();
    await both.awards.activateRule(ruleDto(), both.req);
    await both.recognition.approveDisclosurePolicy(policyDto(ISSUER), both.req);
    await both.recognition.recordAwardDecision(decisionDto(), both.req);
    await both.awards.publish(publishDto(), both.req);
    const present = await both.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(ISSUER),
      both.req,
    );
    expect(present.published).toEqual([CODE]);
    const otherIssuer = await both.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(OTHER_ISSUER),
      both.req,
    );
    expect(otherIssuer.published).toEqual([]);
  });

  it('BP-BLUEPRINT-0591-001 US-90.13 a held award stays a private projection when the issuer policy omits it, and no consent is implied', async () => {
    const env = setup();
    await env.awards.activateRule(ruleDto(), env.req);
    // The issuer policy names a different recognition field, not this award.
    await env.recognition.approveDisclosurePolicy(
      {
        intent_id: randomUUID(),
        issuer_id: ISSUER,
        disclosed_recognition_fields: ['DEANS_LIST'],
      } as never,
      env.req,
    );
    await env.recognition.recordAwardDecision(decisionDto(), env.req);
    const projection = await env.awards.publish(publishDto(), env.req);
    expect(projection.outcome).toBe('recognised');

    const fields = await env.recognition.recognitionFields(
      REQUEST,
      fieldsQuery(ISSUER),
      env.req,
    );
    expect(fields.published).not.toContain(CODE);
    // The private projection persists for the registrar.
    const listed = await env.awards.list(LEARNER, env.req);
    expect(listed).toHaveLength(1);

    // Without a consent grant the same award never reaches the transcript.
    const noConsent = setup();
    await noConsent.awards.activateRule(ruleDto(), noConsent.req);
    await noConsent.recognition.approveDisclosurePolicy(
      policyDto(ISSUER),
      noConsent.req,
    );
    await noConsent.recognition.recordAwardDecision(
      decisionDto({ consent: 'not_given' }),
      noConsent.req,
    );
    await noConsent.awards.publish(publishDto(), noConsent.req);
    expect(
      (
        await noConsent.recognition.recognitionFields(
          REQUEST,
          fieldsQuery(ISSUER),
          noConsent.req,
        )
      ).published,
    ).toEqual([]);
  });
});
