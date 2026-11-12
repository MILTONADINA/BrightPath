/**
 * Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE) portal copy. English only in
 * release 1 (OWNER-UX-001); strings live here so later locales can replace
 * them. Wording comes from the feature spec "UX Content" copy examples; no
 * string claims that anything is saved, queued or synced on this device.
 */
export const LMS_OFFLINE_COPY = {
  /** Release-1 persistent banner (Screen Requirements, Offline state). */
  offlineBanner:
    'You are offline. Nothing is saved on this device; unsaved changes will be lost.',
  /** Polite announcement when the connection returns; claims no sync. */
  backOnline: 'You are back online.',
  /** Quiz offline unavailable (FR-002, US-69.2). */
  quizNeedsConnection: 'This quiz needs a connection. Connect to start.',
  quizContinueOnline: 'Continue online',
  quizWaitingForConnection:
    'You are offline. When you are connected, continue the quiz online.',
  /** Neutral, non-revealing "not available" state (UX Content, IA). */
  notAvailable: 'This is not available.',
  offlineUseNotAvailable: 'Offline use is not available.',
  /** Media (FR-004, FR-005, FR-008). */
  mediaTitle: 'Ways to use this material',
  mediaLoading: 'Loading the available formats',
  mediaNoCompatible:
    'No video format for this device is available. Read the transcript instead.',
  mediaEmpty: 'There are no video formats for this material.',
  readTranscript: 'Read the transcript',
  transcriptUnavailable: 'A transcript is not available for this material yet.',
  transcriptNotServed:
    'This material has a transcript, but it cannot be opened in the portal yet.',
  /** Course materials page entry (staff-facing, /curriculum/materials). */
  materialOptions: 'Media and print options',
  materialOptionsFor: (title: string) => `Media and print options for ${title}`,
  close: 'Close',
  continueWithVideo: 'Continue with video',
  download: 'Download',
  dataCost: (size: string) => `This video is about ${size} and may use mobile data.`,
  downloadCost: (size: string) =>
    `This download is about ${size} and may use mobile data.`,
  chosenFormat: 'Chosen for this device',
  notCompatible: 'Not supported on this device',
  /** Print (FR-008). */
  print: 'Print a text version',
  printing: 'Preparing the text version',
  printReady: 'The printable text version is ready.',
  printRefused: 'Printing is not available for this material.',
  /** Preload/downloads (later profile only; release 1 placeholder). */
  downloadsTitle: 'Downloads for offline use',
  downloadsNotAvailable: 'Not available in this release.',
  /** Generic typed errors: what happened and what to do next. */
  loadFailed: 'This could not be loaded. Check your connection and try again.',
  tryAgain: 'Try again',
  rateLimited: 'Too many requests. Wait a moment and try again.',
} as const;
