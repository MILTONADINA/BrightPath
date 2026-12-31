import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  APPROVER_FAMILIES,
  approverOperation,
} from '../approver-grants/approver-families';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import {
  RETIRED_SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITIES,
  SCHOOL_CAPABILITY_PAIRS,
  isSchoolCapability,
} from '../auth/role-grants/school-capability.catalogue';
import { TIMETABLE_CATALOGUE_OPERATION_ID } from '../common/capabilities/timetable.capabilities';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { readerRolesHolding } from '../auth/role-grants/school-capability-reader-roles.helper';

describe('FR-080 the closed school capability catalogue', () => {
  const ids = Object.keys(SCHOOL_CAPABILITIES);

  it('lists no grant-management, approver or role operation', () => {
    const forbidden = ids.filter(
      (id) =>
        id.startsWith('access.') ||
        id.startsWith('school.named_approver.') ||
        (rolesHolding(id).length > 0 && !SCHOOL_CAPABILITIES[id].namedOnly),
    );
    expect(forbidden).toEqual([]);
    // Feature 30, "Who may create a grade level": the one role operation that
    // is also grantable by name, and no role holds it through the reader.
    expect(ids.filter((id) => SCHOOL_CAPABILITIES[id].namedOnly)).toEqual([
      'BP-ACADEMIC-LEVEL-001',
    ]);
    expect(readerRolesHolding('BP-ACADEMIC-LEVEL-001')).toEqual([]);
    expect(ids.length).toBeGreaterThan(300);
  });

  it('holds no wildcard and names a spec place and a factor per entry', () => {
    for (const id of ids) {
      expect(id).not.toContain('*');
      expect(SCHOOL_CAPABILITIES[id].spec).toMatch(/^\d\d:(\d+|FR-\d{3})$/);
      expect(['REQUIRED', 'NONE']).toContain(SCHOOL_CAPABILITIES[id].mfa);
    }
  });

  it('pairs listed capabilities or approver families, each pair once', () => {
    const approver = (id: string) =>
      APPROVER_FAMILIES.some((family) => approverOperation(family) === id);
    const seen = new Set<string>();
    for (const [a, b] of SCHOOL_CAPABILITY_PAIRS) {
      expect([a, isSchoolCapability(a) || approver(a)]).toEqual([a, true]);
      expect([b, isSchoolCapability(b) || approver(b)]).toEqual([b, true]);
      expect(isSchoolCapability(a) || isSchoolCapability(b)).toBe(true);
      expect(a).not.toBe(b);
      seen.add([a, b].sort().join(' '));
    }
    expect(seen.size).toBe(SCHOOL_CAPABILITY_PAIRS.length);
    for (const pair of [
      'payroll.approve payroll.prepare',
      'ict.integration.apply ict.integration.propose',
      'lms.quiz.accommodation.record school.named_approver.quiz.accommodation',
      'timetable.draft timetable.publish',
    ])
      expect([pair, seen.has(pair)]).toEqual([pair, true]);
  });

  it.each([
    'assignment.publish',
    'lms.assignment.publish',
    'lms.discussion.topic.publish',
    'lms.forum.publish',
    'lms.quiz.publish',
    'alumni.event.publish',
    'alumni.story.publish',
    'employment.schedule.publish',
    'recognition.award.publish',
    'TERTIARY_OFFERING_CREATE',
    'alumni.invite',
    'alumni.community.link',
    'lms.unlocking.override',
    'employment.terms.notice',
  ])('asks a second factor for %s', (id) => {
    expect(SCHOOL_CAPABILITIES[id].mfa).toBe('REQUIRED');
  });

  it('leaves the leave decision without one', () => {
    expect(SCHOOL_CAPABILITIES['employment.leave.decide'].mfa).toBe('NONE');
  });

  it.each([
    ...['fund', 'fund_policy', 'provider', 'provider_policy'].flatMap(
      (kind) => [
        `finance.governance.${kind}.draft`,
        `finance.governance.${kind}.publish`,
      ],
    ),
    'privacy.erasure.approve',
    'privacy.erasure.execute',
    'privacy.case.read',
    'privacy.hold.write',
    'alumni.outcomes.regulator.submit',
    'alumni.outcomes.regulator.correct',
    'alumni.outcomes.employment.read',
    'alumni.outcomes.geography.read',
    'counseling.disclose.receive',
    'communication.broadcast.send',
    'communication.evidence.read',
    'communication.outbox.enqueue',
    'security.login_attempts.clear',
    // No spec row names the act: not added.
    'counseling.case.open',
    'counseling.case.reassign',
    'counseling.policy.draft',
    'counseling.policy.publish',
    'counseling.safeguarding.release',
    'record-boundaries.report-card.issue.read',
    'transcript.interim.read',
    'transcript.issuance.read',
    'transcript.issuance.retrieve',
    'academic.option_selection.validate',
    'employment.transition.read',
    'alumni.quiet_hours.propose',
    'finance.procurement.draft',
    'tertiary.hostel.allocate',
    'tertiary.hostel.manage',
    'tertiary.hostel.residency',
    'tertiary.hostel.view',
    // Deferred: a grant alone unblocks nothing there.
    'clinical.screening_protocol.approve',
    'clinical.read_purpose.configure',
    'clinical.medication_policy.configure',
    'placement.appeal_policy.configure',
    'alumni.identity.bind',
    'lms.quiz.offline_source.configure',
    'tertiary.registration.fee_policy.configure',
    'employment.work_calendar.configure',
    // Deferred: no route on dev or a pushed branch asks the id.
    'tvet.assessor_qualification.request',
    'tvet.placement_record.request',
    'developmental_milestone.definition.draft',
    'staff_subject_assignment.draft',
    'activity.certificate.draft',
    'security.duty_rule.draft',
    'evidence_hold.draft',
    'national_exam_result.draft',
  ])('leaves %s refused', (id) => {
    expect(isSchoolCapability(id)).toBe(false);
  });

  it.each([
    'timetable.view',
    'timetable.draft',
    'timetable.publish',
    'timetable.withdraw',
    'timetable.exception.record',
    'timetable.utilization.read',
    'timetable.policy.configure',
    'CLINICAL_ENCOUNTER_CREATE',
    'CLINICAL_CONTENT_READ',
    'tertiary.office.policy.record',
    'counseling.note.read',
    // Feature 06: separate boarding acts (06:221).
    'boarding.placement.record',
    'boarding.occupancy.record',
    'boarding.roll_call.record',
    'boarding.leave.approve',
    'boarding.departure.record',
    'boarding.handover.record',
    'boarding.return.record',
    'boarding.welfare.record',
    'boarding.welfare.read',
    'employment.transition.record',
    'record-boundaries.report-card.issue',
    'transcript.issue',
    'TERTIARY_REGISTRATION_SUBMIT',
    // The staff grant admission's LMS ids.
    'lms.assignment.publish',
    'lms.assignment.extend',
    'lms.assignment.lateness.read',
    'lms.assignment.lateness.decide',
    'lms.quiz.attempts_read',
    'lms.quiz.publish',
    'lms.attempt.extend',
    'lms.attempt.reconcile',
    'lms.quiz.author',
    // Feature 65 Creator authority: the assignment-authoring capability.
    'lms.assignment.author',
    'communication.outbox.read',
    'staff.directory.read',
    // Feature 62 FR-011: composing and dispatching are two capabilities.
    'institution-model.communication.compose',
    'institution-model.communication.dispatch',
  ])('lists %s', (id) => {
    expect(isSchoolCapability(id)).toBe(true);
  });

  it('names a registered requirement only where its own operation cites one', () => {
    const registered = new Set(
      readFileSync(
        resolve(
          __dirname,
          '../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
        ),
        'utf8',
      )
        .split('\n')
        .map((line) => line.split(',')[3]),
    );
    const named = ids.filter((id) => SCHOOL_CAPABILITIES[id].requirement);
    expect(named).toHaveLength(26);
    expect(
      named.filter(
        (id) => !registered.has(String(SCHOOL_CAPABILITIES[id].requirement)),
      ),
    ).toEqual([]);
    expect(SCHOOL_CAPABILITIES['finance.correction.approve'].requirement).toBe(
      'BP-FIN-CORRECTION-001',
    );
    expect(SCHOOL_CAPABILITIES['department.read'].requirement).toBeUndefined();
  });

  // The timetable map's operation ids are the requirement ids themselves.
  it('takes each requirement from the source its own operation cites', () => {
    const cited = new Map<string, string>(
      RELEASE_CATALOGUE_ENTRIES.map((e) => [
        e.catalogue_operation_id,
        e.requirement_id,
      ]),
    );
    const timetable: Readonly<Record<string, string>> =
      TIMETABLE_CATALOGUE_OPERATION_ID;
    const named = ids.filter((id) => SCHOOL_CAPABILITIES[id].requirement);
    // A named-only row is itself a registered requirement id, not an operation
    // id, so it cites itself (feature 30, "Who may create a grade level").
    const own = named.filter(
      (id) =>
        !id.startsWith('institution_model.') &&
        !SCHOOL_CAPABILITIES[id].namedOnly,
    );
    expect(
      named
        .filter((id) => SCHOOL_CAPABILITIES[id].namedOnly)
        .map((id) => [id, SCHOOL_CAPABILITIES[id].requirement]),
    ).toEqual([['BP-ACADEMIC-LEVEL-001', 'BP-ACADEMIC-LEVEL-001']]);
    expect(own.map((id) => [id, SCHOOL_CAPABILITIES[id].requirement])).toEqual(
      own.map((id) => [id, timetable[id] ?? cited.get(id)]),
    );
    // Dev's institution-model rows: the ids are no operation ids and no release
    // row cites these requirements yet, so each pair is pinned as dev has it.
    const rest = named.filter((id) => id.startsWith('institution_model.'));
    expect(rest.map((id) => [id, SCHOOL_CAPABILITIES[id].requirement])).toEqual(
      [
        [
          'institution_model.message_consent.record',
          'BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001',
        ],
        ['institution_model.outcome_access.read', 'BP-BLUEPRINT-0493-001'],
        ['institution_model.outcome_approval.record', 'BP-BLUEPRINT-0493-001'],
        ['institution_model.source_claim.record', 'BP-BLUEPRINT-0494-001'],
        ['institution_model.source_claim.replay', 'BP-BLUEPRINT-0494-001'],
        [
          'institution_model.thank_you.dispatch',
          'BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001',
        ],
        [
          'institution_model.thank_you.queue',
          'BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001',
        ],
      ],
    );
  });

  it('keeps a closed list of the retired ids, none of them issuable (FR-089)', () => {
    const retired = [
      ...['fund', 'fund_policy', 'provider', 'provider_policy'].flatMap(
        (kind) => [
          `finance.governance.${kind}.draft`,
          `finance.governance.${kind}.publish`,
        ],
      ),
      'privacy.erasure.approve',
      'privacy.erasure.execute',
      'privacy.case.read',
      'privacy.hold.write',
      'alumni.outcomes.regulator.submit',
      'alumni.outcomes.regulator.correct',
      'alumni.outcomes.employment.read',
      'alumni.outcomes.geography.read',
    ];
    expect([...(RETIRED_SCHOOL_CAPABILITIES ?? [])].sort()).toEqual(
      [...retired].sort(),
    );
    expect(retired.filter(isSchoolCapability)).toEqual([]);
  });

  it.each([
    'payroll.payslip.read-own',
    'profile.claims.read',
    'school.create',
    'secret.inspect',
    'recognition.audience.read_own',
    'toString',
  ])('refuses %s', (id) => {
    expect(isSchoolCapability(id)).toBe(false);
  });
});
