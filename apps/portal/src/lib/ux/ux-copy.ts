/**
 * Feature 40 externalised English copy for the shared UX components
 * (FIRST_SCHOOL_PORTAL_V1 ships English only, OWNER-UX-001-Q1). Plain,
 * blame-free language (FR-016); no "success" wording for pending work
 * (FR-015); no safety fact the server did not supply.
 */
export const UX_COPY = {
  outcomeUnknown: {
    heading: 'We could not confirm this yet',
    body: 'Do not submit or pay again. Check the status using the reference below.',
    referenceLabel: 'Reference',
    checkStatus: 'Check status',
    checking: 'Checking status…',
    confirmed: 'Confirmed. This was recorded.',
    notApplied: 'The server reports this was not applied.',
    stillUnknown: 'Still not confirmed. Check again in a few minutes.',
    checkFailed: 'We could not reach the server to check. Your reference is still valid.',
  },
  confirmation: {
    titlePrefix: 'Confirm',
    subject: 'For',
    amount: 'Amount',
    effect: 'What will happen',
    literalLabel: (literal: string) => `Type ${literal} to confirm`,
    literalHelp: 'Type it exactly, including capital letters.',
    cancel: 'Cancel',
    stale: 'This changed after you reviewed it. Review the new details and confirm again.',
    reviewAgain: 'Review again',
    loading: 'Loading the exact details…',
    unavailable: 'The details could not be loaded, so nothing can be confirmed yet.',
    fieldErrors: 'Some details need attention.',
    failed: 'We could not complete this.',
  },
  pending: {
    region: 'Save status',
  },
  table: {
    scrollHint: 'scrolls sideways',
    actions: 'Actions',
    truncatedTo100: 'Only the first 100 rows are shown. Use the page controls to see more.',
    loading: 'Loading rows…',
  },
  chart: {
    tableHeading: 'Data table',
  },
  cache: {
    switching: 'Loading for the selected account…',
  },
  gate: {
    blocked: 'Blocked',
    complete: 'Evidence complete (not an approval)',
    implementationAuthorized: 'Implementation authorized by reviewed wireflow',
    implementationNotAuthorized: 'No reviewed wireflow',
    missing: 'Missing evidence',
    ignored: 'Not counted',
    supported: 'Supported for this environment only',
    notSupported: 'Not supported',
    withdraw: 'Withdraw attendance rows',
  },
} as const;
