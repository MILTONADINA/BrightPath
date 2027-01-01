/**
 * Feature 30 FR-095: the words a school sees for each capability of the closed
 * catalogue (school-capability.catalogue.ts, which owns the ids). Each label
 * says what the person will be able to do, no more than the cited spec line.
 * The check runs one way: a catalogued id without a label fails; a label whose
 * id has left the catalogue is only reported. Literal data only.
 */

export interface SchoolCapabilityLabel {
  readonly label: string;
  /** The module heading the picker groups by. */
  readonly group: string;
}

const GROUPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'Duty rules': {
    'access.duty_conflicts.draft': 'Draft school duty-conflict rules',
  },
  'Integrations and retries': {
    'api.replay.effect.reconcile':
      'Check an unconfirmed external action with its provider',
    'api.replay.status.read': 'View requests awaiting confirmation',
    'provider.callback.receipt.read': 'View provider callback receipts',
    'provider.callback.reconcile':
      'Record the outcome of a provider callback receipt',
  },
  'Staff employment records': {
    'hr.employment.create': 'Record staff employment',
    'hr.employment.version': 'Change staff employment terms',
    'hr.employment.read': 'View staff employment records',
    'hr.exit.schedule': 'Schedule and cancel staff exits',
    'hr.linkage.read': 'Review staff record links and possible duplicates',
    'hr.partition.contact.read': 'Read staff contact details',
    'hr.partition.identity.read':
      'Read staff identity and right-to-work evidence',
    'hr.partition.safeguarding.read': 'Read staff safeguarding check results',
    'hr.partition.qualifications.read': 'Read staff qualification records',
    'hr.partition.health.read': 'Read staff health and accommodation records',
    'hr.partition.conduct.read': 'Read staff conduct and grievance records',
    'hr.partition.performance.read': 'Read staff performance records',
    'hr.partition.compensation.read': 'Read staff compensation terms',
    'hr.partition.bank_tax.read': 'Read staff bank and tax details',
    'hr.partition.contact.write': 'Record staff contact details',
    'hr.partition.identity.write':
      'Record staff identity and right-to-work records',
    'hr.partition.safeguarding.write':
      'Record staff safeguarding check results',
    'hr.partition.qualifications.write': 'Record staff qualification records',
    'hr.partition.health.write':
      'Record staff health and accommodation records',
    'hr.partition.conduct.write': 'Record staff conduct and grievance records',
    'hr.partition.performance.write': 'Record staff performance records',
    'hr.partition.compensation.write': 'Record staff compensation terms',
    'hr.partition.bank_tax.write': 'Record staff bank and tax details',
    'hr.linkage.verify': 'Link two staff records of one person',
  },
  Examinations: {
    EXAM_ACCOMMODATION_DECIDE: 'Decide exam accommodation requests',
    EXAM_ATTENDANCE_RECORD: 'Record attendance at exams',
    EXAM_CONFIG_ADMINISTER: 'Set up exam configuration',
    EXAM_ELIGIBILITY_DECIDE: 'Decide who is eligible to sit an exam',
    EXAM_INTEGRITY_DECIDE: 'Decide exam integrity cases',
    EXAM_INVIGILATOR_ADMINISTER: 'Manage exam invigilators',
    EXAM_PERIOD_ADMINISTER: 'Manage exam periods',
    EXAM_REGISTRATION_DECIDE: 'Decide exam registrations',
    EXAM_RESULT_MODERATE: 'Moderate exam results',
    EXAM_RESULT_PUBLISH: 'Publish exam results',
    EXAM_RESULT_RECORD: 'Record exam results',
    EXAM_SCHEDULE_PUBLISH: 'Publish the exam timetable',
    EXAM_SEAT_PLAN_PUBLISH: 'Publish exam seating plans',
    EXAM_SEAT_RESERVE: 'Reserve exam seats',
  },
  'Curriculum and certification': {
    CURRICULUM_EDIT: 'Edit and publish the curriculum',
    'tvet.accreditor_vocabulary.read': 'View accreditor vocabularies',
    'tvet.accreditor_vocabulary.version':
      'Draft and publish accreditor vocabularies',
    'tvet.regulator_authority.read': 'View regulator authority versions',
    'tvet.regulator_authority.version':
      'Draft and publish regulator authority versions',
    'tvet.certification_decision.record': 'Record certification decisions',
    'tvet.certification_rule.read': 'View certification rules',
    'tvet.certification_rule.version':
      'Publish new certification rule versions',
    'academic.structure.manage': 'Manage faculties and departments',
    'university.course.draft': 'Draft university courses',
    'university.course.publish': 'Publish and retire university courses',
    'university.research_supervisor.record':
      'Record and end supervisor qualifications and record conflicts',
    'university.research_decision.read': 'View research decisions',
    'university.research_decision.record': 'Record research decisions',
    'university.research_policy.read': 'View research policies',
    'university.research_policy.draft': 'Draft research policies',
    'university.research_policy.publish': 'Publish research policies',
    'tvet.competency.attempt.read': "View a learner's competency attempts",
    'tvet.competency.award.decision.read':
      "View a learner's competency award decisions",
    'tvet.competency.rule_version.read': 'View competency rules',
    'university.curriculum_rule.read': 'View university curriculum rules',
    'university.curriculum_rule.version':
      'Publish new university curriculum rule versions',
  },
  'Institution and country set-up': {
    'institution_model.operation_access.read':
      'Check whether an institution operation is available',
    'institution_model.policy_version.publish':
      'Publish institution policy versions',
    'institution_model.policy_version.read': 'View institution policy history',
    'institution_model.taxonomy_version.append':
      'Change how the institution is classified',
    'institution_model.taxonomy_version.read':
      'View institution classification history',
    'settings.country_profile.select': "Choose the school's country profile",
    'settings.labels.manage': 'Set up the form labels and why they are asked',
  },
  'Academic setup': {
    'institution.milestone_definition.version.draft':
      'Draft developmental milestones',
    'academic.assessment_assignment.list_holders':
      'See who holds each assessment assignment',
    'academic.assessment_assignment.list_school':
      "See the school's assessment assignments",
    'academic.assessment_definition.change': 'Change assessment definitions',
    'academic.assessment_definition.define': 'Create assessment definitions',
    'academic.assessment_definition.list': 'View assessment definitions',
    'academic.assessment_definition.preview':
      'Preview assessment definition changes',
    'academic.assessment_definition.versions':
      'View earlier versions of assessment definitions',
    'academic.assessment_policy.get': 'Open an assessment policy',
    'academic.assessment_policy.list': 'List assessment policies',
    'academic.assessment_policy.publish': 'Publish assessment policies',
    'academic.assessment_policy.supersede': 'Replace assessment policies',
    'academic.level.read': 'View class levels',
    'academic.level.write': 'Set up class levels',
    'academic.subject.read': 'View subjects',
    'academic.subject.write': 'Set up subjects',
    'academic_structure.definition.change': 'Change academic structure',
    'academic_structure.definition.define': 'Define academic structure',
    'academic_structure.definition.preview':
      'Preview academic structure changes',
    'academic_structure.definition.read': 'View academic structure',
    'academic_structure.policy.publish': 'Publish academic structure policy',
    'academic_structure.policy.read': 'View academic structure policy',
    'academic_structure.policy.supersede': 'Replace academic structure policy',
  },
  Activities: {
    'learner.certificate_record.version.draft':
      'Draft learner certificate records',
    'activity.event.schedule': 'Schedule activity events',
    'activity.media.publish': 'Publish activity photos and media',
    'activity.media.withdraw': 'Withdraw published activity media',
    'activity.participation.record': 'Record who took part in activities',
    'activity.participation.withdraw':
      'Withdraw activity participation records',
    'activity.recognition.publish': 'Publish activity recognition',
    'activity.recognition.withdraw': 'Withdraw published activity recognition',
    'activity.result.correct': 'Correct activity results',
    'activity.result.record': 'Record activity results',
  },
  Admissions: {
    'admissions.appeal_resolve': 'Resolve admission appeals',
    'admissions.capacity_reserve': 'Reserve admission places',
    'admissions.correct': 'Correct admission records',
    'admissions.decide': 'Make admission decisions',
    'admissions.evidence_receive': 'Receive admission documents',
    'admissions.evidence_request': 'Ask applicants for documents',
    'admissions.evidence_verify': 'Verify admission documents',
    'admissions.lead_convert': 'Turn enquiries into applications',
    'admissions.lead_follow_up': 'Follow up admission enquiries',
    'admissions.lead_review': 'Review admission enquiries',
    'admissions.offer_issue': 'Issue admission offers',
    'admissions.review': 'Review admission applications',
  },
  'Financial aid': {
    'aid.appeal.decide': 'Decide financial aid appeals',
    'aid.application.review': 'Review financial aid applications',
    'aid.credit.apply': 'Apply financial aid credits',
    'aid.decision.record': 'Record financial aid decisions',
    'aid.policy.publish': 'Publish financial aid policy',
  },
  'Alumni and mentorship': {
    'alumni.chapters.approve': 'Approve alumni chapters',
    'alumni.chapters.create': 'Create alumni chapters',
    'alumni.chapters.read': 'View alumni chapters',
    'alumni.journeys.read': 'View graduate journey evidence',
    'alumni.outcomes.cohort.freeze': 'Freeze graduate outcome groups',
    'alumni.outcomes.metric.activate': 'Set up graduate outcome measures',
    'alumni.outcomes.metric.kill_switch': 'Stop a graduate outcome measure',
    'alumni.outcomes.metric.read': 'View graduate outcome measures',
    'alumni.outcomes.metric.withdraw': 'Withdraw graduate outcome claims',
    'alumni.comms.emergency': 'Send emergency alumni messages',
    'alumni.community.link': 'Publish alumni community links',
    'alumni.contribution.accept': 'Accept alumni contributions',
    'alumni.contribution.link-finance': 'Link alumni contributions to payments',
    'alumni.contribution.schedule': 'Schedule alumni contributions',
    'alumni.contribution.verify': 'Verify alumni contributions',
    'alumni.directory.read': 'View the alumni directory',
    'alumni.directory.search': 'Search the alumni directory',
    'alumni.event.accommodation.record':
      'Record accommodation and dietary needs for alumni events',
    'alumni.event.attendance': 'Check alumni in at events',
    'alumni.event.create': 'Create alumni events',
    'alumni.event.fee.read': 'View alumni event fees',
    'alumni.event.media.publish': 'Publish alumni event media',
    'alumni.event.operate': 'Run alumni event check-in on the day',
    'alumni.event.policy.manage': 'Set alumni event registration rules',
    'alumni.event.publish': 'Publish alumni events',
    'alumni.event.thanks.author': 'Write alumni event thank-you messages',
    'alumni.event.thanks.dispatch': 'Send alumni event thank-you messages',
    'alumni.event.update': 'Change alumni events',
    'alumni.invite': 'Invite alumni to join',
    'alumni.job.moderate': 'Approve or reject alumni job posts',
    'alumni.job.post': 'Post jobs for alumni',
    'alumni.newsletter.approve': 'Approve alumni newsletters',
    'alumni.newsletter.compose': 'Write alumni newsletters',
    'alumni.outcomes.employment.read': 'View graduate employment outcomes',
    'alumni.outcomes.geography.read': 'View where graduates are',
    'alumni.outcomes.regulator.correct':
      'Correct outcomes sent to the regulator',
    'alumni.outcomes.regulator.submit': 'Send outcomes to the regulator',
    'alumni.profile_consent.award.link': "Link awards to an alumnus's profile",
    'alumni.profile_consent.directory.administer':
      'Manage alumni directory consent',
    'alumni.profile_consent.grant_status.read':
      'View the consent status of alumni',
    'alumni.profile_consent.history.read': 'View the consent history of alumni',
    'alumni.story.publish': 'Publish alumni success stories',
    'mentorship.inventory.approve': 'Approve the mentorship measures list',
    'mentorship.report': 'View mentorship programme reports',
    'mentorship.review': 'Decide mentorship proposals',
    'alumni.cost_owner.request':
      'Request approval of a named alumni cost owner',
    'alumni.directory_disclosure.propose':
      'Propose alumni directory disclosure policy',
  },
  'Learning analytics and recognition': {
    'analytics.learner_indicators.welfare_read':
      "View a learner's participation indicators for welfare",
    'analytics.participation.collection_policy.manage':
      'Set what engagement information is collected',
    'analytics.participation.contest.review':
      'Review challenges to engagement information',
    'analytics.participation.indicators.read': 'View engagement indicators',
    'analytics.support_cue.generate': 'Create learner support cues',
    'analytics.support_cue.review': 'Review learner support cues',
    'recognition.audience.read': 'View who can see recognition awards',
    'recognition.audience.read_assigned':
      'View recognition audiences for assigned learners',
    'recognition.award.correct': 'Correct recognition awards',
    'recognition.award.publish': 'Publish recognition awards',
    'recognition.definition.approve': 'Approve recognition award types',
    'recognition.definition.author': 'Create recognition award types',
  },
  Communication: {
    'communication.dispatch': 'Send prepared messages to an audience',
    'communication.emergency.cancel': 'Cancel an emergency alert',
    'communication.emergency.close': 'Close an emergency incident',
    'communication.emergency.confirm': 'Confirm an emergency alert',
    'communication.emergency.escalate': 'Escalate an emergency incident',
    'communication.emergency.exception': 'Record an emergency exception',
    'communication.emergency.initiate': 'Start an emergency alert',
    'communication.message.send': 'Send messages',
    'communication.moderation.appeal.resolve': 'Decide moderation appeals',
    'communication.moderation.decide': 'Decide reported messages',
    'communication.moderation.restore': 'Restore removed messages',
    'communication.moderation.restrict': 'Restrict messages or senders',
    'communication.moderation.triage': 'Sort reported messages for review',
    'communication.moderation.view': 'View reported messages',
    'communication.outbox.read': 'View the message outbox',
    'institution-model.communication.compose':
      'Write school messages for one stated purpose',
    'institution-model.communication.dispatch':
      'Send school messages written for one stated purpose',
  },
  'Departments, files and facilities': {
    'department.manage': 'Create departments',
    'department.read': 'View departments',
    'facility.workorder.complete': 'Close maintenance work orders',
    'facility.workorder.manage': 'Create and assign maintenance work orders',
    'file.attach': 'Attach files',
    'file.evidence_hold.manage': 'Manage evidence holds on school files',
  },
  'Staff and employment': {
    'staffing.subject_assignment.version.draft':
      'Draft which staff teach which subjects',
    'employment.assessment.record': 'Record staff assessments',
    'employment.clock.manual': 'Enter staff work times by hand',
    'employment.exit.read': "View a staff member's current exit or transfer",
    'employment.leave.decide': 'Approve or refuse staff leave',
    'employment.leave.read': 'View staff leave balances',
    'employment.relationship.record':
      "Record changes to a staff member's terms",
    'employment.schedule.publish': 'Publish staff schedules',
    'employment.terms.change': 'Change employment terms',
    'employment.terms.notice': 'Record that staff received new terms',
    'employment.timesheet.approve': 'Approve staff timesheets',
    'employment.timesheet.prepare': 'Prepare staff timesheets',
    'employment.capture.configure': 'Set up QR and card clock-in capture',
    'employment.transition.record': 'Record staff exits and transfers',
    'staff.directory.read': 'View staff assignment and contact details',
  },
  Recruitment: {
    'recruitment.application.review': 'Review job applications',
    'recruitment.check.manage': 'Manage applicant checks',
    'recruitment.conversion.complete': 'Turn accepted offers into employment',
    'recruitment.decision.record': 'Record hiring decisions',
    'recruitment.interview.score': 'Score job interviews',
    'recruitment.offer.issue': 'Issue job offers',
    'recruitment.offer.withdraw': 'Withdraw job offers',
    'recruitment.policy.manage': 'Set hiring policy',
    'recruitment.protected-evidence.read': 'View protected applicant documents',
    'recruitment.requisition.publish': 'Publish job openings',
  },
  Payroll: {
    'payroll.approve': 'Approve payroll runs prepared by someone else',
    'payroll.export': 'Issue payslips',
    'payroll.input.admit': 'Add approved time records to a payroll run',
    'payroll.payment.initiate': 'Start salary payments',
    'payroll.prepare': 'Prepare payroll runs',
    'payroll.reconcile': 'Reconcile salary payments',
    'payroll.recovery': 'Recover payroll after a failed run or payment',
  },
  Finance: {
    'reports.retained.read': 'Read retained reports',
    'reports.retention.draft': 'Draft the school retention rule',
    'reports.retention.publish': 'Publish the school retention rule',
    'finance.correction.append': 'Propose finance corrections',
    'finance.correction.approve': 'Approve finance corrections',
    'finance.export.generate': 'Create finance export files',
    'finance.export.retrieve': 'Download finance export files',
    'finance.fund.allocate': 'Allocate contributions to restricted funds',
    'finance.fund.correct': 'Correct fund allocations',
    'finance.governance.fund.draft': 'Draft restricted funds',
    'finance.governance.fund.publish': 'Publish restricted funds',
    'finance.governance.fund_policy.draft': 'Draft fund policy',
    'finance.governance.fund_policy.publish': 'Publish fund policy',
    'finance.governance.provider.draft': 'Draft payment provider records',
    'finance.governance.provider.publish': 'Publish payment provider records',
    'finance.governance.provider_policy.draft': 'Draft payment provider policy',
    'finance.governance.provider_policy.publish':
      'Publish payment provider policy',
    'finance.payment_status.read': 'Check the status of mobile-money payments',
    'finance.plan.agree': 'Agree payment plans',
    'finance.plan.referral.read': 'View payment plan referrals',
    'finance.policy.threshold': 'Set finance approval limits',
    'finance.report.view': 'View finance reports',
    'finance.settlement.allocate': 'Allocate received payments',
    'finance.settlement.record': 'Record cash and bank payments',
  },
  'ICT support': {
    'ict.capabilities.read': 'View ICT support permissions',
    'ict.device.correct': 'Correct device records',
    'ict.device.custody.list': 'View who holds each device',
    'ict.device.list': 'View the device list',
    'ict.device.register': 'Register devices',
    'ict.integration.apply': 'Apply integration changes',
    'ict.integration.list': 'View integration changes',
    'ict.integration.propose': 'Propose integration changes',
    'ict.integration.review': 'Review integration changes',
    'ict.inventory.read': 'View the ICT inventory',
    'ict.inventory.write': 'Update the ICT inventory',
    'ict.service.list': 'List ICT services',
    'ict.service.read': 'View ICT service records',
    'ict.service.register': 'Register ICT services',
    'ict.service.update': 'Update ICT service records',
    'ict.service.write': 'Edit ICT service records',
    'ict.stats.read': 'View ICT support statistics',
    'ict.ticket.assign': 'Assign support tickets',
    'ict.ticket.close': 'Change ticket status and close tickets',
    'ict.ticket.create': 'Raise support tickets',
    'ict.ticket.get': 'Open a support ticket',
    'ict.ticket.list': 'List support tickets',
    'ict.ticket.read': 'Read support tickets',
    'ict.ticket.status': 'Check support ticket status',
  },
  Library: {
    'library.catalogue.write': 'Add and change library titles',
    'library.copy.write': 'Register and retire book copies',
    'library.fine.assess': 'Raise library fines',
    'library.fine.decide-appeal': 'Decide library fine appeals',
    'library.licence.write': 'Manage library licences',
    'library.loan.commit': 'Lend library items',
    'library.loss.correct': 'Correct library loss records',
    'library.loss.record': 'Record lost library items',
    'library.loss.review': 'Review library loss records',
    'library.reserve': 'Reserve library items',
    'library.return.record': 'Record returned library items',
  },
  'Lessons and video': {
    'lms-video-provider.lesson.list': 'View live lessons',
    'lms-video-provider.lesson.schedule': 'Schedule live lessons',
    'lms-video-provider.participation.read': 'View live lesson participation',
    'lms-video-provider.profile.read': 'View the video service settings',
    'lms-video-provider.recording.emergency_stop':
      'Stop a lesson recording in an emergency',
    'lms-video-provider.recording.publish': 'Publish lesson recordings',
    'lms-video-provider.recording.start': 'Start lesson recordings',
    'lms-video-provider.recording.stop': 'Stop lesson recordings',
  },
  'Assignments and quizzes': {
    'assignment.extend': 'Extend assignment deadlines',
    'assignment.grade': 'Grade and return assignments',
    'assignment.lateness.review': 'Review late submissions',
    'assignment.publish': 'Publish assignments',
    'lms.assignment.extend': 'Extend online assignment deadlines',
    'lms.assignment.lateness.decide': 'Decide on late online work',
    'lms.assignment.lateness.read': 'View late online work',
    'lms.assignment.publish': 'Publish online assignments',
    'lms.attempt.extend': 'Give learners more time on a quiz attempt',
    'lms.attempt.reconcile': 'Reconcile quiz attempts',
    'lms.offline.lease.renew': 'Renew offline access on shared phones',
    'lms.offline.lease.revoke': 'Remove offline access on shared phones',
    'lms.offline.preload.authorize':
      'Allow lessons to be saved for offline use',
    'lms.offline.quiz.package': 'Prepare quizzes for offline use',
    'lms.offline.quiz.proof.draft': 'Draft offline quiz proof receipts',
    'lms.discussion.hold.draft': 'Draft holds on discussion posts',
    'lms.discussion.retention_plan.draft': 'Draft discussion retention plans',
    'lms.quiz.attempts_read': 'View quiz attempts',
    'lms.quiz.author': 'Write quizzes',
    'lms.quiz.key.read': 'View quiz answer keys',
    'lms.quiz.key.write': 'Set quiz answer keys',
    'lms.quiz.publish': 'Publish quizzes',
    'lms.unlocking.graph.write': 'Set the order in which content unlocks',
    'lms.unlocking.override': 'Unlock content early for a learner',
    'lms.unlocking.state.read': "View learners' unlocking progress",
    'lms.governance.lms_capability_profile.manage':
      'Review online learning capabilities',
    'lms.governance.lms_external_resource_registry.manage':
      'Review external learning resources',
    'lms.governance.lms_transfer_limits.manage':
      'Review learning transfer limits',
    'lms.assignment.author': 'Write online assignments',
    'lms.quiz.accommodation.record': 'Record quiz accommodations for learners',
  },
  'Discussions and forums': {
    'lms.contribution.report_review': 'Review reported forum contributions',
    'lms.discussion.correct': 'Correct discussion posts',
    'lms.discussion.endorse': 'Endorse discussion answers',
    'lms.discussion.escalate': 'Escalate discussion posts',
    'lms.discussion.lock': 'Lock discussions',
    'lms.discussion.moderation.read': 'View discussion moderation records',
    'lms.discussion.pin': 'Pin discussion posts',
    'lms.discussion.quarantine': 'Hide discussion posts for review',
    'lms.discussion.reopen': 'Reopen locked discussions',
    'lms.discussion.retention.execute': 'Carry out discussion retention rules',
    'lms.discussion.safeguarding.read': 'View discussion safeguarding concerns',
    'lms.discussion.topic.draft': 'Draft discussion topics',
    'lms.discussion.topic.publish': 'Publish discussion topics',
    'lms.forum.manage': 'Manage forums',
    'lms.forum.publish': 'Publish forums',
    'lms.forum.read_drafts': 'View draft forums',
    'lms.forum.review': 'Review forums',
    'lms.reply.endorse': 'Endorse forum replies',
    'lms.safeguarding.read': 'View forum safeguarding concerns',
    'lms.topic.lock': 'Lock forum topics',
    'lms.topic.pin': 'Pin forum topics',
  },
  Placements: {
    'placement.assessment.record': 'Record placement assessments',
    'placement.assessment.schema.publish': 'Publish placement assessment forms',
    'placement.case.open': 'Open placement cases',
    'placement.case.read': 'View placement cases',
    'placement.case.route': 'Route placement cases',
    'placement.dispute.adjudicate': 'Decide placement disputes',
    'placement.log.offline_accept': 'Accept placement logs made offline',
    'placement.outcome.record': 'Record placement outcomes',
    'placement.result.appeal.resolve': 'Decide placement result appeals',
    'placement.result.publish': 'Publish placement results',
    'placement.supervisor.assign': 'Assign placement supervisors',
  },
  'Privacy and safeguarding': {
    'consent.class_status.read':
      'Check which learners of a class have consent recorded',
    'privacy.case.read': 'View privacy rights cases',
    'privacy.erasure.approve': 'Approve erasure requests',
    'privacy.erasure.execute': 'Carry out approved erasures',
    'privacy.hold.write': 'Place legal holds on records',
    'safeguarding.boarding.read': 'View boarding safeguarding records',
    'safeguarding.conduct.read': 'View conduct safeguarding records',
    'safeguarding.counselling.read': 'View counselling records',
    'safeguarding.health.read': 'View health safeguarding records',
    'safeguarding.transport_location.read':
      'View transport location records for safeguarding',
  },
  'Progression and transfer': {
    'progression.appeal.review': 'Review progression appeals',
    'progression.batch.apply': 'Apply approved progression batches',
    'progression.correct': 'Correct progression decisions',
    'progression.graduate': 'Graduate learners',
    'progression.promote': 'Promote learners',
    'progression.reasons.read': "View a learner's progression history",
    'progression.reenter': 'Re-enter returning learners',
    'progression.repeat': 'Record that a learner repeats a level',
    'transfer.in.admit': 'Admit learners transferring in',
    'transfer.out.issue': 'Issue transfers out',
  },
  'Institution claims and messages': {
    'institution_model.message_consent.record':
      'Record who has agreed to receive messages',
    'institution_model.outcome_access.read':
      'Check access to an institution outcome',
    'institution_model.outcome_approval.record':
      'Approve or revoke an institution outcome',
    'institution_model.source_claim.record':
      'Record claims about the institution and their source',
    'institution_model.source_claim.replay':
      'Recheck stored institution claims',
    'institution_model.thank_you.dispatch': 'Send queued thank-you messages',
    'institution_model.thank_you.queue': 'Prepare thank-you messages',
  },
  'Security and support': {
    'security.incident.record': 'Record security incidents',
    'security.incident.review': 'Review security incidents',
    'security.round.record': 'Record security round checks',
    'security.visitor.record': 'Register visitors',
    'support.handoff.create': 'Hand a support case to platform support',
    'support.handoff.read': 'View support handoffs',
    'support.handoff.reconcile': 'Reconcile support handoffs',
  },
  Integrations: {
    'webhook.configure': 'Set up webhook endpoints',
    'webhook.history.read': 'View webhook delivery history',
    'webhook.replay': 'Send past webhook deliveries again',
    'webhook.revoke': 'Switch off webhook endpoints',
    'webhook.rotate': 'Change webhook signing secrets',
    'webhook.verify': 'Verify webhook endpoints',
  },
  'Institution outcomes and supporters': {
    'institution_model.message_consent.record':
      'Record consent for supporter messages',
    'institution_model.outcome_access.read': 'View who may see an outcome',
    'institution_model.outcome_approval.record': 'Approve outcomes',
    'institution_model.source_claim.record': 'Record source claims',
    'institution_model.source_claim.replay': 'Recheck recorded source claims',
    'institution_model.thank_you.dispatch': 'Send thank-you messages',
    'institution_model.thank_you.queue': 'Prepare thank-you messages',
  },
  'Tertiary programmes': {
    'university.research.thesis.read':
      'View thesis submissions and thesis figures',
    TERTIARY_LATE_PERMISSION_APPROVE: 'Approve late registration',
    TERTIARY_OFFERING_CREATE: 'Create course offerings',
    TERTIARY_PREREQUISITE_EVALUATE: 'Check course prerequisites',
    TERTIARY_SECTION_PLACE: 'Place students in course sections',
    TERTIARY_WAITLIST_MANAGE: 'Manage course waiting lists',
    TERTIARY_WORKLOAD_ASSIGN: 'Assign teaching workload',
    TERTIARY_WORKLOAD_OVERRIDE: 'Override teaching workload limits',
    TERTIARY_WORKLOAD_VIEW: 'View teaching workload',
    'tertiary.alumni.invite': 'Invite graduates to the alumni community',
    'tertiary.application.review': 'Review tertiary applications',
    'tertiary.application.submit': 'Submit tertiary applications',
    'tertiary.offer.respond': 'Record tertiary offer responses',
    'tertiary.programme.inquiry': 'View published programmes',
    'tertiary.award.classify': 'Classify awards',
    'tertiary.award.record': 'Record awards',
    'tertiary.ceremony.attendance.record': 'Record graduation attendance',
    'tertiary.ceremony.manage': 'Manage graduation ceremonies',
    'tertiary.certificate.issue': 'Issue certificates',
    'tertiary.clearance.record': 'Record graduation clearance',
    'tertiary.clearance.restrict': 'Restrict graduation clearance',
    'tertiary.deferral.decide': 'Decide study deferrals',
    'tertiary.academic_period.draft': 'Draft academic periods',
    'tertiary.academic_period.publish': 'Publish academic periods',
    'tertiary.enrolment.create': 'Enrol tertiary students',
    'tertiary.equivalency.evaluate': 'Evaluate credential equivalency',
    'tertiary.office.appointment.end': 'End academic office appointments',
    'tertiary.office.appointment.read': 'View academic office appointments',
    'tertiary.office.appointment.record': 'Record academic office appointments',
    'tertiary.policy.publish': 'Publish tertiary policy',
    'tertiary.programme.publish': 'Publish programmes',
    'tertiary.progression.decide': 'Decide student progression',
    'tertiary.progression.discontinue': 'Discontinue students',
    'tertiary.registration_preparation.case.create':
      'Open registration preparation cases',
    'tertiary.registration_preparation.evidence.bind':
      'Attach evidence to registration cases',
    'tertiary.registration_preparation.readiness.read':
      'View registration readiness',
    'tertiary.structure.department_version.create':
      'Draft department structure versions',
    'tertiary.structure.department_version.publish':
      'Publish department structure versions',
    'tertiary.structure.department_version.read':
      'View department structure versions',
    'tertiary.structure.faculty_version.create':
      'Draft faculty structure versions',
    'tertiary.structure.faculty_version.publish':
      'Publish faculty structure versions',
    'tertiary.structure.faculty_version.read':
      'View faculty structure versions',
    'tertiary.waitlist.manage': 'Manage admission waiting lists',
    TERTIARY_DRAFT_DELEGATE: 'Prepare course registration drafts for a learner',
    TERTIARY_REGISTRATION_ADD: 'Add a course to a learner registration',
    TERTIARY_REGISTRATION_CORRECT: 'Correct a learner course registration',
    TERTIARY_REGISTRATION_DROP: 'Drop a course from a learner registration',
    TERTIARY_REGISTRATION_SUBMIT: 'Submit a learner course registration',
    TERTIARY_REGISTRATION_SWAP: 'Swap a course in a learner registration',
    TERTIARY_REGISTRATION_WITHDRAW:
      'Withdraw a learner from a registered course',
    'tertiary.office.policy.record':
      'Record academic office appointment policy',
    'tertiary.late_transition_policy.draft': 'Draft late registration rules',
    'tertiary.late_transition_policy.publish':
      'Publish late registration rules',
    'tertiary.registration_policy.draft': 'Draft registration rules',
    'tertiary.registration_policy.publish': 'Publish registration rules',
    'tertiary.registration.prepare': 'Prepare professional registration cases',
  },
  Clinic: {
    CLINICAL_CONTENT_READ: 'View clinical content in learner health records',
    CLINICAL_ENCOUNTER_CREATE: 'Record clinic encounters',
    CLINICAL_ENCOUNTER_LIST: 'List clinic encounters',
    CLINICAL_ENCOUNTER_READ: 'Open a clinic encounter',
    CLINICAL_MEDICATION_ORDER_LIST: 'List medication orders',
    CLINICAL_MEDICATION_ORDER_READ: 'Open a medication order',
    'clinical.billing_catalogue.configure':
      'Set up charges for clinic services',
    'clinical.billing_payer.record': 'Record who pays for a clinic service',
  },
  Boarding: {
    'boarding.departure.record': 'Record departures from boarding',
    'boarding.handover.record':
      'Record handover of a boarder to an authorized person',
    'boarding.leave.approve': 'Approve or reject boarding leave requests',
    'boarding.occupancy.record': 'Record who is physically present in boarding',
    'boarding.placement.record': 'Place learners in boarding accommodation',
    'boarding.return.record': 'Record returns to boarding',
    'boarding.roll_call.record': 'Take boarding roll calls',
    'boarding.welfare.read': 'View confidential boarding welfare records',
    'boarding.welfare.record': 'Record confidential boarding welfare support',
  },
  Counselling: {
    'counseling.case.read': 'Read counselling cases',
    'counseling.disclose.authorize':
      'Authorize disclosure of counselling information',
    'counseling.disclose.request':
      'Request disclosure of counselling information',
    'counseling.note.read': 'Read counselling notes',
    'counseling.note.write': 'Write counselling notes',
    'counseling.plan.write': 'Write counselling support plans',
    'counseling.referral.create': 'Refer a learner to counselling',
    'counseling.safeguarding.hold':
      'Place safeguarding holds on counselling cases',
    'counseling.safeguarding.read':
      'View safeguarding holds on counselling cases',
    'counseling.safety.act': 'Take safety actions on counselling cases',
  },
  Timetable: {
    'timetable.draft': 'Draft timetables',
    'timetable.exception.record': 'Record timetable exceptions',
    'timetable.policy.configure': 'Set the timetable allocation policy',
    'timetable.publish': 'Publish timetables',
    'timetable.utilization.read': 'View timetable utilisation reports',
    'timetable.view': 'View timetables',
    'timetable.withdraw': 'Withdraw or replace published timetables',
  },
  'Transcripts and report cards': {
    'transcript.issue': 'Sign and issue transcripts',
    'transcript.prepare': 'Prepare transcripts',
    'transcript.request.read': 'View transcript requests',
    'record-boundaries.report-card.issue': 'Issue report cards',
    'record-boundaries.report-card.reissue': 'Reissue corrected report cards',
  },
  Transport: {
    'transport.handover_authority.manage':
      'Issue, view and revoke transport handover authorities',
  },
  'School network': {
    'institution-model.merchant-binding.approve':
      'Approve payment account links proposed by someone else',
    'institution-model.merchant-binding.propose':
      'Propose linking a payment account to a school',
    'institution-model.merchant-binding.read': 'View payment account links',
    'institution-model.merchant-binding.revoke': 'End payment account links',
    'institution-model.network-report.read':
      'View reports across the schools of the group',
    'institution-model.staff-assignment.create':
      'Assign staff to act at a school',
    'institution-model.staff-assignment.read':
      'View which staff may act at a school',
    'institution-model.staff-assignment.revoke':
      'End a staff assignment at a school',
  },
  'School levels': {
    'institution.pre_primary.read': 'View pre-primary school information',
    'institution.primary.read': 'View primary school information',
    'institution.junior_secondary.read':
      'View junior secondary school information',
    'institution.secondary.read': 'View secondary school information',
  },
};

export const SCHOOL_CAPABILITY_LABELS: Readonly<
  Record<string, SchoolCapabilityLabel>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(GROUPS).flatMap(([group, entries]) =>
      Object.entries(entries).map(([id, label]) => [id, { label, group }]),
    ),
  ),
);
