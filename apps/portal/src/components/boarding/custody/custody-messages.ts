/**
 * Boarding custody message catalogue (feature 06, draft profile: English only,
 * OWNER-UX-001). Every visible string of the dashboard, placement, occupancy
 * and roll-call screens is keyed here so a later locale adds translations
 * without code changes. No message carries welfare, health, conduct or
 * recipient contact content (FR-013), and none shows an internal code as text.
 */
export const CUSTODY_MESSAGES = {
  // Registered copy (spec "UX Content, Design System & Accessibility").
  'notice.physicalProcedure':
    'This app supports, and does not replace, your physical safeguarding procedure.',
  'offline.onlineOnly': "You're offline. Nothing was saved. Reconnect and try again.",
  'placement.bedTaken': 'That bed was just taken. Choose another bed.',
  'rollCall.stale': 'Someone submitted this roll call after you opened it. Review both versions.',
  'dashboard.overdueNotArrived': 'Overdue, not arrived',

  // Shared states.
  'state.loading': 'Loading…',
  'state.error.title': "We couldn't load this information.",
  'state.error.body': 'Check your connection, then try again.',
  'state.retry': 'Try again',
  'state.denied.title': 'You do not have access to this information.',
  'state.denied.body':
    'It may not exist, or your role does not include it. Ask your school administrator if you need access.',
  'state.unavailable.title': 'This part of boarding is not switched on yet.',
  'state.unavailable.body': 'Your school has not enabled it. Nothing was changed.',
  'state.notConfirmed':
    "We didn't get a confirmation from the server. It may or may not have been saved. Try again: the same attempt is reused, so it will not be recorded twice.",
  'state.refused': 'This could not be saved. Check the details and try again.',
  'state.onlineOnlyHint': 'Online only. Nothing is saved on this device.',
  'state.loadMore': 'Load more',
  'state.supportRef': 'Support reference',

  // Physical state (FR-013): unknown is never present, absent or at home.
  'physical.NOT_RECORDED': 'Not recorded',
  'physical.PRESENT': 'Present (observed)',
  'physical.ABSENT': 'Absent (observed)',

  // Roll-call vocabulary (O-06-1): NOT_SEEN is an observation, never a label.
  'rollCall.status.UNMARKED': 'Unmarked',
  'rollCall.status.PRESENT_OBSERVED': 'Present (seen)',
  'rollCall.status.NOT_SEEN': 'Not seen',

  // Dormitory dashboard.
  'dashboard.title': 'Dormitory custody dashboard',
  'dashboard.subtitle': 'Counts and statuses only.',
  'dashboard.empty': 'No learners are placed in this dormitory.',
  'dashboard.count.capacity': 'Capacity',
  'dashboard.count.rooms': 'Rooms',
  'dashboard.count.placements': 'Placed learners',
  'dashboard.count.pendingLeave': 'Leave requests waiting for a decision',
  'dashboard.count.leaveNotReturned': 'On approved leave, return not recorded',
  'dashboard.physicalHeading': 'Physical state (from recorded observations only)',
  'dashboard.link.occupancy': 'Record occupancy',
  'dashboard.link.rollCall': 'Open roll call',
  'dashboard.link.placement': 'Place a learner',

  // Dormitory picker.
  'picker.dormitory': 'Dormitory',
  'picker.empty': 'No dormitories are available to you.',

  // Placement.
  'placement.title': 'Place a learner',
  'placement.subtitle':
    "A bed is assigned only by a reviewed decision under your school's placement policy. Free-bed counts are a guide, not an assignment.",
  'placement.noFreeBed': 'No free bed in this dormitory.',
  'placement.room': 'Room',
  'placement.roomCapacity': '{occupied} of {capacity} beds placed',
  'placement.roomFull': 'Full',
  'placement.learner': 'Learner',
  'placement.learnerSearch': 'Type at least 2 letters of the learner name',
  'placement.bed': 'Bed label',
  'placement.startDate': 'Start date',
  'placement.reason': 'Reason for placement',
  'placement.reasonHelp': 'Keep it short. Do not include health, welfare or conduct detail.',
  'placement.reviewNote': 'Review note (if your school policy asks for one)',
  'placement.eligibility':
    "Eligibility is checked against your school's placement policy when you submit.",
  'placement.submit': 'Place learner',
  'placement.success': 'Placement recorded.',
  'placement.notEligible':
    "This learner is not eligible for this placement under your school's policy. Choose another room or ask the placement reviewer.",
  'placement.capacityExceeded': 'That room is now full. Choose another room.',
  'placement.policyMissing':
    'Your school has not set a placement policy yet. An administrator must set it before beds can be assigned.',
  'placement.reviewRequired':
    "Your school's policy needs a review note for this placement. Add one and try again.",
  'placement.bedInvalid': 'That bed label is not valid for this room. Check it and try again.',
  'placement.intentConflict':
    'This attempt was already used with different details. Submit again to start a new attempt.',
  'placement.conflictTitle': 'Placement not made',
  'placement.conflictAction': 'Choose another bed',
  'placement.historyTitle': 'Placement history',
  'placement.historyEmpty': 'No placements recorded yet.',
  'placement.history.learner': 'Learner',
  'placement.history.bed': 'Room and bed',
  'placement.history.start': 'Start',
  'placement.history.end': 'End',
  'placement.history.status': 'Status',
  'placement.history.current': 'Current',
  'placement.history.ended': 'Ended',
  'placement.history.reserved': 'Reserved',

  // Occupancy.
  'occupancy.title': 'Physical occupancy',
  'occupancy.subtitle':
    'Who was seen, where and when. A placement or approved leave does not show where a learner is.',
  'occupancy.empty': 'No learners are placed in this dormitory.',
  'occupancy.col.learner': 'Learner',
  'occupancy.col.state': 'Physical state',
  'occupancy.col.location': 'Location',
  'occupancy.col.observed': 'Observed',
  'occupancy.record': 'Record observation',
  'occupancy.dialogTitle': 'Record an observation',
  'occupancy.stateLabel': 'What did you observe?',
  'occupancy.location': 'Where (for example "Hall A, room 3")',
  'occupancy.observedAt': 'When',
  'occupancy.save': 'Save observation',
  'occupancy.cancel': 'Cancel',
  'occupancy.saved': 'Observation saved.',
  'occupancy.uncertain':
    'This observation disagrees with an earlier one. It was saved and sent for reconciliation. A person will review both.',
  'occupancy.reconciliationLink': 'Open reconciliation list',

  // Roll call.
  'rollCall.title': 'Roll call',
  'rollCall.subtitle':
    'Mark each learner you see. Everyone starts Unmarked; nobody is marked for you.',
  'rollCall.date': 'Roll date',
  'rollCall.open': 'Open roll call',
  'rollCall.empty': 'No learners are on this roll call.',
  'rollCall.version': 'Version {version}',
  'rollCall.markPresent': 'Present (seen)',
  'rollCall.markNotSeen': 'Not seen',
  'rollCall.markUnmarked': 'Unmarked',
  'rollCall.submit': 'Submit marks',
  'rollCall.nothingChanged': 'Mark at least one learner before submitting.',
  'rollCall.tooMany': 'Submit at most 200 changes at a time.',
  'rollCall.saved': 'Marks saved. Roll call is now at version {version}.',
  'rollCall.notOnRoster': 'A learner is no longer on this roll call. Reload it and try again.',
  'rollCall.conflictCurrent': 'Current version (version {version})',
  'rollCall.conflictMine': 'Your marks (based on version {version})',
  'rollCall.conflictKept': 'Earlier submissions kept for review',
  'rollCall.conflictBy': 'Submitted by {author} at {time}',
  'rollCall.markedBy': 'Marked by {author} at {time}',
  'rollCall.useCurrent': 'Discard my marks and use the current version',
  'rollCall.resubmit': 'Apply my marks on top of the current version',
  'nav.label': 'Boarding custody',
  'nav.placements': 'Placements',
  'nav.occupancy': 'Physical occupancy',
  'nav.rollCall': 'Roll call',
  'nav.leave': 'Leave decisions',
  'nav.transitions': 'Departures, handovers and returns',
  'nav.reconciliation': 'Reconciliation',
  'nav.placementAssignments': 'Placement duty assignments',
  'nav.welfareAssignments': 'Welfare duty assignments',
  'nav.dormitoryDashboards': 'Dormitory custody dashboards',
  'learner.reference': 'Learner {ref}',
  'staff.reference': 'Staff {ref}',
} as const;

export type CustodyMessageId = keyof typeof CUSTODY_MESSAGES;

/** Look up a message and fill `{name}` slots; slot values are plain text. */
export function msg(id: CustodyMessageId, values?: Record<string, string | number>): string {
  const template: string = CUSTODY_MESSAGES[id];
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

/** Short, non-identifying reference for an id when no display name is available. */
export function shortRef(id: string | null | undefined): string {
  if (!id) return '—';
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

/** Locale-aware date-time; an absent or invalid value renders as not recorded. */
export function formatObservedAt(value: string | null | undefined): string {
  if (!value) return CUSTODY_MESSAGES['physical.NOT_RECORDED'];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return CUSTODY_MESSAGES['physical.NOT_RECORDED'];
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
