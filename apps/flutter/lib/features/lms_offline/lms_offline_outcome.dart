/// Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE): what the phone says when the
/// server refuses or limits an LMS offline operation. The server decides; this
/// file only maps its stable error code to honest copy and a recovery path.
/// Nothing here promises resumability, offline quizzes, print or SMS/USSD.
library;

import '../../core/offline/pull/dataset_descriptor.dart'
    show reasonRateLimitedDeferred;

enum LmsOfflineOutcomeKind {
  quizOnlineOnly,
  transferRefused,
  printRefused,
  channelDenied,
  rateLimited,
}

class LmsOfflineOutcome {
  const LmsOfflineOutcome({
    required this.kind,
    required this.message,
    required this.recovery,
    this.retryAfterSeconds,
  });

  final LmsOfflineOutcomeKind kind;
  final String message;

  /// The connected or alternative recovery path the screen must state.
  final String recovery;

  /// Seconds from the server's Retry-After header (rate limited only).
  final int? retryAfterSeconds;
}

const String kQuizOnlineOnlyMessage = 'This quiz is not available offline.';
const String kQuizConnectedRecovery =
    'Continue it online when you are connected. Your time keeps running.';
const String kTransferRefusedMessage =
    'This file is too large to send in one go, so it was not started.';
const String kTransferRefusedRecovery =
    'Choose a smaller file or use the text version. Interrupted transfers '
    'restart from the beginning.';
const String kPrintRefusedMessage =
    'Printing is not available for this material.';
const String kPrintRefusedRecovery = 'Read the text version on screen instead.';
const String kChannelDeniedMessage = 'This is not available for your school.';
const String kChannelDeniedRecovery =
    'Open BrightPath to see this information.';
const String kRateLimitedMessage = 'Too many requests.';

/// Maps a NestJS error envelope code (and details) to an outcome, or null when
/// the code is not an LMS offline outcome. Unknown codes never gain copy here.
LmsOfflineOutcome? lmsOfflineOutcomeFrom({
  required String code,
  int? retryAfterSeconds,
}) {
  switch (code) {
    case 'LMS_OFFLINE.QUIZ.UNAVAILABLE':
      return const LmsOfflineOutcome(
        kind: LmsOfflineOutcomeKind.quizOnlineOnly,
        message: kQuizOnlineOnlyMessage,
        recovery: kQuizConnectedRecovery,
      );
    case 'LMS_OFFLINE.TRANSFER.LIMIT_EXCEEDED':
    case 'LMS_OFFLINE.TRANSFER.CATEGORY_UNDECLARED':
      return const LmsOfflineOutcome(
        kind: LmsOfflineOutcomeKind.transferRefused,
        message: kTransferRefusedMessage,
        recovery: kTransferRefusedRecovery,
      );
    case 'LMS_OFFLINE.PRINT.REFUSED':
      return const LmsOfflineOutcome(
        kind: LmsOfflineOutcomeKind.printRefused,
        message: kPrintRefusedMessage,
        recovery: kPrintRefusedRecovery,
      );
    case 'LMS_OFFLINE.CHANNEL.DENIED':
      return const LmsOfflineOutcome(
        kind: LmsOfflineOutcomeKind.channelDenied,
        message: kChannelDeniedMessage,
        recovery: kChannelDeniedRecovery,
      );
    case 'LMS_OFFLINE.RATE.LIMITED':
    case reasonRateLimitedDeferred:
      final wait = (retryAfterSeconds ?? 0) < 1 ? 1 : retryAfterSeconds!;
      return LmsOfflineOutcome(
        kind: LmsOfflineOutcomeKind.rateLimited,
        message: kRateLimitedMessage,
        recovery: 'Try again in $wait seconds.',
        retryAfterSeconds: wait,
      );
  }
  return null;
}
