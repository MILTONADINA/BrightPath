/**
 * Feature 21 screen copy (FR-007, UX content). Plain, locale-neutral English
 * (OWNER-UX-001: English only in the first profile). Whole sentences only, no
 * concatenation; names are rendered whole, never split into parts.
 */
import type { IdentityRelationshipPurpose } from "@/lib/api/identity/identity-api-types";
import { IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";

export const IDENTITY_COPY = {
  loading: "Loading",
  offline:
    "You are offline. Nothing on this page is saved or sent until you are back online.",
  deniedTitle: "Not available",
  denied: "This is not available to you. If you think this is wrong, ask your school administrator.",
  unavailable: "This service is not available right now. Try again later.",
  errorTitle: "Something went wrong",
  error: "We couldn't complete this. Try again. If it keeps happening, share the reference below with support.",
  requestIdLabel: "Reference",
  indeterminate:
    "We didn't get an answer, so we don't know if this worked. Try again; it will not be done twice.",
  conflictTitle: "This changed while you were working",
  conflict: "Someone else changed this. Reload to see the latest version, then try again.",
  reauth: "For your security, sign in again to confirm it's you, then try again.",
  invalid: "Some details were not accepted. Check them and try again.",
  retry: "Try again",
  reload: "Reload",
  invitationRefused: IDENTITY_INVITATION_REFUSAL_COPY,
  invite: {
    title: "Invite staff",
    school: "School",
    contact: "Email address",
    access: "Access to give",
    noAccess:
      "You have no access you can give yet. Ask your school administrator to set this up.",
    noSchools: "You are not assigned to a school you can invite into.",
    submit: "Send invitation",
    sending: "Sending",
    sent: "Invitation recorded. If the address can receive email, the person will get a link.",
    expires: "The link stops working on",
    quota: "You have reached the limit for invitations. Try again later.",
    quotaRetry: "You can try again in about this many seconds:",
    notIssued: "This invitation was not sent. Check the details and try again later.",
    revoke: "Revoke invitation",
    revoked: "The invitation was revoked. The link no longer works.",
    revokeConfirmTitle: "Revoke this invitation?",
    revokeConfirm: "The link will stop working. You can send a new invitation later.",
  },
  accept: {
    title: "Accept invitation",
    intro: "Use this link once to join your school.",
    submit: "Accept invitation",
    pending: "We are checking your invitation. You can leave this page open.",
    accepted: "You have joined. You can now sign in to your school.",
    continue: "Continue",
  },
  contact: {
    title: "Account and contact",
    channel: "Contact to change",
    email: "Email address",
    phone: "Phone number",
    start: "Start contact change",
    stepsTitle: "How a contact change works",
    stepOne: "We confirm your current contact first.",
    stepTwo: "Then we confirm the new contact.",
    stepThree: "Your school may need to approve the change.",
    proofPending:
      "We sent a code to your current number. If you can't get it, ask your school to help.",
    disputed: "This change is being reviewed. Your current contact stays in use until it is resolved.",
    completed: "Your contact was changed.",
    statusTitle: "Status",
  },
  context: {
    title: "Choose a school",
    intro: "Choose a school. You will only see that school's information.",
    tenantWide: "All schools",
    unnamedSchool: "School",
    referencePrefix: "Reference",
    switching: "Switching school",
    choose: "Use this school",
    current: "Current",
    empty: "You have no school you can open. Ask your school administrator.",
    showMore: "Show more",
    showingMore: "Loading more schools",
    more: "More schools exist than are shown here. If the school you need is missing, ask your school administrator.",
  },
  relationships: {
    title: "Learner relationships",
    empty: "No relationships are recorded for this learner.",
    purpose: "Purpose",
    person: "Person",
    from: "From",
    to: "Until",
    openEnded: "No end date",
    state: "Status",
    proof: "Proof",
    proofRecorded: "Recorded",
    proofUnknown: "Not shown",
    disputed: "Disputed",
    actions: "Actions",
    narrow: "Narrow",
    dispute: "Dispute",
    revoke: "Revoke",
    narrowEnd: "New end date",
    confirm: "Confirm",
    cancel: "Cancel",
    narrowTitle: "Narrow this relationship",
    narrowBody: "Choose an earlier end date. Access for this purpose ends at the start of that day, in the school time zone.",
    disputeTitle: "Mark this relationship as disputed",
    disputeBody: "Access for this purpose is paused while the dispute is reviewed.",
    revokeTitle: "Revoke this relationship",
    narrowed: "The relationship was narrowed.",
    disputedDone: "The relationship is now marked as disputed.",
    unnamedPerson: "Person not shown",
    loadMore: "Load more",
    independentNote:
      "Each purpose is separate. Being a guardian does not give pickup or emergency-contact permission.",
  },
  createRelationship: {
    title: "Add a relationship",
    intro: "Record one purpose at a time. Add another relationship for each other purpose.",
    purpose: "Purpose",
    purposeChoose: "Choose a purpose",
    purposeRequired: "Choose the one purpose this relationship is for.",
    partyType: "Record type",
    partyTypeGuardian: "Guardian record",
    partyTypePrincipal: "User account",
    partyId: "Person ID",
    partyIdHelp: "The ID of the guardian record or user account.",
    partyIdInvalid: "Enter the ID in the format shown on the person's record.",
    startDate: "Start date",
    startDateRequired: "Choose the date this relationship starts.",
    endDate: "End date",
    endDateHelp: "Optional. Access ends at the start of this day, in the school time zone.",
    endDateInvalid: "The end date must be after the start date.",
    proofRef: "Proof reference",
    proofRefHelp: "The reference of the document that proves this relationship.",
    proofRefInvalid: "Enter a reference using letters, numbers, dots, colons, dashes or underscores.",
    submit: "Add relationship",
    sending: "Saving",
    created: "The relationship was added.",
  },
} as const;

/** Purpose labels: neutral, safeguarding-aware; no "parent" shortcut. */
export const PURPOSE_LABEL: Readonly<Record<IdentityRelationshipPurpose, string>> = {
  guardian: "guardian information",
  payer: "fee and payment information",
  sponsor: "sponsorship information",
  pickup: "pickup permission",
  emergency_contact: "emergency contact details",
  communication: "school messages",
};

export const STATE_LABEL: Readonly<Record<string, string>> = {
  active: "Active",
  narrowed: "Narrowed",
  disputed: "Disputed",
  superseded: "Replaced",
  revoked: "Revoked",
};

/** Spec copy: "This person can no longer see this learner's {purpose}. ..." */
export function revokeCopy(purpose: IdentityRelationshipPurpose): string {
  return `This person can no longer see this learner's ${PURPOSE_LABEL[purpose]}. Their other access is unchanged.`;
}
